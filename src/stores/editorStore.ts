import { create } from 'zustand';
import { CommandStack } from '../core/history/commandStack';
import { detectMediaType, normalizePathKey } from '../core/media/formats';
import { inspectMediaAsset } from '../core/media/inspector';
import {
  createNewProject,
  parseProjectJson,
  serializeProject,
  type CreateProjectOptions,
} from '../core/project/schema';
import {
  computeTimelineDurationTicks,
  createClipFromMedia,
  createTrack,
  findCompatibleTrack,
  moveTimelineItem,
  splitTimelineItemAtTick,
  trimTimelineItemLeft,
  trimTimelineItemRight,
} from '../core/timeline/operations';
import { snapTicksToFrame } from '../core/timeline/timebase';
import { getPlatformBridge, registerSessionFile } from '../services/platform';
import {
  clearRecoveryDraft,
  loadRecoveryDraft,
  writeRecoveryDraft,
  type RecoveryDraft,
} from '../services/recovery';
import type { PickedMediaFile } from '../types/ipc';
import type { MediaReference } from '../types/media';
import type { BreatheCutProject, ProjectSettings } from '../types/project';
import type { Tick } from '../types/time';
import type { TimelineItem, TimelineTrack, TrackKind } from '../types/timeline';
import { createId } from '../utils/id';

export type LeftPanelTab = 'media' | 'effects' | 'transitions' | 'text';

export type EditorSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'project' }
  | { readonly kind: 'media'; readonly mediaId: string }
  | { readonly kind: 'clip'; readonly clipId: string };

export interface EditorNotification {
  readonly id: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly title: string;
  readonly message: string;
}

const historyStack = new CommandStack<BreatheCutProject>(100);
let gestureSnapshot: BreatheCutProject | null = null;
let autosaveTimer: number | null = null;

function scheduleAutosave(project: BreatheCutProject, sourcePath: string | null): void {
  if (autosaveTimer !== null) {
    window.clearTimeout(autosaveTimer);
  }
  autosaveTimer = window.setTimeout(() => {
    void writeRecoveryDraft(project, sourcePath);
  }, 1500);
}

function getHistoryMeta() {
  return {
    canUndo: historyStack.canUndo(),
    canRedo: historyStack.canRedo(),
    undoLabel: historyStack.peekUndoLabel(),
    redoLabel: historyStack.peekRedoLabel(),
  };
}

export interface EditorStoreState {
  project: BreatheCutProject;
  projectFilePath: string | null;
  isDirty: boolean;
  isSaving: boolean;
  lastSavedAt: string | null;

  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;

  selection: EditorSelection;
  activeLeftTab: LeftPanelTab;
  playheadTicks: Tick;
  isPlaying: boolean;

  /** Session-only readable URLs keyed by MediaReference.id (never saved into .bcut). */
  previewUrls: Record<string, string>;
  notifications: ReadonlyArray<EditorNotification>;
  recoveryDraft: RecoveryDraft | null;

  newProjectModalOpen: boolean;
  relinkMediaId: string | null;

  // UI controls
  setActiveLeftTab: (tab: LeftPanelTab) => void;
  setSelection: (selection: EditorSelection) => void;
  setNewProjectModalOpen: (open: boolean) => void;
  setRelinkMediaId: (mediaId: string | null) => void;
  notify: (severity: EditorNotification['severity'], title: string, message: string) => void;
  dismissNotification: (id: string) => void;

  // Project lifecycle
  createProject: (options: CreateProjectOptions) => void;
  openProject: () => Promise<void>;
  saveProject: () => Promise<void>;
  saveProjectAs: () => Promise<void>;
  updateProjectSettings: (patch: Partial<ProjectSettings>, name?: string) => void;
  checkRecovery: () => Promise<void>;
  restoreRecovery: () => Promise<void>;
  discardRecovery: () => Promise<void>;

