import { create } from 'zustand';
import { CommandStack } from '../core/history/commandStack';
import { detectMediaType, normalizePathKey } from '../core/media/formats';
import { inspectMediaAsset } from '../core/media/inspector';
import { extractWaveformPeaks } from '../core/media/waveform';
import {
  createNewProject,
  parseProjectJson,
  serializeProject,
  type CreateProjectOptions,
} from '../core/project/schema';
import {
  applyEffectInstance,
  applyTransitionInstance,
  cloneTimelineItem,
  computeTimelineDurationTicks,
  createClipFromMedia,
  createSectionFromClips,
  createShapeLayerClip,
  createTextLayerClip,
  createTrack,
  duplicateSection,
  duplicateTimelineItems,
  findCompatibleTrack,
  moveTimelineItem,
  reorderTrack,
  splitTimelineItemAtTick,
  trimTimelineItemLeft,
  trimTimelineItemRight,
} from '../core/timeline/operations';
import { secondsToTicks, snapTicksToFrame } from '../core/timeline/timebase';
import { createDefaultParams, getCatalogItem } from '../engines/effects/EffectsEngine';
import { getPlatformBridge, registerSessionFile } from '../services/platform';
import {
  deleteSavedProject,
  listSavedProjects,
  loadProjectFromSummary,
  upsertSavedProject,
  type SavedProjectSummary,
} from '../services/projectLibrary';
import {
  clearRecoveryDraft,
  loadRecoveryDraft,
  writeRecoveryDraft,
  type RecoveryDraft,
} from '../services/recovery';
import { usePreferencesStore } from './preferencesStore';
import type { PickedMediaFile } from '../types/ipc';
import type { MediaReference } from '../types/media';
import type { BreatheCutProject, ProjectSettings } from '../types/project';
import type { Tick } from '../types/time';
import type {
  ShapeKind,
  TimelineItem,
  TimelineTrack,
  TrackKind,
} from '../types/timeline';
import { createId } from '../utils/id';

export type AppView = 'hub' | 'editor';
export type LeftPanelTab = 'media' | 'effects' | 'transitions' | 'text' | 'shapes';

export type EditorSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'project' }
  | { readonly kind: 'media'; readonly mediaId: string }
  | { readonly kind: 'clip'; readonly clipId: string }
  | { readonly kind: 'effect'; readonly clipId: string; readonly effectId: string };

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
  const prefs = usePreferencesStore.getState().preferences;
  if (!prefs.autosaveEnabled) return;
  if (autosaveTimer !== null) {
    window.clearTimeout(autosaveTimer);
  }
  const delayMs = Math.max(1000, prefs.autosaveIntervalSec * 1000);
  autosaveTimer = window.setTimeout(() => {
    void writeRecoveryDraft(project, sourcePath);
  }, delayMs);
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
  currentView: AppView;
  savedProjects: ReadonlyArray<SavedProjectSummary>;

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
  selectedClipIds: ReadonlyArray<string>;
  clipboardClips: ReadonlyArray<TimelineItem>;

  activeLeftTab: LeftPanelTab;
  playheadTicks: Tick;
  isPlaying: boolean;
  viewerZoom: number; // 0 = Ajustar, else 0.5..2.0

  previewUrls: Record<string, string>;
  waveforms: Record<string, ReadonlyArray<number>>;
  notifications: ReadonlyArray<EditorNotification>;
  recoveryDraft: RecoveryDraft | null;

  newProjectModalOpen: boolean;
  settingsModalOpen: boolean;
  budgetModalOpen: boolean;

  // UI & navigation
  setCurrentView: (view: AppView) => void;
  setActiveLeftTab: (tab: LeftPanelTab) => void;
  setSelection: (selection: EditorSelection) => void;
  selectClip: (clipId: string, additive?: boolean) => void;
  clearClipSelection: () => void;
  setNewProjectModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setBudgetModalOpen: (open: boolean) => void;
  setViewerZoom: (zoom: number) => void;
  notify: (severity: EditorNotification['severity'], title: string, message: string) => void;
  dismissNotification: (id: string) => void;

  // Project hub & lifecycle
  refreshSavedProjects: () => void;
  createProject: (options: CreateProjectOptions) => void;
  openProject: () => Promise<void>;
  importProjectToLibrary: () => Promise<void>;
  openSavedProject: (summary: SavedProjectSummary) => Promise<void>;
  deleteProjectFromLibrary: (projectId: string) => void;
  saveProject: () => Promise<void>;
  saveProjectAs: () => Promise<void>;
  updateProjectSettings: (patch: Partial<ProjectSettings>, name?: string, storageLocation?: string) => void;
  checkRecovery: () => Promise<void>;
  restoreRecovery: () => Promise<void>;
  discardRecovery: () => Promise<void>;

  // Media management
  importMediaFromDialog: () => Promise<void>;
  importMediaFromFiles: (files: ReadonlyArray<File>) => Promise<void>;
  relinkMedia: (mediaId: string) => Promise<void>;
  verifyAllMediaAvailability: () => Promise<void>;
  removeMediaReference: (mediaId: string) => void;

  // Tracks & layers
  addTrack: (kind: TrackKind, parentTrackId?: string | null) => void;
  removeTrack: (trackId: string) => void;
  moveTrackOrder: (trackId: string, direction: 'up' | 'down') => void;
  updateTrack: (trackId: string, patch: Partial<Omit<TimelineTrack, 'id' | 'kind'>>) => void;

  // Clips, text & shapes
  addMediaToTimeline: (mediaId: string, targetTrackId?: string, startTicks?: Tick) => void;
  addTextLayer: (textContent?: string, targetTrackId?: string, startTicks?: Tick) => void;
  addShapeLayer: (shapeKind: ShapeKind, targetTrackId?: string, startTicks?: Tick) => void;
  removeClip: (clipId: string) => void;
  removeSelectedClips: () => void;
  splitClipAtPlayhead: (clipId?: string) => void;
  copySelectedClips: () => void;
  cutSelectedClips: () => void;
  pasteClipsAtPlayhead: () => void;
  duplicateSelectedClips: () => void;
  updateClip: (clipId: string, patch: Partial<TimelineItem>, recordUndoLabel?: string) => void;

  // Sections (agrupaciones)
  createSectionFromSelection: (name: string, color: string) => void;
  duplicateSectionById: (sectionId: string) => void;
  removeSectionById: (sectionId: string) => void;

  // Effects & transitions
  applyEffectToClip: (clipId: string, effectId: string) => void;
  updateEffectParameter: (
    clipId: string,
    effectInstanceId: string,
    key: string,
    value: number | string | boolean
  ) => void;
  toggleEffectEnabled: (clipId: string, effectInstanceId: string) => void;
  removeEffectFromClip: (clipId: string, effectInstanceId: string) => void;
  applyTransitionToClip: (clipId: string, transitionId: string, placement: 'in' | 'out', durationSec?: number) => void;
  updateTransitionDuration: (clipId: string, transitionInstanceId: string, durationSec: number) => void;
  removeTransitionFromClip: (clipId: string, transitionInstanceId: string) => void;

  // Drag / trim transactions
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

