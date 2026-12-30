import { create } from 'zustand';
import { CommandStack } from '../core/history/commandStack';
import { detectMediaType, normalizePathKey } from '../core/media/formats';
import { inspectMediaAsset } from '../core/media/inspector';
import { extractWaveformPeaks } from '../core/media/waveform';
import { adaptTimelineToAspectRatio } from '../core/project/aspectAdaptation';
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
  createAdjustmentLayerClip,
  createBackgroundLayerClip,
  createCameraLayerClip,
  createCaptionLayerClip,
  createChartLayerClip,
  createClipFromMedia,
  createCompositionLayerClip,
  createParticleLayerClip,
  createSectionFromClips,
  createShapeLayerClip,
  createTextLayerClip,
  createTrack,
  createVisualizerLayerClip,
  duplicateSection,
  duplicateTimelineItems,
  findCompatibleTrack,
  moveTimelineItem,
  reorderTrack,
  splitTimelineItemAtTick,
  trimTimelineItemLeft,
  trimTimelineItemRight,
} from '../core/timeline/operations';
import { secondsToTicks, snapTicksToFrame, ticksToSeconds } from '../core/timeline/timebase';
import {
  clearPropertyKeyframes,
  duplicateKeyframeById,
  removeKeyframeById,
  updateKeyframeById,
  upsertKeyframe,
} from '../engines/animation/AnimationEngine';
import {
  loadInstalledAssetPacks,
  saveInstalledAssetPacks,
  svgAssetToFile,
  type BuiltInAssetItem,
} from '../engines/assets/AssetCatalog';
import {
  analyzeAudioFromUrl,
  detectBeatMarkers,
  type AudioAnalysisData,
} from '../engines/audio/AudioAnalyzer';
import type { SeparatedStemResult } from '../engines/audio/AudioSeparator';
import type { TtsSynthesisResult } from '../engines/audio/TextToSpeechEngine';
import { createDefaultParams, getCatalogItem } from '../engines/effects/EffectsEngine';
import {
  BUILT_IN_PLUGINS,
  createPluginInstance,
} from '../engines/plugins/PluginEngine';
import {
  buildProjectFromTemplate,
  type TemplateWizardOptions,
} from '../engines/templates/TemplateBuilder';
import type { ViralTemplateDefinition } from '../engines/templates/TemplateCatalog';
import {
  buildNestedCompositionFromItems,
  type MotionGraphicPreset,
} from '../engines/templates/MotionGraphicsCatalog';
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
  writeRecoveryDraft,
  type RecoveryDraft,
} from '../services/recovery';
import { usePreferencesStore } from './preferencesStore';
import type { HelpTopicId } from '../components/help/helpCatalog';
import type { PickedMediaFile } from '../types/ipc';
import type { MediaReference } from '../types/media';
import type {
  BreatheCutProject,
  NestedComposition,
  ProjectBackgroundConfig,
  ProjectSettings,
} from '../types/project';
import type { Tick } from '../types/time';
import type {
  AudioReactiveBinding,
  ChartKind,
  ClipMask,
  CreditsConfig,
  EffectInstance,
  EndSequenceTemplateId,
  KeyframeInterpolation,
  KeyframePoint,
  MaskShapeKind,
  MotionPresetId,
  ParticlePreset,
  ShapeKind,
  TimelineItem,
  TimelineMarker,
  TimelineState,
  TimelineTrack,
  TrackKind,
  TransitionRef,
  VisualizerStyle,
} from '../types/timeline';
import { createId } from '../utils/id';

export type PreviewEditMode = 'transform' | 'crop' | 'corner-pin' | 'lasso-crop' | 'lasso-mask';
export type TimelineMode = 'compact' | 'normal' | 'expanded' | 'maximized';
export type PreviewWindowMode = 'normal' | 'expanded' | 'fullscreen';

export type AppView = 'hub' | 'editor';
export type LeftPanelTab =
  | 'media'
  | 'library'
  | 'charts'
  | 'effects'
  | 'transitions'
  | 'animations'
  | 'text'
  | 'shapes'
  | 'store';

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
    historyEntries: historyStack.listHistory(18),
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
  exportModalOpen: boolean;
  templateWizardTemplateId: string | null;
  ttsModalOpen: boolean;
  separatorModalOpen: boolean;
  nodeEditorClipId: string | null;
  creditsModalClipId: string | null;
  endSequenceModalClipId: string | null;
  sequencerModalOpen: boolean;
  activeCompositionId: string | null;
  audioAnalyses: Map<string, AudioAnalysisData>;
  globalEffectsBypass: boolean;
  previewEditMode: PreviewEditMode;
  copiedKeyframe: KeyframePoint | null;
  frameCapturer: (() => string | null) | null;

  // Workspace layout, interactive help, history & free store
  timelineHeightPx: number;
  timelineMode: TimelineMode;
  timelineTrackScale: number;
  previewDetached: boolean;
  previewWindowMode: PreviewWindowMode;
  autoKeyframe: boolean;
  activeHelpTopicId: HelpTopicId | null;
  activeMaskIdForDraw: string | null;
  installedAssetPacks: ReadonlyArray<string>;
  historyEntries: {
    past: ReadonlyArray<{ label: string; timestamp: number }>;
    future: ReadonlyArray<{ label: string; timestamp: number }>;
  };
  undoFlashNonce: number;

  // UI & navigation
  setCurrentView: (view: AppView) => void;
  setActiveLeftTab: (tab: LeftPanelTab) => void;
  setSelection: (selection: EditorSelection) => void;
  selectClip: (clipId: string, additive?: boolean) => void;
  clearClipSelection: () => void;
  setNewProjectModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setBudgetModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setTemplateWizardTemplateId: (templateId: string | null) => void;
  setTtsModalOpen: (open: boolean) => void;
  setSeparatorModalOpen: (open: boolean) => void;
  setNodeEditorClipId: (clipId: string | null) => void;
  setCreditsModalClipId: (clipId: string | null) => void;
  setEndSequenceModalClipId: (clipId: string | null) => void;
  setSequencerModalOpen: (open: boolean) => void;
  getActiveTimeline: () => TimelineState;
  openNestedComposition: (compositionId: string) => void;
  exitNestedComposition: () => void;
  convertSelectionToComposition: () => void;
  setPreviewEditMode: (mode: PreviewEditMode) => void;
  setTimelineHeightPx: (px: number) => void;
  setTimelineMode: (mode: TimelineMode) => void;
  setTimelineTrackScale: (scale: number) => void;
  fitTimelineHeightToContent: () => void;
  setPreviewDetached: (detached: boolean) => void;
  setPreviewWindowMode: (mode: PreviewWindowMode) => void;
  setAutoKeyframe: (enabled: boolean) => void;
  openHelpTopic: (topicId: HelpTopicId) => void;
  closeHelpTopic: () => void;
  setActiveMaskIdForDraw: (maskId: string | null) => void;
  addChartLayer: (chartKind: ChartKind, targetTrackId?: string, startTicks?: Tick) => void;
  addBackgroundLayer: (background?: ProjectBackgroundConfig, targetTrackId?: string, startTicks?: Tick) => void;
  addVisualizerLayer: (style?: VisualizerStyle, targetTrackId?: string, startTicks?: Tick) => void;
  addAdjustmentLayer: (targetTrackId?: string, startTicks?: Tick) => void;
  addParticleLayer: (preset?: ParticlePreset, targetTrackId?: string, startTicks?: Tick) => void;
  addCameraLayer: (targetTrackId?: string, startTicks?: Tick) => void;
  addMotionGraphicPrefab: (preset: MotionGraphicPreset, startTicks?: Tick) => void;
  addCreditsCompositionClip: (creditsConfig: CreditsConfig, durationSec: number) => void;
  addEndSequenceCompositionClip: (
    composition: NestedComposition,
    templateId: EndSequenceTemplateId,
    durationTicks: Tick
  ) => void;
  addMaskToClip: (clipId: string, kind: MaskShapeKind) => string;
  updateMaskInClip: (clipId: string, maskId: string, patch: Partial<Omit<ClipMask, 'id'>>) => void;
  removeMaskFromClip: (clipId: string, maskId: string) => void;
  applyMotionPresetToClip: (clipId: string, slot: 'in' | 'out' | 'loop', preset: MotionPresetId) => void;
  createAssetFolder: (name: string) => void;
  moveMediaToFolder: (mediaId: string, folderId: string | null) => void;
  installAssetPack: (packId: string) => void;
  uninstallAssetPack: (packId: string) => void;
  importBuiltInAsset: (asset: BuiltInAssetItem, addToTimeline?: boolean) => Promise<void>;
  registerFrameCapturer: (fn: (() => string | null) | null) => void;
  captureCurrentFrameAsThumbnail: (clipId?: string) => void;
  setProjectCustomThumbnail: (dataUrl: string | null) => void;
  setViewerZoom: (zoom: number) => void;
  notify: (severity: EditorNotification['severity'], title: string, message: string) => void;
  dismissNotification: (id: string) => void;

  // Audio analysis, TTS, stem separation, beat markers & audio reactivity
  analyzeAudioMedia: (mediaId: string) => Promise<AudioAnalysisData | undefined>;
  importTtsResult: (result: TtsSynthesisResult, addToTimeline: boolean, addCaptions: boolean) => Promise<void>;
  importSeparatedStems: (stems: ReadonlyArray<SeparatedStemResult>) => Promise<void>;
  generateBeatMarkersFromAudio: (mediaId: string, sensitivity?: number) => Promise<void>;
  addMarker: (timeTicks: Tick, label?: string) => void;
  removeMarker: (markerId: string) => void;
  jumpToBeatMarker: (direction: 'prev' | 'next') => void;
  addAudioReactiveBinding: (clipId: string) => void;
  updateAudioReactiveBinding: (
    clipId: string,
    bindingId: string,
    patch: Partial<Omit<AudioReactiveBinding, 'id'>>
  ) => void;
  removeAudioReactiveBinding: (clipId: string, bindingId: string) => void;
  setGlobalEffectsBypass: (bypass: boolean) => void;
  updateGlobalEffects: (nextEffects: ReadonlyArray<EffectInstance>) => void;
  adaptProjectAspectRatio: (targetAspect: string, width: number, height: number) => void;

  // Project hub & lifecycle
  refreshSavedProjects: () => void;
  createProject: (options: CreateProjectOptions) => void;
  createProjectFromTemplate: (
    template: ViralTemplateDefinition,
    options: TemplateWizardOptions
  ) => Promise<void>;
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
  importRecordedAudio: (file: File) => Promise<void>;
  replaceClipSourceFromDialog: (clipId: string, preserveBounds: boolean) => Promise<void>;
  relinkMedia: (mediaId: string) => Promise<void>;
  verifyAllMediaAvailability: () => Promise<void>;
  removeMediaReference: (mediaId: string) => void;

  // Tracks & layers
  addTrack: (kind: TrackKind, parentTrackId?: string | null) => void;
  removeTrack: (trackId: string) => void;
  moveTrackOrder: (trackId: string, direction: 'up' | 'down') => void;
  updateTrack: (trackId: string, patch: Partial<Omit<TimelineTrack, 'id' | 'kind'>>) => void;

  // Clips, text, shapes & captions
  addMediaToTimeline: (mediaId: string, targetTrackId?: string, startTicks?: Tick) => void;
  addTextLayer: (textContent?: string, targetTrackId?: string, startTicks?: Tick) => void;
  addShapeLayer: (shapeKind: ShapeKind, targetTrackId?: string, startTicks?: Tick) => void;
  addCaptionLayer: (scope: 'clip' | 'project', sourceClipId?: string | null) => void;
  removeClip: (clipId: string) => void;
  removeSelectedClips: () => void;
  splitClipAtPlayhead: (clipId?: string) => void;
  copySelectedClips: () => void;
  cutSelectedClips: () => void;
  pasteClipsAtPlayhead: () => void;
  duplicateSelectedClips: () => void;
  updateClip: (clipId: string, patch: Partial<TimelineItem>, recordUndoLabel?: string) => void;
  resetClipAllProperties: (clipId: string) => void;

  // Keyframes & animation
  upsertClipKeyframe: (
    clipId: string,
    property: string,
    value: number,
    interpolation?: KeyframeInterpolation,
    bezier?: readonly [number, number, number, number]
  ) => void;
  updateClipKeyframe: (
    clipId: string,
    property: string,
    keyframeId: string,
    patch: Partial<Omit<KeyframePoint, 'id'>>
  ) => void;
  removeClipKeyframe: (clipId: string, property: string, keyframeId: string) => void;
  duplicateClipKeyframe: (clipId: string, property: string, keyframeId: string) => void;
  clearClipPropertyKeyframes: (clipId: string, property: string) => void;
  copyKeyframe: (kf: KeyframePoint) => void;
  pasteKeyframeAtPlayhead: (clipId: string, property: string) => void;

  // Plugins
  applyPluginToClip: (clipId: string, pluginId: string) => void;
  updatePluginParameter: (
    clipId: string,
    pluginInstanceId: string,
    key: string,
    value: number | string | boolean
  ) => void;
  togglePluginEnabled: (clipId: string, pluginInstanceId: string) => void;
  removePluginFromClip: (clipId: string, pluginInstanceId: string) => void;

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
  updateTransitionConfig: (
    clipId: string,
    transitionInstanceId: string,
    patch: Partial<Omit<TransitionRef, 'id' | 'transitionId' | 'placement'>>
  ) => void;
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