  // Media management (linked files)
  importMediaFromDialog: () => Promise<void>;
  importMediaFromFiles: (files: ReadonlyArray<File>) => Promise<void>;
  relinkMedia: (mediaId: string) => Promise<void>;
  verifyAllMediaAvailability: () => Promise<void>;
  removeMediaReference: (mediaId: string) => void;

  // Timeline operations (integer tick timebase + undo/redo)
  addTrack: (kind: TrackKind) => void;
  removeTrack: (trackId: string) => void;
  updateTrack: (trackId: string, patch: Partial<Omit<TimelineTrack, 'id' | 'kind'>>) => void;
  addMediaToTimeline: (mediaId: string, targetTrackId?: string, startTicks?: Tick) => void;
  removeClip: (clipId: string) => void;
  splitClipAtPlayhead: (clipId?: string) => void;
  updateClip: (clipId: string, patch: Partial<TimelineItem>, recordUndoLabel?: string) => void;

  // Continuous drag / trim transactions
  beginTimelineGesture: () => void;
  previewMoveClip: (clipId: string, targetTrackId: string, startTicks: Tick) => void;
  previewTrimClipLeft: (clipId: string, newStartTicks: Tick) => void;
  previewTrimClipRight: (clipId: string, newEndTicks: Tick) => void;
  commitTimelineGesture: (label: string) => void;
  cancelTimelineGesture: () => void;

  setTimelineZoom: (zoomPixelsPerSecond: number) => void;
  toggleSnapping: () => void;

  // Playback
  setPlayheadTicks: (ticks: Tick, snap?: boolean) => void;
  stepPlayheadFrames: (deltaFrames: number) => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlayPause: () => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;
}

function applyProjectMutation(
  set: (partial: Partial<EditorStoreState>) => void,
  get: () => EditorStoreState,
  label: string,
  nextProject: BreatheCutProject
): void {
  const prev = get().project;
  if (nextProject === prev) return;
  historyStack.push(label, prev);
  set({
    project: nextProject,
    isDirty: true,
    ...getHistoryMeta(),
  });
  scheduleAutosave(nextProject, get().projectFilePath);
}