const initialPrefs = usePreferencesStore.getState().preferences;

export const useEditorStore = create<EditorStoreState>((set, get) => {
  const triggerWaveformExtraction = (mediaId: string, type: MediaReference['type'], previewUrl: string | null) => {
    if (!previewUrl || (type !== 'audio' && type !== 'video')) return;
    void extractWaveformPeaks(mediaId, previewUrl).then((peaks) => {
      if (!peaks) return;
      set((state) => ({
        waveforms: { ...state.waveforms, [mediaId]: peaks },
      }));
    });
  };

  const ingestPickedFiles = async (pickedFiles: ReadonlyArray<PickedMediaFile>) => {
    if (pickedFiles.length === 0) return;

    const existingPaths = new Set(
      get().project.media.map((m) => normalizePathKey(m.originalPath))
    );
    const newEntries: Array<{ ref: MediaReference; picked: PickedMediaFile }> = [];
    let skippedDuplicates = 0;

    for (const file of pickedFiles) {
      const normalized = normalizePathKey(file.path);
      if (existingPaths.has(normalized)) {
        skippedDuplicates += 1;
        continue;
      }

      const detectedType = detectMediaType(file.name);
      if (!detectedType) {
        get().notify(
          'error',
          'Formato no compatible',
          `"${file.name}" no es un archivo de vídeo, audio o imagen compatible.`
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
        availabilityError: file.readable ? null : 'No se pudo leer el archivo desde la ruta vinculada.',
        thumbnailDataUrl: null,
        proxy: { enabled: false, proxyPath: null, width: null, height: null, status: 'none' },
        importedAt: new Date().toISOString(),
      };
      newEntries.push({ ref, picked: file });
    }

    if (skippedDuplicates > 0) {
      get().notify(
        'info',
        'Duplicados omitidos',
        `${skippedDuplicates} archivo${skippedDuplicates === 1 ? ' ya está' : 's ya están'} vinculados en este proyecto.`
      );
    }

    if (newEntries.length === 0) return;

    const nextUrls = { ...get().previewUrls };
    for (const entry of newEntries) {
      if (entry.picked.previewUrl) nextUrls[entry.ref.id] = entry.picked.previewUrl;
    }

    const currProject = get().project;
    historyStack.push(
      newEntries.length === 1
        ? `Importar ${newEntries[0].ref.displayName}`
        : `Importar ${newEntries.length} recursos`,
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

    for (const { ref, picked } of newEntries) {
      if (!picked.readable) continue;
      triggerWaveformExtraction(ref.id, ref.type, picked.previewUrl);

      void inspectMediaAsset({
        name: picked.name,
        type: ref.type,
        previewUrl: picked.previewUrl,
        fileObject: picked.fileObject,
      })
        .then((result) => {
          const latest = get().project;
          if (!latest.media.some((m) => m.id === ref.id)) return;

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

          set({ project: { ...latest, media: patchedMedia } });
          scheduleAutosave({ ...latest, media: patchedMedia }, get().projectFilePath);

          if (hasDecodingIssue) {
            get().notify(
              'warning',
              'Metadatos no disponibles',
              `"${ref.displayName}" se vinculó, pero no pudo decodificarse: ${result.warnings[0]}`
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
                        err instanceof Error ? err.message : 'Error al analizar el recurso.',
                    }
                  : m
              ),
            },
          });
        });
    }
  };

  return {
    currentView: initialPrefs.openHubOnStart ? 'hub' : 'editor',
    savedProjects: listSavedProjects(),

    project: createNewProject({
      zoomPixelsPerSecond: initialPrefs.defaultZoomPxPerSec,
      snappingEnabled: initialPrefs.snapEnabledByDefault,
      audioSampleRate: initialPrefs.defaultAudioSampleRate,
    }),
    projectFilePath: null,
    isDirty: false,
    isSaving: false,
    lastSavedAt: null,

    canUndo: false,
    canRedo: false,
    undoLabel: null,
    redoLabel: null,

    selection: { kind: 'project' },
    selectedClipIds: [],
    clipboardClips: [],

    activeLeftTab: 'media',
    playheadTicks: 0,
    isPlaying: false,
    viewerZoom: 0,

    previewUrls: {},
    waveforms: {},
    notifications: [],
    recoveryDraft: null,

    newProjectModalOpen: false,
    settingsModalOpen: false,
    budgetModalOpen: false,

    setCurrentView: (view) => set({ currentView: view, isPlaying: false }),
    setActiveLeftTab: (tab) => set({ activeLeftTab: tab }),
    setSelection: (selection) => {
      if (selection.kind === 'clip') {
        set({ selection, selectedClipIds: [selection.clipId] });
      } else if (selection.kind === 'effect') {
        set({ selection, selectedClipIds: [selection.clipId] });
      } else {
        set({ selection, selectedClipIds: [] });
      }
    },

    selectClip: (clipId, additive = false) => {
      if (!additive) {
        set({ selection: { kind: 'clip', clipId }, selectedClipIds: [clipId] });
        return;
      }
      const prev = get().selectedClipIds;
      const exists = prev.includes(clipId);
      const next = exists ? prev.filter((id) => id !== clipId) : [...prev, clipId];
      if (next.length === 0) {
        set({ selection: { kind: 'project' }, selectedClipIds: [] });
      } else {
        set({
          selection: { kind: 'clip', clipId: next[next.length - 1] },
          selectedClipIds: next,
        });
      }
    },

    clearClipSelection: () => set({ selection: { kind: 'project' }, selectedClipIds: [] }),
    setNewProjectModalOpen: (open) => set({ newProjectModalOpen: open }),
    setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),
    setBudgetModalOpen: (open) => set({ budgetModalOpen: open }),
    setViewerZoom: (zoom) => set({ viewerZoom: zoom }),

    notify: (severity, title, message) => {
      const id = createId('ntf');
      set((state) => ({
        notifications: [...state.notifications.slice(-4), { id, severity, title, message }],
      }));
      if (severity !== 'error') {
        window.setTimeout(() => get().dismissNotification(id), 5000);
      }
    },

    dismissNotification: (id) => {
      set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
      }));
    },

    refreshSavedProjects: () => set({ savedProjects: listSavedProjects() }),

    createProject: (options) => {
      const prefs = usePreferencesStore.getState().preferences;
      const fresh = createNewProject({
        ...options,
        zoomPixelsPerSecond: options.zoomPixelsPerSecond ?? prefs.defaultZoomPxPerSec,
        snappingEnabled: options.snappingEnabled ?? prefs.snapEnabledByDefault,
        audioSampleRate: options.audioSampleRate ?? prefs.defaultAudioSampleRate,
      });
      historyStack.clear();
      gestureSnapshot = null;
      void clearRecoveryDraft();
      const savedProjects = upsertSavedProject(fresh, null);
      set({
        project: fresh,
        savedProjects,
        projectFilePath: null,
        isDirty: false,
        lastSavedAt: fresh.metadata.updatedAt,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        selectedClipIds: [],
        previewUrls: {},
        waveforms: {},
        newProjectModalOpen: false,
        currentView: 'editor',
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
          get().notify('error', 'No se pudo abrir el proyecto', parsed.error);
          return;
        }

        historyStack.clear();
        gestureSnapshot = null;
        void clearRecoveryDraft();
        const savedProjects = upsertSavedProject(parsed.project, res.filePath);

        set({
          project: parsed.project,
          savedProjects,
          projectFilePath: res.filePath,
          isDirty: false,
          lastSavedAt: parsed.project.metadata.updatedAt,
          playheadTicks: 0,
          isPlaying: false,
          selection: { kind: 'project' },
          selectedClipIds: [],
          previewUrls: {},
          waveforms: {},
          currentView: 'editor',
          ...getHistoryMeta(),
        });

        await get().verifyAllMediaAvailability();
        get().notify('info', 'Proyecto abierto', `Se cargó "${parsed.project.metadata.name}".`);
      } catch (err) {
        get().notify(
          'error',
          'Error al abrir',
          err instanceof Error ? err.message : 'No se pudo leer el archivo .bcut.'
        );
      }
    },

    importProjectToLibrary: async () => {
      try {
        const bridge = getPlatformBridge();
        const res = await bridge.project.openDialog();
        if (res.canceled) return;

        const parsed = parseProjectJson(res.content);
        if (!parsed.ok) {
          get().notify('error', 'Proyecto inválido', parsed.error);
          return;
        }

        const savedProjects = upsertSavedProject(parsed.project, res.filePath);
        set({ savedProjects });
        get().notify('info', 'Proyecto importado', `"${parsed.project.metadata.name}" se añadió a tus proyectos.`);
      } catch (err) {
        get().notify(
          'error',
          'Error al importar',
          err instanceof Error ? err.message : 'No se pudo importar el archivo .bcut.'
        );
      }
    },

    openSavedProject: async (summary) => {
      const loaded = loadProjectFromSummary(summary);
      if (!loaded) {
        get().notify('error', 'Proyecto dañado', 'No se pudo restaurar este proyecto desde el registro local.');
        return;
      }
      historyStack.clear();
      gestureSnapshot = null;
      set({
        project: loaded,
        projectFilePath: summary.filePath,
        isDirty: false,
        lastSavedAt: summary.updatedAt,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        selectedClipIds: [],
        previewUrls: {},
        waveforms: {},
        currentView: 'editor',
        ...getHistoryMeta(),
      });
      await get().verifyAllMediaAvailability();
    },

    deleteProjectFromLibrary: (projectId) => {
      const savedProjects = deleteSavedProject(projectId);
      set({ savedProjects });
      get().notify('info', 'Proyecto eliminado', 'El proyecto se eliminó del registro local.');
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
        const savedProjects = upsertSavedProject(project, res.filePath);
        set({
          savedProjects,
          isDirty: false,
          isSaving: false,
          lastSavedAt: res.savedAt,
        });
        get().notify('info', 'Proyecto guardado', `Guardado en ${res.filePath}.`);
      } catch (err) {
        set({ isSaving: false });
        get().notify(
          'error',
          'Error al guardar',
          err instanceof Error ? err.message : 'No se pudo guardar el archivo .bcut.'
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
        const savedProjects = upsertSavedProject(project, res.filePath);
        set({
          savedProjects,
          projectFilePath: res.filePath,
          isDirty: false,
          isSaving: false,
          lastSavedAt: res.savedAt,
        });
        get().notify('info', 'Proyecto guardado', `Guardado como ${res.filePath}.`);
      } catch (err) {
        set({ isSaving: false });
        get().notify(
          'error',
          'Error al guardar',
          err instanceof Error ? err.message : 'No se pudo guardar el archivo .bcut.'
        );
      }
    },

    updateProjectSettings: (patch, name, storageLocation) => {
      const curr = get().project;
      const next: BreatheCutProject = {
        ...curr,
        metadata: {
          ...curr.metadata,
          ...(name !== undefined ? { name } : {}),
          ...(storageLocation !== undefined ? { storageLocation } : {}),
        },
        settings: { ...curr.settings, ...patch },
      };
      applyProjectMutation(set, get, 'Actualizar configuración del proyecto', next);
    },

    checkRecovery: async () => {
      const draft = await loadRecoveryDraft();
      if (draft) set({ recoveryDraft: draft });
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
        selectedClipIds: [],
        playheadTicks: 0,
        isPlaying: false,
        currentView: 'editor',
        ...getHistoryMeta(),
      });
      await get().verifyAllMediaAvailability();
      get().notify('info', 'Borrador recuperado', `Se restauró "${draft.project.metadata.name}".`);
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
          'Error al importar recursos',
          err instanceof Error ? err.message : 'No se pudo abrir el explorador de archivos.'
        );
      }
    },

    importMediaFromFiles: async (files) => {
      if (files.length === 0) return;
      const bridge = getPlatformBridge();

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
                  availabilityError: res.readable ? null : 'El archivo seleccionado no se puede leer.',
                }
              : m
          ),
        };

        applyProjectMutation(set, get, `Revincular ${res.name}`, nextProject);
        set({ previewUrls: nextUrls });

        if (res.readable) {
          triggerWaveformExtraction(mediaId, target.type, res.previewUrl);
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
        get().notify('info', 'Recurso revinculado', `"${res.name}" vuelve a estar disponible.`);
      } catch (err) {
        get().notify(
          'error',
          'Error al revincular',
          err instanceof Error ? err.message : 'No se pudo revincular el recurso.'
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
                ? 'En navegador debes revincular el archivo local para restaurar su vista previa.'
                : 'Archivo movido, renombrado o sin permisos de lectura.',
          };
        }
        if (status.previewUrl) {
          nextUrls[media.id] = status.previewUrl;
          triggerWaveformExtraction(media.id, media.type, status.previewUrl);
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
          'Recursos sin conexión',
          `${missingCount} archivo${missingCount === 1 ? ' vinculado falta' : 's vinculados faltan'} y deben revincularse.`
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
          'Recurso en uso',
          `Elimina primero los ${usedCount} clip${usedCount === 1 ? '' : 's'} en la línea de tiempo que usan "${target.displayName}".`
        );
        return;
      }

      const next: BreatheCutProject = {
        ...curr,
        media: curr.media.filter((m) => m.id !== mediaId),
      };
      applyProjectMutation(set, get, `Eliminar recurso ${target.displayName}`, next);
      const currentSel = get().selection;
      if (currentSel.kind === 'media' && currentSel.mediaId === mediaId) {
        set({ selection: { kind: 'project' } });
      }
    },

    addTrack: (kind, parentTrackId = null) => {
      const curr = get().project;
      const newTrack = createTrack(curr.timeline.tracks, kind, { parentTrackId });
      let nextTracks: TimelineTrack[];
      if (parentTrackId) {
        const parentIdx = curr.timeline.tracks.findIndex((t) => t.id === parentTrackId);
        nextTracks = [...curr.timeline.tracks];
        nextTracks.splice(Math.max(0, parentIdx + 1), 0, newTrack);
      } else {
        nextTracks = kind === 'audio' ? [...curr.timeline.tracks, newTrack] : [newTrack, ...curr.timeline.tracks];
      }
      const normalized = nextTracks.map((t, index) => ({ ...t, order: index }));

      applyProjectMutation(set, get, `Añadir pista de ${kind}`, {
        ...curr,
        timeline: { ...curr.timeline, tracks: normalized },
      });
    },

    removeTrack: (trackId) => {
      const curr = get().project;
      const track = curr.timeline.tracks.find((t) => t.id === trackId);
      if (!track) return;
      if (curr.timeline.tracks.length <= 1) {
        get().notify('warning', 'Pista requerida', 'Debe quedar al menos una pista en la línea de tiempo.');
        return;
      }
      const removedIds = new Set(
        curr.timeline.tracks
          .filter((t) => t.id === trackId || t.parentTrackId === trackId)
          .map((t) => t.id)
      );
      const remainingTracks = curr.timeline.tracks
        .filter((t) => !removedIds.has(t.id))
        .map((t, idx) => ({ ...t, order: idx }));
      const remainingItems = curr.timeline.items.filter((i) => !removedIds.has(i.trackId));

      applyProjectMutation(set, get, `Eliminar pista ${track.name}`, {
        ...curr,
        timeline: { ...curr.timeline, tracks: remainingTracks, items: remainingItems },
      });
    },

    moveTrackOrder: (trackId, direction) => {
      const curr = get().project;
      const nextTracks = reorderTrack(curr.timeline.tracks, trackId, direction);
      applyProjectMutation(set, get, 'Reordenar pista', {
        ...curr,
        timeline: { ...curr.timeline, tracks: nextTracks },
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
      if (
        ('heightPx' in patch || 'collapsed' in patch || 'volume' in patch) &&
        Object.keys(patch).length === 1
      ) {
        set({ project: next });
        return;
      }
      applyProjectMutation(set, get, 'Editar pista', next);
    },

    addMediaToTimeline: (mediaId, targetTrackId, startTicks) => {
      const curr = get().project;
      const media = curr.media.find((m) => m.id === mediaId);
      if (!media) {
        get().notify('error', 'Recurso no encontrado', 'No se puede añadir un recurso inexistente.');
        return;
      }

      let track = targetTrackId
        ? curr.timeline.tracks.find((t) => t.id === targetTrackId) ?? null
        : findCompatibleTrack(curr.timeline.tracks, media.type);

      let nextTracks = [...curr.timeline.tracks];
      if (!track) {
        const neededKind: TrackKind = media.type === 'audio' ? 'audio' : media.type === 'image' ? 'image' : 'video';
        track = createTrack(nextTracks, neededKind);
        nextTracks = (neededKind === 'audio' ? [...nextTracks, track] : [track, ...nextTracks]).map(
          (t, idx) => ({ ...t, order: idx })
        );
      }

      if (track.locked) {
        get().notify('warning', 'Pista bloqueada', `Desbloquea "${track.name}" para añadir clips.`);
        return;
      }

      const prefs = usePreferencesStore.getState().preferences;
      const clipStart = startTicks ?? get().playheadTicks;
      const layerOrder = curr.timeline.items.filter((i) => i.trackId === track.id).length;
      const newClip = createClipFromMedia({
        media,
        trackId: track.id,
        startTicks: clipStart,
        layerOrder,
        frameRate: curr.settings.frameRate,
        defaultImageDurationSec: prefs.defaultImageDurationSec,
      });

      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: nextTracks,
          items: [...curr.timeline.items, newClip],
        },
      };

      applyProjectMutation(set, get, `Añadir ${media.displayName} a ${track.name}`, next);
      set({ selection: { kind: 'clip', clipId: newClip.id }, selectedClipIds: [newClip.id] });
    },

    addTextLayer: (textContent, targetTrackId, startTicks) => {
      const curr = get().project;
      let track = targetTrackId
        ? curr.timeline.tracks.find((t) => t.id === targetTrackId) ?? null
        : curr.timeline.tracks.find((t) => t.kind === 'text' && !t.locked) ??
          curr.timeline.tracks.find((t) => t.kind === 'layer' && !t.locked) ??
          null;

      let nextTracks = [...curr.timeline.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'text');
        nextTracks = [track, ...nextTracks].map((t, idx) => ({ ...t, order: idx }));
      }

      const prefs = usePreferencesStore.getState().preferences;
      const clip = createTextLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        layerOrder: curr.timeline.items.filter((i) => i.trackId === track.id).length,
        frameRate: curr.settings.frameRate,
        textContent,
        durationSec: prefs.defaultTextDurationSec,
      });

      applyProjectMutation(set, get, 'Añadir capa de texto', {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: nextTracks,
          items: [...curr.timeline.items, clip],
        },
      });
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addShapeLayer: (shapeKind, targetTrackId, startTicks) => {
      const curr = get().project;
      let track = targetTrackId
        ? curr.timeline.tracks.find((t) => t.id === targetTrackId) ?? null
        : curr.timeline.tracks.find((t) => t.kind === 'shape' && !t.locked) ??
          curr.timeline.tracks.find((t) => t.kind === 'layer' && !t.locked) ??
          null;

      let nextTracks = [...curr.timeline.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'shape');
        nextTracks = [track, ...nextTracks].map((t, idx) => ({ ...t, order: idx }));
      }

      const prefs = usePreferencesStore.getState().preferences;
      const clip = createShapeLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        layerOrder: curr.timeline.items.filter((i) => i.trackId === track.id).length,
        frameRate: curr.settings.frameRate,
        shapeKind,
        durationSec: prefs.defaultTextDurationSec,
      });

      applyProjectMutation(set, get, 'Añadir forma gráfica', {
        ...curr,
        timeline: {
          ...curr.timeline,
          tracks: nextTracks,
          items: [...curr.timeline.items, clip],
        },
      });
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    removeClip: (clipId) => {
      const curr = get().project;
      const clip = curr.timeline.items.find((i) => i.id === clipId);
      if (!clip) return;
      if (clip.locked) {
        get().notify('warning', 'Clip bloqueado', 'Desbloquea este clip antes de eliminarlo.');
        return;
      }
      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          items: curr.timeline.items.filter((i) => i.id !== clipId),
          sections: (curr.timeline.sections ?? [])
            .map((s) => ({ ...s, clipIds: s.clipIds.filter((id) => id !== clipId) }))
            .filter((s) => s.clipIds.length > 0),
        },
      };
      applyProjectMutation(set, get, `Eliminar clip ${clip.name}`, next);
      const currentSel = get().selection;
      const nextSelectedIds = get().selectedClipIds.filter((id) => id !== clipId);
      set({
        selectedClipIds: nextSelectedIds,
        selection:
          (currentSel.kind === 'clip' || currentSel.kind === 'effect') && currentSel.clipId === clipId
            ? { kind: 'project' }
            : currentSel,
      });
    },

    removeSelectedClips: () => {
      const ids = get().selectedClipIds;
      if (ids.length === 0) return;
      const curr = get().project;
      const idSet = new Set(ids);
      const locked = curr.timeline.items.filter((i) => idSet.has(i.id) && i.locked);
      if (locked.length === ids.length) {
        get().notify('warning', 'Clips bloqueados', 'Los clips seleccionados están bloqueados.');
        return;
      }
      const removable = new Set(
        curr.timeline.items.filter((i) => idSet.has(i.id) && !i.locked).map((i) => i.id)
      );
      const next: BreatheCutProject = {
        ...curr,
        timeline: {
          ...curr.timeline,
          items: curr.timeline.items.filter((i) => !removable.has(i.id)),
          sections: (curr.timeline.sections ?? [])
            .map((s) => ({ ...s, clipIds: s.clipIds.filter((id) => !removable.has(id)) }))
            .filter((s) => s.clipIds.length > 0),
        },
      };
      applyProjectMutation(
        set,
        get,
        removable.size === 1 ? 'Eliminar clip' : `Eliminar ${removable.size} clips`,
        next
      );
      set({ selection: { kind: 'project' }, selectedClipIds: [] });
    },

    splitClipAtPlayhead: (clipId) => {
      const curr = get().project;
      const sel = get().selection;
      const targetId =
        clipId ?? (sel.kind === 'clip' || sel.kind === 'effect' ? sel.clipId : null);
      if (!targetId) return;
      const nextTimeline = splitTimelineItemAtTick(
        curr.timeline,
        targetId,
        get().playheadTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === curr.timeline) {
        get().notify('info', 'No se puede dividir aquí', 'Coloca el cabezal dentro del clip seleccionado.');
        return;
      }
      applyProjectMutation(set, get, 'Dividir clip', { ...curr, timeline: nextTimeline });
    },

    copySelectedClips: () => {
      const ids = new Set(get().selectedClipIds);
      const items = get().project.timeline.items.filter((i) => ids.has(i.id));
      if (items.length === 0) return;
      set({ clipboardClips: items });
      get().notify(
        'info',
        'Copiado al portapapeles',
        `${items.length} clip${items.length === 1 ? '' : 's'} listo${items.length === 1 ? '' : 's'} para pegar.`
      );
    },

    cutSelectedClips: () => {
      const ids = new Set(get().selectedClipIds);
      const items = get().project.timeline.items.filter((i) => ids.has(i.id) && !i.locked);
      if (items.length === 0) return;
      set({ clipboardClips: items });
      get().removeSelectedClips();
    },

    pasteClipsAtPlayhead: () => {
      const { clipboardClips, playheadTicks, project } = get();
      if (clipboardClips.length === 0) return;
      const minStart = Math.min(...clipboardClips.map((c) => c.startTicks));
      const pasted = clipboardClips.map((clip) =>
        cloneTimelineItem(
          clip,
          snapTicksToFrame(playheadTicks + (clip.startTicks - minStart), project.settings.frameRate),
          null
        )
      );
      applyProjectMutation(set, get, `Pegar ${pasted.length} clip(s)`, {
        ...project,
        timeline: {
          ...project.timeline,
          items: [...project.timeline.items, ...pasted],
        },
      });
      set({
        selectedClipIds: pasted.map((p) => p.id),
        selection: { kind: 'clip', clipId: pasted[0].id },
      });
    },

    duplicateSelectedClips: () => {
      const { selectedClipIds, project } = get();
      if (selectedClipIds.length === 0) return;
      const { timeline, newClipIds } = duplicateTimelineItems(
        project.timeline,
        selectedClipIds,
        project.settings.frameRate
      );
      if (newClipIds.length === 0) return;
      applyProjectMutation(set, get, `Duplicar ${newClipIds.length} clip(s)`, {
        ...project,
        timeline,
      });
      set({
        selectedClipIds: newClipIds,
        selection: { kind: 'clip', clipId: newClipIds[0] },
      });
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

    createSectionFromSelection: (name, color) => {
      const { selectedClipIds, project } = get();
      if (selectedClipIds.length === 0) {
        get().notify('info', 'Selecciona clips', 'Selecciona uno o más clips para agruparlos en una sección.');
        return;
      }
      const { timeline, section } = createSectionFromClips(project.timeline, selectedClipIds, name, color);
      if (!section) return;
      applyProjectMutation(set, get, `Crear sección "${section.name}"`, {
        ...project,
        timeline,
      });
      get().notify('info', 'Sección creada', `"${section.name}" agrupa ${section.clipIds.length} clip(s).`);
    },

    duplicateSectionById: (sectionId) => {
      const curr = get().project;
      const { timeline, newSection, newClipIds } = duplicateSection(
        curr.timeline,
        sectionId,
        curr.settings.frameRate
      );
      if (!newSection) return;
      applyProjectMutation(set, get, `Duplicar sección "${newSection.name}"`, {
        ...curr,
        timeline,
      });
      set({
        selectedClipIds: newClipIds,
        selection: newClipIds[0] ? { kind: 'clip', clipId: newClipIds[0] } : { kind: 'project' },
      });
      get().notify(
        'info',
        'Sección duplicada',
        `Se creó "${newSection.name}" de forma completamente independiente.`
      );
    },

    removeSectionById: (sectionId) => {
      const curr = get().project;
      applyProjectMutation(set, get, 'Desagrupar sección', {
        ...curr,
        timeline: {
          ...curr.timeline,
          sections: (curr.timeline.sections ?? []).filter((s) => s.id !== sectionId),
          items: curr.timeline.items.map((item) =>
            item.sectionId === sectionId ? { ...item, sectionId: null } : item
          ),
        },
      });
    },

    applyEffectToClip: (clipId, effectId) => {
      const def = getCatalogItem(effectId);
      if (!def) return;
      if (!def.implemented) {
        get().notify(
          'info',
          'Efecto pendiente',
          `"${def.name}" está marcado como pendiente en esta versión y no se aplicó.`
        );
        return;
      }

      const curr = get().project;
      const clip = curr.timeline.items.find((i) => i.id === clipId);
      if (!clip) return;
      if (clip.locked) {
        get().notify('warning', 'Clip bloqueado', 'Desbloquea el clip para aplicar efectos.');
        return;
      }

      const instanceId = createId('fx');
      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? applyEffectInstance(item, {
              id: instanceId,
              effectId,
              enabled: true,
              parameters: createDefaultParams(def),
            })
          : item
      );

      applyProjectMutation(set, get, `Aplicar ${def.name}`, {
        ...curr,
        timeline: { ...curr.timeline, items: nextItems },
      });
      set({ selection: { kind: 'effect', clipId, effectId: instanceId }, selectedClipIds: [clipId] });
    },

    updateEffectParameter: (clipId, effectInstanceId, key, value) => {
      const curr = get().project;
      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              effects: item.effects.map((fx) =>
                fx.id === effectInstanceId
                  ? { ...fx, parameters: { ...fx.parameters, [key]: value } }
                  : fx
              ),
            }
          : item
      );
      const next = { ...curr, timeline: { ...curr.timeline, items: nextItems } };
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    toggleEffectEnabled: (clipId, effectInstanceId) => {
      const curr = get().project;
      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              effects: item.effects.map((fx) =>
                fx.id === effectInstanceId ? { ...fx, enabled: !fx.enabled } : fx
              ),
            }
          : item
      );
      applyProjectMutation(set, get, 'Alternar efecto', {
        ...curr,
        timeline: { ...curr.timeline, items: nextItems },
      });
    },

    removeEffectFromClip: (clipId, effectInstanceId) => {
      const curr = get().project;
      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? { ...item, effects: item.effects.filter((fx) => fx.id !== effectInstanceId) }
          : item
      );
      applyProjectMutation(set, get, 'Eliminar efecto', {
        ...curr,
        timeline: { ...curr.timeline, items: nextItems },
      });
      set({ selection: { kind: 'clip', clipId }, selectedClipIds: [clipId] });
    },

    applyTransitionToClip: (clipId, transitionId, placement, durationSec) => {
      const def = getCatalogItem(transitionId);
      if (!def || !def.implemented) return;

      const curr = get().project;
      const clip = curr.timeline.items.find((i) => i.id === clipId);
      if (!clip || clip.type === 'audio') return;

      const defaultDur = usePreferencesStore.getState().preferences.defaultTransitionDurationSec;
      const durTicks = Math.min(
        Math.round(clip.durationTicks * 0.5),
        secondsToTicks(durationSec ?? defaultDur)
      );

      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? applyTransitionInstance(item, {
              id: createId('tr'),
              transitionId,
              placement,
              durationTicks: Math.max(1, durTicks),
            })
          : item
      );

      applyProjectMutation(set, get, `Aplicar transición ${def.name}`, {
        ...curr,
        timeline: { ...curr.timeline, items: nextItems },
      });
      set({ selection: { kind: 'clip', clipId }, selectedClipIds: [clipId] });
    },

    updateTransitionDuration: (clipId, transitionInstanceId, durationSec) => {
      const curr = get().project;
      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              transitions: item.transitions.map((tr) =>
                tr.id === transitionInstanceId
                  ? {
                      ...tr,
                      durationTicks: Math.max(
                        secondsToTicks(0.1),
                        Math.min(item.durationTicks, secondsToTicks(durationSec))
                      ),
                    }
                  : tr
              ),
            }
          : item
      );
      const next = { ...curr, timeline: { ...curr.timeline, items: nextItems } };
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    removeTransitionFromClip: (clipId, transitionInstanceId) => {
      const curr = get().project;
      const nextItems = curr.timeline.items.map((item) =>
        item.id === clipId
          ? { ...item, transitions: item.transitions.filter((tr) => tr.id !== transitionInstanceId) }
          : item
      );
      applyProjectMutation(set, get, 'Eliminar transición', {
        ...curr,
        timeline: { ...curr.timeline, items: nextItems },
      });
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