function getTimelineForState(
  project: BreatheCutProject,
  activeCompositionId: string | null
): TimelineState {
  if (activeCompositionId) {
    const comp = (project.compositions ?? []).find((c) => c.id === activeCompositionId);
    if (comp) return comp.timeline;
  }
  return project.timeline;
}

function replaceActiveTimeline(
  project: BreatheCutProject,
  activeCompositionId: string | null,
  nextTimeline: TimelineState
): BreatheCutProject {
  if (activeCompositionId && (project.compositions ?? []).some((c) => c.id === activeCompositionId)) {
    return {
      ...project,
      compositions: (project.compositions ?? []).map((c) =>
        c.id === activeCompositionId ? { ...c, timeline: nextTimeline } : c
      ),
    };
  }
  return { ...project, timeline: nextTimeline };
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
    templateWizardTemplateId: null,
    ttsModalOpen: false,
    separatorModalOpen: false,
    nodeEditorClipId: null,
    creditsModalClipId: null,
    endSequenceModalClipId: null,
    sequencerModalOpen: false,
    activeCompositionId: null,
    audioAnalyses: new Map<string, AudioAnalysisData>(),
    globalEffectsBypass: false,
    timelineHeightPx: 248,
    timelineMode: 'normal',
    timelineTrackScale: 1,
    previewDetached: false,
    previewWindowMode: 'normal',
    autoKeyframe: true,
    activeHelpTopicId: null,
    activeMaskIdForDraw: null,
    installedAssetPacks: loadInstalledAssetPacks(),
    historyEntries: { past: [], future: [] },
    undoFlashNonce: 0,

    setTimelineHeightPx: (px) => {
      const clamped = Math.max(128, Math.min(620, Math.round(px)));
      set({ timelineHeightPx: clamped, timelineMode: clamped <= 170 ? 'compact' : clamped >= 380 ? 'expanded' : 'normal' });
    },
    setTimelineMode: (mode) => {
      if (mode === 'compact') set({ timelineMode: 'compact', timelineHeightPx: 156 });
      else if (mode === 'normal') set({ timelineMode: 'normal', timelineHeightPx: 248 });
      else if (mode === 'expanded') set({ timelineMode: 'expanded', timelineHeightPx: 410 });
      else set({ timelineMode: 'maximized' });
    },
    setTimelineTrackScale: (scale) => set({ timelineTrackScale: Math.max(0.65, Math.min(1.8, Number(scale.toFixed(2)))) }),
    fitTimelineHeightToContent: () => {
      const state = get();
      const tl = getTimelineForState(state.project, state.activeCompositionId);
      const tracks = tl.tracks.filter(
        (t) => !t.parentTrackId || !tl.tracks.find((p) => p.id === t.parentTrackId)?.collapsed
      );
      const tracksH = tracks.reduce((acc, t) => acc + Math.round(t.heightPx * state.timelineTrackScale), 0);
      const needed = Math.max(144, Math.min(540, 38 + 30 + tracksH + 22));
      set({ timelineHeightPx: needed, timelineMode: needed <= 170 ? 'compact' : needed >= 380 ? 'expanded' : 'normal' });
    },
    setPreviewDetached: (detached) => set({ previewDetached: detached, previewWindowMode: 'normal' }),
    setPreviewWindowMode: (mode) => set({ previewWindowMode: mode }),
    setAutoKeyframe: (enabled) => set({ autoKeyframe: enabled }),
    openHelpTopic: (topicId) => set({ activeHelpTopicId: topicId }),
    closeHelpTopic: () => set({ activeHelpTopicId: null }),
    setActiveMaskIdForDraw: (maskId) => set({ activeMaskIdForDraw: maskId }),

    setTemplateWizardTemplateId: (templateId) => set({ templateWizardTemplateId: templateId }),
    setTtsModalOpen: (open) => set({ ttsModalOpen: open }),
    setSeparatorModalOpen: (open) => set({ separatorModalOpen: open }),
    setNodeEditorClipId: (clipId) => set({ nodeEditorClipId: clipId }),
    setCreditsModalClipId: (clipId) => set({ creditsModalClipId: clipId }),
    setEndSequenceModalClipId: (clipId) => set({ endSequenceModalClipId: clipId }),
    setSequencerModalOpen: (open) => set({ sequencerModalOpen: open }),

    getActiveTimeline: () => getTimelineForState(get().project, get().activeCompositionId),

    openNestedComposition: (compositionId) => {
      const comp = (get().project.compositions ?? []).find((c) => c.id === compositionId);
      if (!comp) return;
      set({
        activeCompositionId: comp.id,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        selectedClipIds: [],
      });
    },

    exitNestedComposition: () => {
      set({
        activeCompositionId: null,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        selectedClipIds: [],
      });
    },

    convertSelectionToComposition: () => {
      const { selectedClipIds, project, activeCompositionId } = get();
      const tl = getTimelineForState(project, activeCompositionId);
      const selectedItems = tl.items.filter((i) => selectedClipIds.includes(i.id));
      if (selectedItems.length === 0) {
        get().notify('info', 'Selecciona elementos', 'Elige uno o más elementos para convertirlos en composición editable.');
        return;
      }

      const { composition, minStartTicks, durationTicks } = buildNestedCompositionFromItems({
        name: selectedItems.length === 1 ? `Comp · ${selectedItems[0].name}` : `Composición (${selectedItems.length})`,
        items: selectedItems,
        width: project.settings.resolution.width,
        height: project.settings.resolution.height,
        sourceTimeline: tl,
      });

      let targetTrack = tl.tracks.find((t) => t.kind === 'composition' && !t.locked) ?? null;
      let nextTracks = [...tl.tracks];
      if (!targetTrack) {
        targetTrack = createTrack(nextTracks, 'composition', { customName: 'Composiciones' });
        nextTracks = [targetTrack, ...nextTracks].map((t, idx) => ({ ...t, order: idx }));
      }

      const compClip = createCompositionLayerClip({
        trackId: targetTrack.id,
        startTicks: minStartTicks,
        durationTicks,
        layerOrder: tl.items.length,
        frameRate: project.settings.frameRate,
        nestedTimelineId: composition.id,
        name: composition.name,
      });

      const idSet = new Set(selectedItems.map((i) => i.id));
      const nextTl: TimelineState = {
        ...tl,
        tracks: nextTracks,
        items: [...tl.items.filter((i) => !idSet.has(i.id)), compClip],
      };

      const withCompProject: BreatheCutProject = {
        ...replaceActiveTimeline(project, activeCompositionId, nextTl),
        compositions: [...(project.compositions ?? []), composition],
      };

      applyProjectMutation(set, get, 'Convertir selección en composición', withCompProject);
      set({ selection: { kind: 'clip', clipId: compClip.id }, selectedClipIds: [compClip.id] });
      get().notify('info', 'Composición creada', 'Haz doble clic en el bloque o pulsa "Editar internamente" para abrir sus capas.');
    },

    addChartLayer: (chartKind, targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId)
        : tl.tracks.find((t) => t.kind === 'chart' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track || track.kind === 'audio' || track.locked) {
        track = createTrack(tl.tracks, 'chart', { customName: 'Gráficas' });
        nextTracks = [track, ...tl.tracks].map((t, i) => ({ ...t, order: i }));
      }
      const clip = createChartLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        chartKind,
      });
      applyProjectMutation(
        set,
        get,
        'Añadir gráfica animada',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, clip] })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
      get().notify('info', 'Gráfica añadida', `Se insertó "${clip.name}" en la línea de tiempo.`);
    },

    addBackgroundLayer: (background, targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId)
        : tl.tracks.find((t) => t.kind === 'layer' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track || track.kind === 'audio' || track.locked) {
        track = createTrack(tl.tracks, 'layer', { customName: 'F · Fondo' });
        nextTracks = [...tl.tracks, track].map((t, i) => ({ ...t, order: i }));
      }
      const clip = createBackgroundLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        durationSec: 12,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        background,
      });
      applyProjectMutation(
        set,
        get,
        'Añadir capa de fondo',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, clip] })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addVisualizerLayer: (style = 'bars', targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId)
        : tl.tracks.find((t) => t.kind === 'layer' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track || track.kind === 'audio' || track.locked) {
        track = createTrack(tl.tracks, 'layer', { customName: 'Visualizador' });
        nextTracks = [track, ...tl.tracks].map((t, i) => ({ ...t, order: i }));
      }
      const firstAudio = curr.media.find((m) => m.type === 'audio' || m.type === 'video');
      const clip = createVisualizerLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        durationSec: 10,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        style,
        audioMediaId: firstAudio?.id ?? null,
      });
      applyProjectMutation(
        set,
        get,
        'Añadir visualizador de audio',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, clip] })
      );
      if (firstAudio) void get().analyzeAudioMedia(firstAudio.id);
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addAdjustmentLayer: (targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId)
        : tl.tracks.find((t) => t.kind === 'adjustment' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track || track.kind === 'audio' || track.locked) {
        track = createTrack(tl.tracks, 'adjustment', { customName: 'Ajuste FX' });
        nextTracks = [track, ...tl.tracks].map((t, i) => ({ ...t, order: i }));
      }
      const clip = createAdjustmentLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        durationSec: 8,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
      });
      applyProjectMutation(
        set,
        get,
        'Añadir capa de ajuste',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, clip] })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addParticleLayer: (preset = 'sparkles', targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId)
        : tl.tracks.find((t) => t.kind === 'particle' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track || track.kind === 'audio' || track.locked) {
        track = createTrack(tl.tracks, 'particle', { customName: 'Partículas' });
        nextTracks = [track, ...tl.tracks].map((t, i) => ({ ...t, order: i }));
      }
      const clip = createParticleLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        durationSec: 8,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        preset,
      });
      applyProjectMutation(
        set,
        get,
        'Añadir sistema de partículas',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, clip] })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addCameraLayer: (targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId)
        : tl.tracks.find((t) => t.kind === 'camera' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track || track.kind === 'audio' || track.locked) {
        track = createTrack(tl.tracks, 'camera', { customName: 'Cámara 2D' });
        nextTracks = [track, ...tl.tracks].map((t, i) => ({ ...t, order: i }));
      }
      const clip = createCameraLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        durationSec: 8,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
      });
      applyProjectMutation(
        set,
        get,
        'Añadir cámara virtual',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, clip] })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addMotionGraphicPrefab: (preset, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = tl.tracks.find((t) => (t.kind === 'layer' || t.kind === 'shape' || t.kind === 'text') && !t.locked);
      let nextTracks = [...tl.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'layer', { customName: 'Motion Graphics' });
        nextTracks = [track, ...nextTracks].map((t, i) => ({ ...t, order: i }));
      }
      const generated = preset.buildItems({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        frameRate: curr.settings.frameRate,
        canvasW: curr.settings.resolution.width,
        canvasH: curr.settings.resolution.height,
      });
      if (generated.length === 0) return;

      const nextItems = [...tl.items, ...generated];
      const nextTl: TimelineState = { ...tl, tracks: nextTracks, items: nextItems };
      applyProjectMutation(
        set,
        get,
        `Insertar ${preset.name}`,
        replaceActiveTimeline(curr, activeCompId, nextTl)
      );
      set({
        selection: { kind: 'clip', clipId: generated[generated.length - 1].id },
        selectedClipIds: generated.map((g) => g.id),
      });
      get().notify('info', 'Gráfico insertado', `"${preset.name}" listo y editable en la línea de tiempo.`);
    },

    addCreditsCompositionClip: (creditsConfig, durationSec) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = tl.tracks.find((t) => t.kind === 'composition' && !t.locked) ?? tl.tracks.find((t) => t.kind === 'layer' && !t.locked);
      let nextTracks = [...tl.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'composition', { customName: 'Créditos' });
        nextTracks = [track, ...nextTracks].map((t, i) => ({ ...t, order: i }));
      }
      const durationTicks = Math.max(secondsToTicks(4), secondsToTicks(durationSec));
      const clip = createCompositionLayerClip({
        trackId: track.id,
        startTicks: get().playheadTicks,
        durationTicks,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        nestedTimelineId: createId('credits'),
        name: `Créditos (${creditsConfig.blocks.length} bloques)`,
      });
      const creditsClip: TimelineItem = {
        ...clip,
        creditsConfig,
      };
      applyProjectMutation(
        set,
        get,
        'Insertar secuencia de créditos',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, creditsClip] })
      );
      set({ selection: { kind: 'clip', clipId: creditsClip.id }, selectedClipIds: [creditsClip.id] });
      get().notify('info', 'Créditos añadidos', 'Puedes reabrir Credits Designer en cualquier momento desde el Inspector.');
    },

    addEndSequenceCompositionClip: (composition, templateId, durationTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = tl.tracks.find((t) => t.kind === 'composition' && !t.locked) ?? tl.tracks.find((t) => t.kind === 'layer' && !t.locked);
      let nextTracks = [...tl.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'composition', { customName: 'Cierre' });
        nextTracks = [track, ...nextTracks].map((t, i) => ({ ...t, order: i }));
      }
      const clip = createCompositionLayerClip({
        trackId: track.id,
        startTicks: get().playheadTicks,
        durationTicks,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        nestedTimelineId: composition.id,
        name: composition.name,
      });
      const outroClip: TimelineItem = {
        ...clip,
        endSequenceTemplate: templateId,
      };
      const nextProject: BreatheCutProject = {
        ...replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks, items: [...tl.items, outroClip] }),
        compositions: [...(curr.compositions ?? []), composition],
      };
      applyProjectMutation(set, get, 'Insertar secuencia de cierre', nextProject);
      set({ selection: { kind: 'clip', clipId: outroClip.id }, selectedClipIds: [outroClip.id] });
      get().notify('info', 'Cierre insertado', `"${composition.name}" es una composición anidada totalmente editable.`);
    },

    addMaskToClip: (clipId, kind) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const newMask: ClipMask = {
        id: createId('msk'),
        name: kind === 'circle' ? 'Máscara circular' : kind === 'polygon' ? 'Máscara poligonal' : kind === 'lasso' ? 'Máscara lazo' : 'Máscara rectangular',
        enabled: true,
        kind,
        x: 0,
        y: 0,
        width: 0.72,
        height: 0.72,
        rotationDeg: 0,
        cornerRadiusPx: kind === 'rect' ? 24 : 0,
        featherPx: 0,
        expansionPx: 0,
        sides: kind === 'polygon' ? 6 : undefined,
        invert: false,
      };
      const nextItems = tl.items.map((item) =>
        item.id === clipId ? { ...item, masks: [...(item.masks ?? []), newMask] } : item
      );
      applyProjectMutation(set, get, 'Añadir máscara', replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems }));
      return newMask.id;
    },

    updateMaskInClip: (clipId, maskId, patch) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              masks: (item.masks ?? []).map((m) => (m.id === maskId ? { ...m, ...patch } : m)),
            }
          : item
      );
      applyProjectMutation(set, get, 'Editar máscara', replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems }));
    },

    removeMaskFromClip: (clipId, maskId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, masks: (item.masks ?? []).filter((m) => m.id !== maskId) }
          : item
      );
      applyProjectMutation(set, get, 'Eliminar máscara', replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems }));
    },

    applyMotionPresetToClip: (clipId, slot, preset) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) => {
        if (item.id !== clipId) return item;
        const prev = item.motionAnimations ?? {};
        const prevSlot = prev[slot];
        return {
          ...item,
          motionAnimations: {
            ...prev,
            [slot]: {
              enabled: preset !== 'none',
              preset,
              durationSec: prevSlot?.durationSec ?? (slot === 'loop' ? 2 : 0.7),
              delaySec: prevSlot?.delaySec ?? 0,
              intensity: prevSlot?.intensity ?? 1,
              direction: prevSlot?.direction ?? 'left',
              curve: prevSlot?.curve ?? 'smooth',
            },
          },
        };
      });
      applyProjectMutation(
        set,
        get,
        'Aplicar animación predefinida',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    createAssetFolder: (name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const curr = get().project;
      const folder = { id: createId('fld'), name: trimmed, createdAt: new Date().toISOString() };
      applyProjectMutation(set, get, 'Crear carpeta de recursos', {
        ...curr,
        assetFolders: [...(curr.assetFolders ?? []), folder],
      });
    },

    moveMediaToFolder: (mediaId, folderId) => {
      const curr = get().project;
      const nextMedia = curr.media.map((m) => (m.id === mediaId ? { ...m, folderId } : m));
      applyProjectMutation(set, get, 'Mover recurso de carpeta', {
        ...curr,
        media: nextMedia,
      });
    },

    installAssetPack: (packId) => {
      const curr = get().installedAssetPacks;
      if (curr.includes(packId)) return;
      const next = [...curr, packId];
      saveInstalledAssetPacks(next);
      set({ installedAssetPacks: next });
      get().notify('info', 'Paquete añadido', 'Los recursos gratuitos ya están listos en tu Biblioteca.');
    },

    uninstallAssetPack: (packId) => {
      if (packId === 'core-creators') return;
      const next = get().installedAssetPacks.filter((id) => id !== packId);
      saveInstalledAssetPacks(next);
      set({ installedAssetPacks: next });
    },

    importBuiltInAsset: async (asset, addToTimeline = true) => {
      const file = svgAssetToFile(asset);
      const existing = get().project.media.find((m) => m.displayName === file.name);
      if (existing) {
        if (addToTimeline) get().addMediaToTimeline(existing.id, undefined, get().playheadTicks);
        return;
      }
      await get().importMediaFromFiles([file]);
      const added = get().project.media.find((m) => m.displayName === file.name);
      if (added && addToTimeline) {
        get().addMediaToTimeline(added.id, undefined, get().playheadTicks);
        get().notify('info', 'Recurso insertado', `"${asset.name}" se colocó en la línea de tiempo.`);
      }
    },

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
        activeCompositionId: null,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        selectedClipIds: [],
        previewUrls: {},
        waveforms: {},
        audioAnalyses: new Map<string, AudioAnalysisData>(),
        newProjectModalOpen: false,
        currentView: 'editor',
        ...getHistoryMeta(),
      });
    },

    createProjectFromTemplate: async (template, options) => {
      const fresh = buildProjectFromTemplate(template, options);
      historyStack.clear();
      gestureSnapshot = null;
      void clearRecoveryDraft();

      const nextUrls: Record<string, string> = {};
      if (options.audioMedia) {
        const picked = registerSessionFile(options.audioMedia.file);
        if (picked.previewUrl) nextUrls[options.audioMedia.mediaRef.id] = picked.previewUrl;
      }
      if (options.photoMedia) {
        for (const p of options.photoMedia) {
          const picked = registerSessionFile(p.file);
          if (picked.previewUrl) nextUrls[p.mediaRef.id] = picked.previewUrl;
        }
      }

      const savedProjects = upsertSavedProject(fresh, null);
      set({
        project: fresh,
        savedProjects,
        projectFilePath: null,
        isDirty: true,
        lastSavedAt: fresh.metadata.updatedAt,
        activeCompositionId: null,
        playheadTicks: 0,
        isPlaying: false,
        selection: { kind: 'project' },
        selectedClipIds: [],
        previewUrls: nextUrls,
        waveforms: {},
        audioAnalyses: new Map<string, AudioAnalysisData>(),
        templateWizardTemplateId: null,
        currentView: 'editor',
        ...getHistoryMeta(),
      });

      if (options.audioMedia) {
        const mid = options.audioMedia.mediaRef.id;
        triggerWaveformExtraction(mid, 'audio', nextUrls[mid] ?? null);
        await get().analyzeAudioMedia(mid);
      }
      get().notify('info', 'Plantilla aplicada', `"${fresh.metadata.name}" está lista para personalizar capa por capa.`);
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
          activeCompositionId: null,
          audioAnalyses: new Map<string, AudioAnalysisData>(),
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
        activeCompositionId: null,
        audioAnalyses: new Map<string, AudioAnalysisData>(),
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
      // Recovery prompt disabled per workspace ergonomics specification
      set({ recoveryDraft: null });
    },

    restoreRecovery: async () => {
      set({ recoveryDraft: null });
    },

    discardRecovery: async () => {
      await clearRecoveryDraft();
      set({ recoveryDraft: null });
    },

    analyzeAudioMedia: async (mediaId) => {
      const existing = get().audioAnalyses.get(mediaId);
      if (existing) return existing;
      const url = get().previewUrls[mediaId];
      if (!url) return undefined;
      try {
        const data = await analyzeAudioFromUrl(mediaId, url, 60);
        const nextMap = new Map(get().audioAnalyses);
        nextMap.set(mediaId, data);
        set({ audioAnalyses: nextMap });
        return data;
      } catch {
        return undefined;
      }
    },

    importTtsResult: async (result, addToTimeline, addCaptions) => {
      await get().importMediaFromFiles([result.file]);
      const added = get().project.media.find((m) => m.displayName === result.file.name);
      const start = get().playheadTicks;
      if (added && addToTimeline) {
        get().addMediaToTimeline(added.id, undefined, start);
        void get().analyzeAudioMedia(added.id);
      }
      if (addCaptions && result.segments.length > 0) {
        const curr = get().project;
        const activeCompId = get().activeCompositionId;
        const tl = getTimelineForState(curr, activeCompId);
        let capTrack = tl.tracks.find((t) => t.kind === 'caption' && !t.locked);
        let nextTracks = [...tl.tracks];
        if (!capTrack) {
          capTrack = createTrack(nextTracks, 'caption', { customName: 'Subtítulos Voz' });
          nextTracks = [capTrack, ...nextTracks].map((t, i) => ({ ...t, order: i }));
        }
        const shiftedSegments = result.segments.map((seg) => ({
          ...seg,
          startTicks: seg.startTicks + start,
          endTicks: seg.endTicks + start,
          words: seg.words.map((w) => ({
            ...w,
            startTicks: w.startTicks + start,
            endTicks: w.endTicks + start,
          })),
        }));
        const capClip = createCaptionLayerClip({
          trackId: capTrack.id,
          startTicks: start,
          durationTicks: secondsToTicks(Math.max(1, result.durationSec)),
          layerOrder: tl.items.length,
          frameRate: curr.settings.frameRate,
          sourceScope: 'project',
          segments: shiftedSegments,
          name: 'Subtítulos TTS',
        });
        applyProjectMutation(
          set,
          get,
          'Añadir subtítulos TTS',
          replaceActiveTimeline(curr, activeCompId, {
            ...tl,
            tracks: nextTracks,
            items: [...tl.items, capClip],
          })
        );
      }
      get().notify('info', 'Locución importada', 'Audio WAV y subtítulos sincronizados listos en la línea de tiempo.');
    },

    importSeparatedStems: async (stems) => {
      if (stems.length === 0) return;
      await get().importMediaFromFiles(stems.map((s) => s.file));
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      let tl = getTimelineForState(curr, activeCompId);
      const start = get().playheadTicks;

      const addedItems: TimelineItem[] = [];
      let nextTracks = [...tl.tracks];

      stems.forEach((stem, idx) => {
        const mediaRef = curr.media.find((m) => m.displayName === stem.file.name);
        if (!mediaRef) return;
        const tr = createTrack(nextTracks, 'audio', {
          customName: stem.label,
          category: stem.kind === 'vocals' ? 'Voz / Diálogo' : 'Música',
        });
        nextTracks = [...nextTracks, tr].map((t, o) => ({ ...t, order: o }));
        const clip = createClipFromMedia({
          media: mediaRef,
          trackId: tr.id,
          startTicks: start,
          layerOrder: idx,
          frameRate: curr.settings.frameRate,
        });
        addedItems.push({ ...clip, name: stem.label });
        void get().analyzeAudioMedia(mediaRef.id);
      });

      if (addedItems.length > 0) {
        tl = { ...tl, tracks: nextTracks, items: [...tl.items, ...addedItems] };
        applyProjectMutation(
          set,
          get,
          `Importar ${addedItems.length} pistas separadas`,
          replaceActiveTimeline(curr, activeCompId, tl)
        );
        get().notify('info', 'Pistas separadas importadas', `${addedItems.length} pistas colocadas en la línea de tiempo.`);
      }
    },

    generateBeatMarkersFromAudio: async (mediaId, sensitivity = 0.65) => {
      const analysis = await get().analyzeAudioMedia(mediaId);
      if (!analysis) {
        get().notify('warning', 'Audio no disponible', 'Importa o revincula el audio para analizar sus beats.');
        return;
      }
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const refClip = tl.items.find((i) => i.sourceMediaId === mediaId);
      const offsetTicks = refClip ? refClip.startTicks : 0;
      const maxDurationTicks = refClip ? refClip.durationTicks : undefined;
      const beatMarkers = detectBeatMarkers(analysis, curr.settings.frameRate, sensitivity, offsetTicks, maxDurationTicks);
      const manualMarkers = (tl.markers ?? []).filter((m) => m.kind === 'manual' || m.kind === 'section');

      applyProjectMutation(
        set,
        get,
        'Detectar beats de audio',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          markers: [...manualMarkers, ...beatMarkers].sort((a, b) => a.timeTicks - b.timeTicks),
        })
      );
      get().notify('info', `${analysis.bpm} BPM detectados`, `Se añadieron ${beatMarkers.length} marcadores rítmicos en la regla.`);
    },

    addMarker: (timeTicks, label) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const marker: TimelineMarker = {
        id: createId('mk'),
        timeTicks: snapTicksToFrame(Math.max(0, timeTicks), curr.settings.frameRate),
        label: label?.trim() || `Marca ${((tl.markers ?? []).length) + 1}`,
        color: '#A855F7',
        kind: 'manual',
      };
      applyProjectMutation(
        set,
        get,
        'Añadir marcador',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          markers: [...(tl.markers ?? []), marker].sort((a, b) => a.timeTicks - b.timeTicks),
        })
      );
    },

    removeMarker: (markerId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      applyProjectMutation(
        set,
        get,
        'Eliminar marcador',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          markers: (tl.markers ?? []).filter((m) => m.id !== markerId),
        })
      );
    },

    jumpToBeatMarker: (direction) => {
      const tl = getTimelineForState(get().project, get().activeCompositionId);
      const markers = [...(tl.markers ?? [])].sort((a, b) => a.timeTicks - b.timeTicks);
      if (markers.length === 0) return;
      const cur = get().playheadTicks;
      if (direction === 'next') {
        const next = markers.find((m) => m.timeTicks > cur + 50);
        if (next) set({ playheadTicks: next.timeTicks, isPlaying: false });
      } else {
        const prev = [...markers].reverse().find((m) => m.timeTicks < cur - 50);
        if (prev) set({ playheadTicks: prev.timeTicks, isPlaying: false });
      }
    },

    addAudioReactiveBinding: (clipId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const newBinding: AudioReactiveBinding = {
        id: createId('arb'),
        enabled: true,
        audioMediaId: 'any',
        parameter: 'bass',
        target: 'scale',
        intensity: 0.28,
        sensitivity: 1.2,
        smoothing: 0.25,
        minValue: 0,
        maxValue: 0.35,
        curve: 'ease-out',
      };
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              audioReactive: {
                enabled: true,
                bindings: [...(item.audioReactive?.bindings ?? []), newBinding],
              },
            }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Añadir enlace audio-reactivo',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    updateAudioReactiveBinding: (clipId, bindingId, patch) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) => {
        if (item.id !== clipId || !item.audioReactive) return item;
        return {
          ...item,
          audioReactive: {
            ...item.audioReactive,
            bindings: item.audioReactive.bindings.map((b) =>
              b.id === bindingId ? { ...b, ...patch } : b
            ),
          },
        };
      });
      const next = replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems });
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    removeAudioReactiveBinding: (clipId, bindingId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) => {
        if (item.id !== clipId || !item.audioReactive) return item;
        return {
          ...item,
          audioReactive: {
            ...item.audioReactive,
            bindings: item.audioReactive.bindings.filter((b) => b.id !== bindingId),
          },
        };
      });
      applyProjectMutation(
        set,
        get,
        'Quitar enlace audio-reactivo',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    setGlobalEffectsBypass: (bypass) => set({ globalEffectsBypass: bypass }),

    updateGlobalEffects: (nextEffects) => {
      const curr = get().project;
      applyProjectMutation(set, get, 'Actualizar efectos globales', {
        ...curr,
        settings: {
          ...curr.settings,
          globalEffects: [...nextEffects],
          globalEffectsEnabled: true,
        },
      });
    },

    adaptProjectAspectRatio: (targetAspect, width, height) => {
      const curr = get().project;
      const oldW = curr.settings.resolution.width;
      const oldH = curr.settings.resolution.height;
      const adaptedMain = adaptTimelineToAspectRatio(curr.timeline, oldW, oldH, width, height);
      const adaptedComps = (curr.compositions ?? []).map((c) => ({
        ...c,
        width,
        height,
        timeline: adaptTimelineToAspectRatio(c.timeline, oldW, oldH, width, height),
      }));
      applyProjectMutation(set, get, `Adaptar formato a ${targetAspect}`, {
        ...curr,
        settings: {
          ...curr.settings,
          aspectRatioLabel: targetAspect,
          resolution: { width, height },
        },
        timeline: adaptedMain,
        compositions: adaptedComps,
      });
      get().notify('info', `Formato adaptado a ${targetAspect}`, `Se ajustaron proporcionalmente elementos, textos y formas a ${width}×${height}.`);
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

      const compItems = (curr.compositions ?? []).flatMap((c) => c.timeline.items);
      const usedCount =
        curr.timeline.items.filter((i) => i.sourceMediaId === mediaId).length +
        compItems.filter((i) => i.sourceMediaId === mediaId).length;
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const newTrack = createTrack(tl.tracks, kind, { parentTrackId });
      let nextTracks: TimelineTrack[];
      if (parentTrackId) {
        const parentIdx = tl.tracks.findIndex((t) => t.id === parentTrackId);
        nextTracks = [...tl.tracks];
        nextTracks.splice(Math.max(0, parentIdx + 1), 0, newTrack);
      } else {
        nextTracks = kind === 'audio' ? [...tl.tracks, newTrack] : [newTrack, ...tl.tracks];
      }
      const normalized = nextTracks.map((t, index) => ({ ...t, order: index }));

      applyProjectMutation(
        set,
        get,
        `Añadir pista de ${kind}`,
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: normalized })
      );
    },

    removeTrack: (trackId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const track = tl.tracks.find((t) => t.id === trackId);
      if (!track) return;
      if (tl.tracks.length <= 1) {
        get().notify('warning', 'Pista requerida', 'Debe quedar al menos una pista en la línea de tiempo.');
        return;
      }
      const removedIds = new Set(
        tl.tracks
          .filter((t) => t.id === trackId || t.parentTrackId === trackId)
          .map((t) => t.id)
      );
      const remainingTracks = tl.tracks
        .filter((t) => !removedIds.has(t.id))
        .map((t, idx) => ({ ...t, order: idx }));
      const remainingItems = tl.items.filter((i) => !removedIds.has(i.trackId));

      applyProjectMutation(
        set,
        get,
        `Eliminar pista ${track.name}`,
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: remainingTracks, items: remainingItems })
      );
    },

    moveTrackOrder: (trackId, direction) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextTracks = reorderTrack(tl.tracks, trackId, direction);
      applyProjectMutation(
        set,
        get,
        'Reordenar pista',
        replaceActiveTimeline(curr, activeCompId, { ...tl, tracks: nextTracks })
      );
    },

    updateTrack: (trackId, patch) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const next = replaceActiveTimeline(curr, activeCompId, {
        ...tl,
        tracks: tl.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
      });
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const media = curr.media.find((m) => m.id === mediaId);
      if (!media) {
        get().notify('error', 'Recurso no encontrado', 'No se puede añadir un recurso inexistente.');
        return;
      }

      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId) ?? null
        : findCompatibleTrack(tl.tracks, media.type);

      let nextTracks = [...tl.tracks];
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
      const layerOrder = tl.items.filter((i) => i.trackId === track.id).length;
      const newClip = createClipFromMedia({
        media,
        trackId: track.id,
        startTicks: clipStart,
        layerOrder,
        frameRate: curr.settings.frameRate,
        defaultImageDurationSec: prefs.defaultImageDurationSec,
      });

      const next = replaceActiveTimeline(curr, activeCompId, {
        ...tl,
        tracks: nextTracks,
        items: [...tl.items, newClip],
      });

      applyProjectMutation(set, get, `Añadir ${media.displayName} a ${track.name}`, next);
      if (media.type === 'audio' || media.type === 'video') {
        void get().analyzeAudioMedia(media.id);
      }
      set({ selection: { kind: 'clip', clipId: newClip.id }, selectedClipIds: [newClip.id] });
    },

    addTextLayer: (textContent, targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId) ?? null
        : tl.tracks.find((t) => t.kind === 'text' && !t.locked) ??
          tl.tracks.find((t) => t.kind === 'layer' && !t.locked) ??
          null;

      let nextTracks = [...tl.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'text');
        nextTracks = [track, ...nextTracks].map((t, idx) => ({ ...t, order: idx }));
      }

      const prefs = usePreferencesStore.getState().preferences;
      const clip = createTextLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        layerOrder: tl.items.filter((i) => i.trackId === track.id).length,
        frameRate: curr.settings.frameRate,
        textContent,
        durationSec: prefs.defaultTextDurationSec,
      });

      applyProjectMutation(
        set,
        get,
        'Añadir capa de texto',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          tracks: nextTracks,
          items: [...tl.items, clip],
        })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    addShapeLayer: (shapeKind, targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = targetTrackId
        ? tl.tracks.find((t) => t.id === targetTrackId) ?? null
        : tl.tracks.find((t) => t.kind === 'shape' && !t.locked) ??
          tl.tracks.find((t) => t.kind === 'layer' && !t.locked) ??
          null;

      let nextTracks = [...tl.tracks];
      if (!track) {
        track = createTrack(nextTracks, 'shape');
        nextTracks = [track, ...nextTracks].map((t, idx) => ({ ...t, order: idx }));
      }

      const prefs = usePreferencesStore.getState().preferences;
      const clip = createShapeLayerClip({
        trackId: track.id,
        startTicks: startTicks ?? get().playheadTicks,
        layerOrder: tl.items.filter((i) => i.trackId === track.id).length,
        frameRate: curr.settings.frameRate,
        shapeKind,
        durationSec: prefs.defaultTextDurationSec,
      });

      applyProjectMutation(
        set,
        get,
        'Añadir forma gráfica',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          tracks: nextTracks,
          items: [...tl.items, clip],
        })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    removeClip: (clipId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const clip = tl.items.find((i) => i.id === clipId);
      if (!clip) return;
      if (clip.locked) {
        get().notify('warning', 'Clip bloqueado', 'Desbloquea este clip antes de eliminarlo.');
        return;
      }
      const next = replaceActiveTimeline(curr, activeCompId, {
        ...tl,
        items: tl.items.filter((i) => i.id !== clipId),
        sections: (tl.sections ?? [])
          .map((s) => ({ ...s, clipIds: s.clipIds.filter((id) => id !== clipId) }))
          .filter((s) => s.clipIds.length > 0),
      });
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const idSet = new Set(ids);
      const locked = tl.items.filter((i) => idSet.has(i.id) && i.locked);
      if (locked.length === ids.length) {
        get().notify('warning', 'Clips bloqueados', 'Los clips seleccionados están bloqueados.');
        return;
      }
      const removable = new Set(
        tl.items.filter((i) => idSet.has(i.id) && !i.locked).map((i) => i.id)
      );
      const next = replaceActiveTimeline(curr, activeCompId, {
        ...tl,
        items: tl.items.filter((i) => !removable.has(i.id)),
        sections: (tl.sections ?? [])
          .map((s) => ({ ...s, clipIds: s.clipIds.filter((id) => !removable.has(id)) }))
          .filter((s) => s.clipIds.length > 0),
      });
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const sel = get().selection;
      const targetId =
        clipId ?? (sel.kind === 'clip' || sel.kind === 'effect' ? sel.clipId : null);
      if (!targetId) return;
      const nextTimeline = splitTimelineItemAtTick(
        tl,
        targetId,
        get().playheadTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === tl) {
        get().notify('info', 'No se puede dividir aquí', 'Coloca el cabezal dentro del clip seleccionado.');
        return;
      }
      applyProjectMutation(set, get, 'Dividir clip', replaceActiveTimeline(curr, activeCompId, nextTimeline));
    },

    copySelectedClips: () => {
      const ids = new Set(get().selectedClipIds);
      const tl = getTimelineForState(get().project, get().activeCompositionId);
      const items = tl.items.filter((i) => ids.has(i.id));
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
      const tl = getTimelineForState(get().project, get().activeCompositionId);
      const items = tl.items.filter((i) => ids.has(i.id) && !i.locked);
      if (items.length === 0) return;
      set({ clipboardClips: items });
      get().removeSelectedClips();
    },

    pasteClipsAtPlayhead: () => {
      const { clipboardClips, playheadTicks, project, activeCompositionId } = get();
      if (clipboardClips.length === 0) return;
      const tl = getTimelineForState(project, activeCompositionId);
      const minStart = Math.min(...clipboardClips.map((c) => c.startTicks));
      const pasted = clipboardClips.map((clip) =>
        cloneTimelineItem(
          clip,
          snapTicksToFrame(playheadTicks + (clip.startTicks - minStart), project.settings.frameRate),
          null
        )
      );
      applyProjectMutation(
        set,
        get,
        `Pegar ${pasted.length} clip(s)`,
        replaceActiveTimeline(project, activeCompositionId, {
          ...tl,
          items: [...tl.items, ...pasted],
        })
      );
      set({
        selectedClipIds: pasted.map((p) => p.id),
        selection: { kind: 'clip', clipId: pasted[0].id },
      });
    },

    duplicateSelectedClips: () => {
      const { selectedClipIds, project, activeCompositionId } = get();
      if (selectedClipIds.length === 0) return;
      const tl = getTimelineForState(project, activeCompositionId);
      const { timeline, newClipIds } = duplicateTimelineItems(
        tl,
        selectedClipIds,
        project.settings.frameRate
      );
      if (newClipIds.length === 0) return;
      applyProjectMutation(
        set,
        get,
        `Duplicar ${newClipIds.length} clip(s)`,
        replaceActiveTimeline(project, activeCompositionId, timeline)
      );
      set({
        selectedClipIds: newClipIds,
        selection: { kind: 'clip', clipId: newClipIds[0] },
      });
    },

    updateClip: (clipId, patch, recordUndoLabel) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const next = replaceActiveTimeline(curr, activeCompId, {
        ...tl,
        items: tl.items.map((item) =>
          item.id === clipId ? ({ ...item, ...patch } as TimelineItem) : item
        ),
      });
      if (recordUndoLabel) {
        applyProjectMutation(set, get, recordUndoLabel, next);
      } else {
        set({ project: next, isDirty: true });
        scheduleAutosave(next, get().projectFilePath);
      }
    },

    createSectionFromSelection: (name, color) => {
      const { selectedClipIds, project, activeCompositionId } = get();
      if (selectedClipIds.length === 0) {
        get().notify('info', 'Selecciona clips', 'Selecciona uno o más clips para agruparlos en una sección.');
        return;
      }
      const tl = getTimelineForState(project, activeCompositionId);
      const { timeline, section } = createSectionFromClips(tl, selectedClipIds, name, color);
      if (!section) return;
      applyProjectMutation(
        set,
        get,
        `Crear sección "${section.name}"`,
        replaceActiveTimeline(project, activeCompositionId, timeline)
      );
      get().notify('info', 'Sección creada', `"${section.name}" agrupa ${section.clipIds.length} clip(s).`);
    },

    duplicateSectionById: (sectionId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const { timeline, newSection, newClipIds } = duplicateSection(
        tl,
        sectionId,
        curr.settings.frameRate
      );
      if (!newSection) return;
      applyProjectMutation(
        set,
        get,
        `Duplicar sección "${newSection.name}"`,
        replaceActiveTimeline(curr, activeCompId, timeline)
      );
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      applyProjectMutation(
        set,
        get,
        'Desagrupar sección',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          sections: (tl.sections ?? []).filter((s) => s.id !== sectionId),
          items: tl.items.map((item) =>
            item.sectionId === sectionId ? { ...item, sectionId: null } : item
          ),
        })
      );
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const clip = tl.items.find((i) => i.id === clipId);
      if (!clip) return;
      if (clip.locked) {
        get().notify('warning', 'Clip bloqueado', 'Desbloquea el clip para aplicar efectos.');
        return;
      }

      const instanceId = createId('fx');
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? applyEffectInstance(item, {
              id: instanceId,
              effectId,
              enabled: true,
              parameters: createDefaultParams(def),
            })
          : item
      );

      applyProjectMutation(
        set,
        get,
        `Aplicar ${def.name}`,
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
      set({ selection: { kind: 'effect', clipId, effectId: instanceId }, selectedClipIds: [clipId] });
    },

    updateEffectParameter: (clipId, effectInstanceId, key, value) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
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
      const next = replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems });
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    toggleEffectEnabled: (clipId, effectInstanceId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              effects: item.effects.map((fx) =>
                fx.id === effectInstanceId ? { ...fx, enabled: !fx.enabled } : fx
              ),
            }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Alternar efecto',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    removeEffectFromClip: (clipId, effectInstanceId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, effects: item.effects.filter((fx) => fx.id !== effectInstanceId) }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Eliminar efecto',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
      set({ selection: { kind: 'clip', clipId }, selectedClipIds: [clipId] });
    },

    applyTransitionToClip: (clipId, transitionId, placement, durationSec) => {
      const def = getCatalogItem(transitionId);
      if (!def || !def.implemented) return;

      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const clip = tl.items.find((i) => i.id === clipId);
      if (!clip || clip.type === 'audio') return;

      const defaultDur = usePreferencesStore.getState().preferences.defaultTransitionDurationSec;
      const durTicks = Math.min(
        Math.round(clip.durationTicks * 0.5),
        secondsToTicks(durationSec ?? defaultDur)
      );

      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? applyTransitionInstance(item, {
              id: createId('tr'),
              transitionId,
              placement,
              durationTicks: Math.max(1, durTicks),
            })
          : item
      );

      applyProjectMutation(
        set,
        get,
        `Aplicar transición ${def.name}`,
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
      set({ selection: { kind: 'clip', clipId }, selectedClipIds: [clipId] });
    },

    updateTransitionDuration: (clipId, transitionInstanceId, durationSec) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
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
      const next = replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems });
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    removeTransitionFromClip: (clipId, transitionInstanceId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, transitions: item.transitions.filter((tr) => tr.id !== transitionInstanceId) }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Eliminar transición',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    exportModalOpen: false,
    previewEditMode: 'transform',
    copiedKeyframe: null,
    frameCapturer: null,

    setExportModalOpen: (open) => set({ exportModalOpen: open }),
    setPreviewEditMode: (mode) => set({ previewEditMode: mode }),
    registerFrameCapturer: (fn) => set({ frameCapturer: fn }),

    setProjectCustomThumbnail: (dataUrl) => {
      const curr = get().project;
      applyProjectMutation(set, get, dataUrl ? 'Establecer miniatura' : 'Restablecer miniatura', {
        ...curr,
        metadata: { ...curr.metadata, customThumbnailDataUrl: dataUrl },
      });
    },

    captureCurrentFrameAsThumbnail: (clipId) => {
      const capturer = get().frameCapturer;
      const dataUrl = capturer?.() ?? null;
      if (!dataUrl) {
        get().notify('warning', 'Sin fotograma disponible', 'Asegúrate de tener una imagen o vídeo visible en el cabezal.');
        return;
      }
      if (clipId) {
        get().updateClip(clipId, { customThumbnailDataUrl: dataUrl }, 'Capturar miniatura del clip');
      }
      get().setProjectCustomThumbnail(dataUrl);
      get().notify('info', 'Miniatura capturada', 'Se guardó el fotograma actual como miniatura del proyecto.');
    },

    importRecordedAudio: async (file) => {
      await get().importMediaFromFiles([file]);
      const newest = get().project.media.find((m) => m.displayName === file.name);
      if (newest) {
        get().addMediaToTimeline(newest.id, undefined, get().playheadTicks);
        get().notify('info', 'Grabación añadida', `"${file.name}" se insertó en la línea de tiempo.`);
      }
    },

    replaceClipSourceFromDialog: async (clipId, preserveBounds) => {
      const bridge = getPlatformBridge();
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const clip = tl.items.find((i) => i.id === clipId);
      if (!clip || (clip.type !== 'video' && clip.type !== 'image' && clip.type !== 'audio')) return;

      const res = await bridge.media.pickFiles();
      if (res.canceled || res.files.length === 0) return;
      const picked = res.files;
      const prevIds = new Set(curr.media.map((m) => m.id));
      await ingestPickedFiles(picked);
      const after = get().project;
      const activeAfterCompId = get().activeCompositionId;
      const tlAfter = getTimelineForState(after, activeAfterCompId);
      const replacement = after.media.find((m) => !prevIds.has(m.id)) ?? after.media[after.media.length - 1];
      if (!replacement) return;

      const prevMedia = clip.sourceMediaId ? after.media.find((m) => m.id === clip.sourceMediaId) : null;
      let nextTransform = { ...clip.transform };
      if (preserveBounds && prevMedia?.width && prevMedia?.height && replacement.width && replacement.height) {
        const sx = prevMedia.width / replacement.width;
        const sy = prevMedia.height / replacement.height;
        const matchScale = Math.min(sx, sy);
        nextTransform = {
          ...nextTransform,
          scaleX: Number((clip.transform.scaleX * matchScale).toFixed(3)),
          scaleY: Number((clip.transform.scaleY * matchScale).toFixed(3)),
        };
      }

      const nextItems = tlAfter.items.map((item) =>
        item.id === clipId
          ? ({
              ...item,
              sourceMediaId: replacement.id,
              name: replacement.displayName,
              transform: nextTransform,
            } as TimelineItem)
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Reemplazar archivo fuente',
        replaceActiveTimeline(after, activeAfterCompId, { ...tlAfter, items: nextItems })
      );
      get().notify('info', 'Archivo reemplazado', `Se conservó la edición sobre "${replacement.displayName}".`);
    },

    addCaptionLayer: (scope, sourceClipId = null) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      let track = tl.tracks.find((t) => t.kind === 'caption' && !t.locked);
      let nextTracks = tl.tracks;
      if (!track) {
        track = createTrack(tl.tracks, 'caption', { customName: 'Subtítulos' });
        nextTracks = [track, ...tl.tracks].map((t, i) => ({ ...t, order: i }));
      }
      const refClip = sourceClipId ? tl.items.find((i) => i.id === sourceClipId) : null;
      const startTicks = refClip ? refClip.startTicks : scope === 'project' ? 0 : get().playheadTicks;
      const durationTicks = refClip
        ? refClip.durationTicks
        : Math.max(secondsToTicks(5), computeTimelineDurationTicks(tl));
      const clip = createCaptionLayerClip({
        trackId: track.id,
        startTicks,
        durationTicks,
        layerOrder: tl.items.length,
        frameRate: curr.settings.frameRate,
        sourceScope: scope,
        sourceClipId,
      });
      applyProjectMutation(
        set,
        get,
        'Crear pista de subtítulos',
        replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          tracks: nextTracks,
          items: [...tl.items, clip],
        })
      );
      set({ selection: { kind: 'clip', clipId: clip.id }, selectedClipIds: [clip.id] });
    },

    resetClipAllProperties: (clipId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? ({
              ...item,
              opacity: 1,
              blendMode: 'source-over',
              transform: {
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                rotationDeg: 0,
                anchorX: 0.5,
                anchorY: 0.5,
                flipH: false,
                flipV: false,
                fitMode: 'contain',
                uniformScale: true,
                crop: undefined,
                cornerPinEnabled: false,
                cornerPin: undefined,
              },
              audio: {
                gainDb: 0,
                pan: 0,
                muted: false,
                volume: 1,
                balance: 0,
                invertChannels: false,
                fadeInSec: 0,
                fadeOutSec: 0,
                normalize: false,
                pitchSemitones: 0,
                preservePitch: true,
                eqBands: [0, 0, 0, 0, 0],
                eqEnabled: false,
                eqPreset: 'flat',
                reverbMix: 0,
                delayMs: 0,
                echoMix: 0,
                compressionThresholdDb: -18,
                compressionRatio: 1,
                limiterDb: 0,
                distortionAmount: 0,
                lowCutHz: 20,
                highCutHz: 20000,
                noiseReduction: 0,
                voiceChangerPreset: 'none',
              },
              effects: [],
              transitions: [],
              animations: [],
              motionAnimations: undefined,
              panZoom: undefined,
              plugins: [],
            } as TimelineItem)
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Restablecer todas las propiedades',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    upsertClipKeyframe: (clipId, property, value, interpolation = 'ease-in-out', bezier) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const playhead = get().playheadTicks;
      const nextItems = tl.items.map((item) => {
        if (item.id !== clipId) return item;
        const localTick = Math.max(0, Math.min(item.durationTicks, playhead - item.startTicks));
        return {
          ...item,
          animations: upsertKeyframe(item.animations, property, localTick, value, interpolation, bezier),
        };
      });
      applyProjectMutation(
        set,
        get,
        'Añadir/actualizar keyframe',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    updateClipKeyframe: (clipId, property, keyframeId, patch) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, animations: updateKeyframeById(item.animations, property, keyframeId, patch) }
          : item
      );
      const next = replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems });
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    removeClipKeyframe: (clipId, property, keyframeId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, animations: removeKeyframeById(item.animations, property, keyframeId) }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Eliminar keyframe',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    duplicateClipKeyframe: (clipId, property, keyframeId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, animations: duplicateKeyframeById(item.animations, property, keyframeId) }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Duplicar keyframe',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    clearClipPropertyKeyframes: (clipId, property) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, animations: clearPropertyKeyframes(item.animations, property) }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Quitar animación de propiedad',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    copyKeyframe: (kf) => set({ copiedKeyframe: { ...kf } }),

    pasteKeyframeAtPlayhead: (clipId, property) => {
      const kf = get().copiedKeyframe;
      if (!kf) return;
      get().upsertClipKeyframe(clipId, property, kf.value, kf.interpolation, kf.bezier);
    },

    applyPluginToClip: (clipId, pluginId) => {
      const def = BUILT_IN_PLUGINS.find((p) => p.id === pluginId);
      if (!def) return;
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const clip = tl.items.find((i) => i.id === clipId);
      if (!clip || !def.compatibleTypes.includes(clip.type)) {
        get().notify('warning', 'Complemento incompatible', `"${def.name}" no es compatible con este tipo de elemento.`);
        return;
      }
      const instance = createPluginInstance(def);
      const patch = def.applyToItem ? def.applyToItem(clip, instance.parameters) : {};
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? ({
              ...item,
              ...patch,
              plugins: [...(item.plugins ?? []), instance],
            } as TimelineItem)
          : item
      );
      applyProjectMutation(
        set,
        get,
        `Añadir complemento ${def.name}`,
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    updatePluginParameter: (clipId, pluginInstanceId, key, value) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) => {
        if (item.id !== clipId) return item;
        const target = (item.plugins ?? []).find((p) => p.id === pluginInstanceId);
        if (!target) return item;
        const nextParams = { ...target.parameters, [key]: value };
        const def = BUILT_IN_PLUGINS.find((d) => d.id === target.pluginId);
        const appliedPatch = target.enabled && def?.applyToItem ? def.applyToItem(item, nextParams) : {};
        return {
          ...item,
          ...appliedPatch,
          plugins: (item.plugins ?? []).map((p) =>
            p.id === pluginInstanceId ? { ...p, parameters: nextParams } : p
          ),
        } as TimelineItem;
      });
      const next = replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems });
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    togglePluginEnabled: (clipId, pluginInstanceId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) => {
        if (item.id !== clipId) return item;
        return {
          ...item,
          plugins: (item.plugins ?? []).map((p) =>
            p.id === pluginInstanceId ? { ...p, enabled: !p.enabled } : p
          ),
        };
      });
      applyProjectMutation(
        set,
        get,
        'Alternar complemento',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    removePluginFromClip: (clipId, pluginInstanceId) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? { ...item, plugins: (item.plugins ?? []).filter((p) => p.id !== pluginInstanceId) }
          : item
      );
      applyProjectMutation(
        set,
        get,
        'Quitar complemento',
        replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems })
      );
    },

    updateTransitionConfig: (clipId, transitionInstanceId, patch) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextItems = tl.items.map((item) =>
        item.id === clipId
          ? {
              ...item,
              transitions: item.transitions.map((tr) =>
                tr.id === transitionInstanceId ? { ...tr, ...patch } : tr
              ),
            }
          : item
      );
      const next = replaceActiveTimeline(curr, activeCompId, { ...tl, items: nextItems });
      set({ project: next, isDirty: true });
      scheduleAutosave(next, get().projectFilePath);
    },

    beginTimelineGesture: () => {
      gestureSnapshot = get().project;
    },

    previewMoveClip: (clipId, targetTrackId, startTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextTimeline = moveTimelineItem(
        tl,
        clipId,
        targetTrackId,
        startTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === tl) return;
      set({ project: replaceActiveTimeline(curr, activeCompId, nextTimeline) });
    },

    previewTrimClipLeft: (clipId, newStartTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const nextTimeline = trimTimelineItemLeft(
        tl,
        clipId,
        newStartTicks,
        curr.settings.frameRate
      );
      if (nextTimeline === tl) return;
      set({ project: replaceActiveTimeline(curr, activeCompId, nextTimeline) });
    },

    previewTrimClipRight: (clipId, newEndTicks) => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      const clip = tl.items.find((i) => i.id === clipId);
      const sourceMedia = clip?.sourceMediaId
        ? curr.media.find((m) => m.id === clip.sourceMediaId)
        : undefined;
      const nextTimeline = trimTimelineItemRight(
        tl,
        clipId,
        newEndTicks,
        curr.settings.frameRate,
        sourceMedia?.durationTicks ?? null
      );
      if (nextTimeline === tl) return;
      set({ project: replaceActiveTimeline(curr, activeCompId, nextTimeline) });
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
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      set({
        project: replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          zoomPixelsPerSecond: clamped,
        }),
      });
    },

    toggleSnapping: () => {
      const curr = get().project;
      const activeCompId = get().activeCompositionId;
      const tl = getTimelineForState(curr, activeCompId);
      set({
        project: replaceActiveTimeline(curr, activeCompId, {
          ...tl,
          snappingEnabled: !tl.snappingEnabled,
        }),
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
      const { isPlaying, project, activeCompositionId, playheadTicks } = get();
      if (isPlaying) {
        set({ isPlaying: false });
        return;
      }
      const tl = getTimelineForState(project, activeCompositionId);
      const duration = computeTimelineDurationTicks(tl);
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
      const snap = result.entry.snapshot;
      const curComp = get().activeCompositionId;
      const validComp = curComp && (snap.compositions ?? []).some((c) => c.id === curComp) ? curComp : null;
      set({
        project: snap,
        activeCompositionId: validComp,
        isDirty: true,
        undoFlashNonce: Date.now(),
        ...getHistoryMeta(),
      });
      scheduleAutosave(snap, get().projectFilePath);
    },

    redo: () => {
      const result = historyStack.redo(get().project);
      if (!result) return;
      const snap = result.entry.snapshot;
      const curComp = get().activeCompositionId;
      const validComp = curComp && (snap.compositions ?? []).some((c) => c.id === curComp) ? curComp : null;
      set({
        project: snap,
        activeCompositionId: validComp,
        isDirty: true,
        undoFlashNonce: Date.now(),
        ...getHistoryMeta(),
      });
      scheduleAutosave(snap, get().projectFilePath);
    },
  };
});