export const useEditorStore = create<EditorStoreState>((set, get) => {
  const ingestPickedFiles = async (pickedFiles: ReadonlyArray<PickedMediaFile>) => {
    if (pickedFiles.length === 0) return;

    const existingPaths = new Set(
      get().project.media.map((m) => normalizePathKey(m.originalPath))
    );
    const newEntries: Array<{ ref: MediaReference; picked: PickedMediaFile }> = [];
    let skippedDuplicates = 0;
    let skippedUnsupported = 0;

    for (const file of pickedFiles) {
      const normalized = normalizePathKey(file.path);
      if (existingPaths.has(normalized)) {
        skippedDuplicates += 1;
        continue;
      }

      const detectedType = detectMediaType(file.name);
      if (!detectedType) {
        skippedUnsupported += 1;
        get().notify(
          'error',
          'Unsupported media format',
          `"${file.name}" is not a supported video, audio, or image format.`
        );
        continue;
      }

      existingPaths.add(normalized);
      const id = createId('med');
      const ref: MediaReference = {
        id,
        originalPath: file.path,
        displayName: file.name,
        type: detectedType,
        fileSizeBytes: file.sizeBytes,
        lastModifiedMs: file.lastModifiedMs,
        durationTicks: null,
        width: null,
        height: null,
        frameRate: null,
        videoInfo: null,
        audioInfo: null,
        containerInfo: null,
        availability: file.readable ? 'analyzing' : 'missing',
        availabilityError: file.readable ? null : 'File could not be read from its linked path.',
        thumbnailDataUrl: null,
        proxy: { enabled: false, proxyPath: null, width: null, height: null, status: 'none' },
        importedAt: new Date().toISOString(),
      };
      newEntries.push({ ref, picked: file });
    }

    if (skippedDuplicates > 0) {
      get().notify(
        'info',
        'Duplicate media skipped',
        `${skippedDuplicates} file${skippedDuplicates === 1 ? ' is' : 's are'} already linked in this project.`
      );
    }

    if (newEntries.length === 0) {
      if (skippedUnsupported === 0 && skippedDuplicates === 0) return;
      return;
    }

    // Add references immediately so UI stays responsive while probing runs asynchronously.
    const nextUrls = { ...get().previewUrls };
    for (const entry of newEntries) {
      if (entry.picked.previewUrl) {
        nextUrls[entry.ref.id] = entry.picked.previewUrl;
      }
    }

    const currProject = get().project;
    historyStack.push(
      newEntries.length === 1
        ? `Import ${newEntries[0].ref.displayName}`
        : `Import ${newEntries.length} media files`,
      currProject
    );

    const updatedProject: BreatheCutProject = {
      ...currProject,
      media: [...currProject.media, ...newEntries.map((e) => e.ref)],
    };

    set({
      project: updatedProject,
      previewUrls: nextUrls,
      isDirty: true,
      selection: { kind: 'media', mediaId: newEntries[0].ref.id },
      ...getHistoryMeta(),
    });
    scheduleAutosave(updatedProject, get().projectFilePath);

    // Probe metadata & thumbnails non-blockingly per asset.
    for (const { ref, picked } of newEntries) {
      if (!picked.readable) continue;
      void inspectMediaAsset({
        name: picked.name,
        type: ref.type,
        previewUrl: picked.previewUrl,
        fileObject: picked.fileObject,
      })
        .then((result) => {
          const latest = get().project;
          const exists = latest.media.some((m) => m.id === ref.id);
          if (!exists) return;

          const hasDecodingIssue =
            result.durationTicks === null &&
            result.width === null &&
            result.height === null &&
            result.warnings.length > 0;

          const patchedMedia = latest.media.map((m) =>
            m.id === ref.id
              ? {
                  ...m,
                  durationTicks: result.durationTicks,
                  width: result.width,
                  height: result.height,
                  frameRate: result.frameRate,
                  videoInfo: result.videoInfo,
                  audioInfo: result.audioInfo,
                  containerInfo: result.containerInfo,
                  thumbnailDataUrl: result.thumbnailDataUrl,
                  availability: hasDecodingIssue ? ('unsupported' as const) : ('available' as const),
                  availabilityError: hasDecodingIssue ? result.warnings[0] : null,
                }
              : m
          );

          set({
            project: { ...latest, media: patchedMedia },
          });
          scheduleAutosave({ ...latest, media: patchedMedia }, get().projectFilePath);

          if (hasDecodingIssue) {
            get().notify(
              'warning',
              'Metadata unavailable',
              `"${ref.displayName}" was linked, but could not be decoded for preview: ${result.warnings[0]}`
            );
          }
        })
        .catch((err) => {
          const latest = get().project;
          set({
            project: {
              ...latest,
              media: latest.media.map((m) =>
                m.id === ref.id
                  ? {
                      ...m,
                      availability: 'unsupported' as const,
                      availabilityError:
                        err instanceof Error ? err.message : 'Failed to inspect media.',
                    }
                  : m
              ),
            },
          });
        });
    }
  };

  return {
    project: createNewProject(),
    projectFilePath: null,
    isDirty: false,
    isSaving: false,
    lastSavedAt: null,

    canUndo: false,
    canRedo: false,
    undoLabel: null,
    redoLabel: null,

    selection: { kind: 'project' },
    activeLeftTab: 'media',
    playheadTicks: 0,
    isPlaying: false,

    previewUrls: {},
    notifications: [],
    recoveryDraft: null,

    newProjectModalOpen: false,
    relinkMediaId: null,

    setActiveLeftTab: (tab) => set({ activeLeftTab: tab }),
    setSelection: (selection) => set({ selection }),
    setNewProjectModalOpen: (open) => set({ newProjectModalOpen: open }),
    setRelinkMediaId: (mediaId) => set({ relinkMediaId: mediaId }),

    notify: (severity, title, message) => {
      const id = createId('ntf');
      set((state) => ({
        notifications: [...state.notifications.slice(-4), { id, severity, title, message }],
      }));
      if (severity !== 'error') {
        window.setTimeout(() => {
          get().dismissNotification(id);
        }, 5500);
      }
    },

    dismissNotification: (id) => {
      set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
      }));
    },

    createProject: (options) => {
      const fresh = createNewProject(options);
      historyStack.clear();
      gestureSnapshot = null;
      void clearRecoveryDraft();
      set({
        project: fresh,
        projectFilePath: null,
        isDirty: false,
        lastSavedAt: null,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        previewUrls: {},
        newProjectModalOpen: false,
        ...getHistoryMeta(),
      });
    },

    openProject: async () => {
      try {
        const bridge = getPlatformBridge();
        const res = await bridge.project.openDialog();
        if (res.canceled) return;

        const parsed = parseProjectJson(res.content);
        if (!parsed.ok) {
          get().notify('error', 'Could not open project', parsed.error);
          return;
        }

        historyStack.clear();
        gestureSnapshot = null;
        void clearRecoveryDraft();

        set({
          project: parsed.project,
          projectFilePath: res.filePath,
          isDirty: false,
          lastSavedAt: parsed.project.metadata.updatedAt,
          playheadTicks: 0,
          isPlaying: false,
          selection: { kind: 'project' },
          previewUrls: {},
          ...getHistoryMeta(),
        });

        await get().verifyAllMediaAvailability();
        get().notify('info', 'Project opened', `Loaded "${parsed.project.metadata.name}".`);
      } catch (err) {
        get().notify(
          'error',
          'Open failed',
          err instanceof Error ? err.message : 'Unable to read project file.'
        );
      }
    },

    saveProject: async () => {
      const { project, projectFilePath } = get();
      if (!projectFilePath) {
        await get().saveProjectAs();
        return;
      }

      set({ isSaving: true });
      try {
        const bridge = getPlatformBridge();
        const serialized = serializeProject(project);
        const res = await bridge.project.save(projectFilePath, serialized);
        await clearRecoveryDraft();
        set({
          isDirty: false,
          isSaving: false,
          lastSavedAt: res.savedAt,
        });
        get().notify('info', 'Project saved', `Saved to ${res.filePath}.`);
      } catch (err) {
        set({ isSaving: false });
        get().notify(
          'error',
          'Save failed',
          err instanceof Error ? err.message : 'Could not save .bcut project file.'
        );
      }
    },

    saveProjectAs: async () => {
      const { project } = get();
      set({ isSaving: true });
      try {
        const bridge = getPlatformBridge();
        const serialized = serializeProject(project);
        const res = await bridge.project.saveAsDialog(project.metadata.name, serialized);
        if (res.canceled) {
          set({ isSaving: false });
          return;
        }
        await clearRecoveryDraft();
        set({
          projectFilePath: res.filePath,
          isDirty: false,
          isSaving: false,
          lastSavedAt: res.savedAt,
        });
        get().notify('info', 'Project saved', `Saved as ${res.filePath}.`);
      } catch (err) {
        set({ isSaving: false });
        get().notify(
          'error',
          'Save As failed',
          err instanceof Error ? err.message : 'Could not save .bcut project file.'
        );
      }
    },

    updateProjectSettings: (patch, name) => {
      const curr = get().project;
      const next: BreatheCutProject = {
        ...curr,
        metadata: name !== undefined ? { ...curr.metadata, name } : curr.metadata,
        settings: { ...curr.settings, ...patch },
      };
      applyProjectMutation(set, get, 'Update project settings', next);
    },

    checkRecovery: async () => {
      const draft = await loadRecoveryDraft();
      if (draft) {
        set({ recoveryDraft: draft });
      }
    },

    restoreRecovery: async () => {
      const draft = get().recoveryDraft;
      if (!draft) return;
      historyStack.clear();
      set({
        project: draft.project,
        projectFilePath: draft.sourcePath,
        isDirty: true,
        recoveryDraft: null,
        selection: { kind: 'project' },
        playheadTicks: 0,
        isPlaying: false,
        ...getHistoryMeta(),
      });
      await get().verifyAllMediaAvailability();
      get().notify('info', 'Draft recovered', `Restored "${draft.project.metadata.name}".`);
    },

    discardRecovery: async () => {
      await clearRecoveryDraft();
      set({ recoveryDraft: null });
    },

    importMediaFromDialog: async () => {
      try {
        const bridge = getPlatformBridge();
        const res = await bridge.media.pickFiles();
        if (res.canceled) return;
        await ingestPickedFiles(res.files);
      } catch (err) {
        get().notify(
          'error',
          'Media import failed',
          err instanceof Error ? err.message : 'Could not open media file dialog.'
        );
      }
    },

    importMediaFromFiles: async (files) => {
      if (files.length === 0) return;
      const bridge = getPlatformBridge();

      // In Electron, dropped File objects expose `.path` via Electron's File extension.
      const mapped: PickedMediaFile[] = await Promise.all(
        files.map(async (file) => {
          const nativePath = (file as File & { path?: string }).path;
          if (bridge.runtime === 'electron' && nativePath) {
            const registered = await bridge.media.registerPreviewPath(nativePath);
            return {
              path: nativePath,
              name: file.name,
              sizeBytes: file.size,
              lastModifiedMs: file.lastModified,
              readable: registered.readable,
              previewUrl: registered.previewUrl,
            };
          }
          return registerSessionFile(file);
        })
      );

      await ingestPickedFiles(mapped);
    },

    relinkMedia: async (mediaId) => {
      const target = get().project.media.find((m) => m.id === mediaId);
      if (!target) return;

      try {
        const bridge = getPlatformBridge();
        const res = await bridge.media.relinkDialog(target.displayName);
        if (res.canceled) return;

        const nextUrls = { ...get().previewUrls };
        if (res.previewUrl) nextUrls[mediaId] = res.previewUrl;

        const curr = get().project;
        const nextProject: BreatheCutProject = {
          ...curr,
          media: curr.media.map((m) =>
            m.id === mediaId
              ? {
                  ...m,
                  originalPath: res.path,
                  displayName: res.name,
                  fileSizeBytes: res.sizeBytes,
                  lastModifiedMs: res.lastModifiedMs,
                  availability: res.readable ? 'analyzing' : 'missing',
                  availabilityError: res.readable ? null : 'Selected file is not readable.',
                }
              : m
          ),
        };

        applyProjectMutation(set, get, `Relink ${res.name}`, nextProject);
        set({ previewUrls: nextUrls, relinkMediaId: null });

        if (res.readable) {
          const result = await inspectMediaAsset({
            name: res.name,
            type: target.type,
            previewUrl: res.previewUrl,
            fileObject: res.fileObject,
          });
          const latest = get().project;
          set({
            project: {
              ...latest,
              media: latest.media.map((m) =>
                m.id === mediaId
                  ? {
                      ...m,
                      durationTicks: result.durationTicks ?? m.durationTicks,
                      width: result.width ?? m.width,
                      height: result.height ?? m.height,
                      frameRate: result.frameRate ?? m.frameRate,
                      videoInfo: result.videoInfo ?? m.videoInfo,
                      audioInfo: result.audioInfo ?? m.audioInfo,
                      containerInfo: result.containerInfo,
                      thumbnailDataUrl: result.thumbnailDataUrl ?? m.thumbnailDataUrl,
                      availability: 'available',
                      availabilityError: null,
                    }
                  : m
              ),
            },
          });
        }
        get().notify('info', 'Media relinked', `Relinked "${res.name}".`);
      } catch (err) {
        get().notify(
          'error',
          'Relink failed',
          err instanceof Error ? err.message : 'Unable to relink media file.'
        );
      }
    },

    verifyAllMediaAvailability: async () => {
      const { project } = get();
      if (project.media.length === 0) return;

      const bridge = getPlatformBridge();
      const results = await bridge.media.checkPaths(project.media.map((m) => m.originalPath));
      const resultMap = new Map(results.map((r) => [r.path, r]));

      const nextUrls = { ...get().previewUrls };
      let missingCount = 0;

      const updatedMedia = project.media.map((media) => {
        const status = resultMap.get(media.originalPath);
        if (!status || !status.readable) {
          missingCount += 1;
          return {
            ...media,
            availability: 'missing' as const,
            availabilityError:
              status?.errorCode === 'BROWSER_RELINK_REQUIRED'
                ? 'Browser sessions cannot reopen local file paths automatically. Click Relink to restore preview.'
                : 'File was moved, renamed, deleted, or access was denied.',
          };
        }
        if (status.previewUrl) {
          nextUrls[media.id] = status.previewUrl;
        }
        return {
          ...media,
          availability: media.availability === 'unsupported' ? ('unsupported' as const) : ('available' as const),
          availabilityError: null,
        };
      });

      set({
        project: { ...project, media: updatedMedia },
        previewUrls: nextUrls,
      });

      if (missingCount > 0) {
        get().notify(
          'warning',
          'Offline media detected',
          `${missingCount} linked media file${missingCount === 1 ? ' is' : 's are'} missing and must be relinked.`
        );
      }
    },

    removeMediaReference: (mediaId) => {
      const curr = get().project;
      const target = curr.media.find((m) => m.id === mediaId);
      if (!target) return;

      const usedCount = curr.timeline.items.filter((i) => i.sourceMediaId === mediaId).length;
      if (usedCount > 0) {
        get().notify(
          'warning',
          'Media is in use',
          `Remove the ${usedCount} timeline clip${usedCount === 1 ? '' : 's'} using "${target.displayName}" before deleting it from the library.`
        );
        return;
      }

      const next: BreatheCutProject = {
        ...curr,
        media: curr.media.filter((m) => m.id !== mediaId),
      };
      applyProjectMutation(set, get, `Remove media ${target.displayName}`, next);
      const currentSel = get().selection;
      if (currentSel.kind === 'media' && currentSel.mediaId === mediaId) {
        set({ selection: { kind: 'project' } });
      }
    },

    addTrack: (kind) => {
      const curr = get().project;
      const newTrack = createTrack(curr.timeline.tracks, kind);
      const nextTracks =
        kind === 'audio'
          ? [...curr.timeline.tracks, newTrack]
          : [newTrack, ...curr.timeline.tracks];
      const normalized = nextTracks.map((t, index) => ({ ...t, order: index }));

      applyProjectMutation(set, get, `Add ${kind} track`, {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: normalized,
        },
      });
    },

    removeTrack: (trackId) => {
      const curr = get().project;
      const track = curr.timeline.tracks.find((t) => t.id === trackId);
      if (!track) return;
      if (curr.timeline.tracks.length <= 1) {
        get().notify('warning', 'Cannot remove track', 'At least one track must remain on the timeline.');
        return;
      }
      const remainingTracks = curr.timeline.tracks
        .filter((t) => t.id !== trackId)
        .map((t, idx) => ({ ...t, order: idx }));
      const remainingItems = curr.timeline.items.filter((i) => i.trackId !== trackId);

      applyProjectMutation(set, get, `Remove track ${track.name}`, {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: remainingTracks,
          items: remainingItems,
        },
      });
    },

    updateTrack: (trackId, patch) => {
      const curr = get().project;
      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: curr.timeline.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
        },
      };
      // Height adjustments don't clutter undo history; lock/mute/hide do.
      if ('heightPx' in patch && Object.keys(patch).length === 1) {
        set({ project: next });
        return;
      }
      applyProjectMutation(set, get, 'Update track', next);
    },

    addMediaToTimeline: (mediaId, targetTrackId, startTicks) => {
      const curr = get().project;
      const media = curr.media.find((m) => m.id === mediaId);
      if (!media) {
        get().notify('error', 'Media not found', 'Cannot add unknown media reference to timeline.');
        return;
      }

      let track = targetTrackId
        ? curr.timeline.tracks.find((t) => t.id === targetTrackId) ?? null
        : findCompatibleTrack(curr.timeline.tracks, media.type);

      let nextTracks = [...curr.timeline.tracks];
      if (!track) {
        const neededKind: TrackKind = media.type === 'audio' ? 'audio' : media.type === 'image' ? 'layer' : 'video';
        track = createTrack(nextTracks, neededKind);
        nextTracks =
          neededKind === 'audio'
            ? [...nextTracks, track].map((t, idx) => ({ ...t, order: idx }))
            : [track, ...nextTracks].map((t, idx) => ({ ...t, order: idx }));
      }

      if (track.locked) {
        get().notify('warning', 'Track locked', `Unlock track "${track.name}" to add clips.`);
        return;
      }

      const clipStart = startTicks ?? get().playheadTicks;
      const layerOrder = curr.timeline.items.filter((i) => i.trackId === track.id).length;
      const newClip = createClipFromMedia({
        media,
        trackId: track.id,
        startTicks: clipStart,
        layerOrder,
        frameRate: curr.settings.frameRate,
      });

      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: nextTracks,
          items: [...curr.timeline.items, newClip],
        },
      };

      applyProjectMutation(set, get, `Add ${media.displayName} to ${track.name}`, next);
      set({ selection: { kind: 'clip', clipId: newClip.id } });
    },

    removeClip: (clipId) => {
      const curr = get().project;
      const clip = curr.timeline.items.find((i) => i.id === clipId);
      if (!clip) return;
      if (clip.locked) {
        get().notify('warning', 'Clip locked', 'Unlock this clip before removing it.');
        return;
      }
      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          items: curr.timeline.items.filter((i) => i.id !== clipId),
        },
      };
      applyProjectMutation(set, get, `Remove clip ${clip.name}`, next);
      const currentSel = get().selection;
      if (currentSel.kind === 'clip' && currentSel.clipId === clipId) {
        set({ selection: { kind: 'project' } });
      }
    },

    splitClipAtPlayhead: (clipId) => {
      const curr = get().project;
      const sel = get().selection;
      const targetId = clipId ?? (sel.kind === 'clip' ? sel.clipId : null);
      if (!targetId) return;
      const nextTimeline = splitTimelineItemAtTick(
        curr.timeline,
        targetId,
        get().playheadTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === curr.timeline) {
        get().notify('info', 'Cannot split here', 'Move the playhead inside the selected clip bounds to split.');
        return;
      }
      applyProjectMutation(set, get, 'Split clip', { ...curr, timeline: nextTimeline });
    },

    updateClip: (clipId, patch, recordUndoLabel) => {
      const curr = get().project;
      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          items: curr.timeline.items.map((item) =>
            item.id === clipId ? ({ ...item, ...patch } as TimelineItem) : item
          ),
        },
      };
      if (recordUndoLabel) {
        applyProjectMutation(set, get, recordUndoLabel, next);
      } else {
        set({ project: next, isDirty: true });
        scheduleAutosave(next, get().projectFilePath);
      }
    },

    beginTimelineGesture: () => {
      gestureSnapshot = get().project;
    },

    previewMoveClip: (clipId, targetTrackId, startTicks) => {
      const curr = get().project;
      const nextTimeline = moveTimelineItem(
        curr.timeline,
        clipId,
        targetTrackId,
        startTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === curr.timeline) return;
      set({ project: { ...curr, timeline: nextTimeline } });
    },

    previewTrimClipLeft: (clipId, newStartTicks) => {
      const curr = get().project;
      const nextTimeline = trimTimelineItemLeft(
        curr.timeline,
        clipId,
        newStartTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === curr.timeline) return;
      set({ project: { ...curr, timeline: nextTimeline } });
    },

    previewTrimClipRight: (clipId, newEndTicks) => {
      const curr = get().project;
      const clip = curr.timeline.items.find((i) => i.id === clipId);
      const sourceMedia = clip?.sourceMediaId
        ? curr.media.find((m) => m.id === clip.sourceMediaId)
        : undefined;
      const nextTimeline = trimTimelineItemRight(
        curr.timeline,
        clipId,
        newEndTicks,
        curr.settings.frameRate,
        sourceMedia?.durationTicks ?? null
      );
      if (nextTimeline === curr.timeline) return;
      set({ project: { ...curr, timeline: nextTimeline } });
    },

    commitTimelineGesture: (label) => {
      if (!gestureSnapshot) return;
      const curr = get().project;
      if (curr !== gestureSnapshot) {
        historyStack.push(label, gestureSnapshot);
        set({ isDirty: true, ...getHistoryMeta() });
        scheduleAutosave(curr, get().projectFilePath);
      }
      gestureSnapshot = null;
    },

    cancelTimelineGesture: () => {
      if (!gestureSnapshot) return;
      set({ project: gestureSnapshot });
      gestureSnapshot = null;
    },

    setTimelineZoom: (zoomPixelsPerSecond) => {
      const clamped = Math.max(12, Math.min(400, Math.round(zoomPixelsPerSecond)));
      const curr = get().project;
      set({
        project: {
          ...curr,
          timeline: { ...curr.timeline, zoomPixelsPerSecond: clamped },
        },
      });
    },

    toggleSnapping: () => {
      const curr = get().project;
      set({
        project: {
          ...curr,
          timeline: { ...curr.timeline, snappingEnabled: !curr.timeline.snappingEnabled },
        },
      });
    },

    setPlayheadTicks: (ticks, snap = false) => {
      const fr = get().project.settings.frameRate;
      const safe = Math.max(0, Math.round(ticks));
      set({ playheadTicks: snap ? snapTicksToFrame(safe, fr) : safe });
    },

    stepPlayheadFrames: (deltaFrames) => {
      const { project, playheadTicks } = get();
      const fr = project.settings.frameRate;
      const stepTicks = Math.round((fr.denominator * 240_000) / fr.numerator);
      const next = Math.max(0, playheadTicks + deltaFrames * stepTicks);
      set({ playheadTicks: snapTicksToFrame(next, fr), isPlaying: false });
    },

    setIsPlaying: (playing) => set({ isPlaying: playing }),

    togglePlayPause: () => {
      const { isPlaying, project, playheadTicks } = get();
      if (isPlaying) {
        set({ isPlaying: false });
        return;
      }
      const duration = computeTimelineDurationTicks(project.timeline);
      if (duration <= 0) {
        set({ isPlaying: false });
        return;
      }
      if (playheadTicks >= duration) {
        set({ playheadTicks: 0, isPlaying: true });
      } else {
        set({ isPlaying: true });
      }
    },

    undo: () => {
      const result = historyStack.undo(get().project);
      if (!result) return;
      set({
        project: result.entry.snapshot,
        isDirty: true,
        ...getHistoryMeta(),
      });
      scheduleAutosave(result.entry.snapshot, get().projectFilePath);
    },

    redo: () => {
      const result = historyStack.redo(get().project);
      if (!result) return;
      set({
        project: result.entry.snapshot,
        isDirty: true,
        ...getHistoryMeta(),
      });
      scheduleAutosave(result.entry.snapshot, get().projectFilePath);
    },
  };
});
