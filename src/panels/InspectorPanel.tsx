import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Camera,
  Check,
  Clapperboard,
  Copy,
  Crop,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  GitBranch,
  Grid3x3,
  Image as ImageIcon,
  Layers,
  Lasso,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  Music,
  Palette,
  Plus,
  Replace,
  RotateCcw,
  RotateCw,
  Save,
  Scan,
  Scissors,
  Settings2,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  CHECKERBOARD_CSS,
  PROJECT_BACKGROUND_PRESETS,
  describeProjectBackground,
  projectBackgroundToCss,
  resolveProjectBackground,
} from '../core/project/backgrounds';
import { ASPECT_RATIO_PRESETS, FRAME_RATE_PRESETS, RESOLUTION_PRESETS } from '../core/project/defaults';
import { formatShortDuration, formatTimecode, secondsToTicks, ticksToSeconds } from '../core/timeline/timebase';
import { EQ_LABELS, EQ_PRESETS, VOICE_CHANGER_PRESETS } from '../engines/audio/AudioEngine';
import {
  loadCustomTransitionPresets,
  saveCustomTransitionPresets,
  type TransitionPresetItem,
} from '../engines/effects/EffectPresets';
import {
  EFFECT_CATEGORIES,
  EFFECTS_CATALOG,
  getCatalogItem,
} from '../engines/effects/EffectsEngine';
import {
  hasKeyframes,
  PAN_ZOOM_PRESETS,
  sharedAnimationEngine,
} from '../engines/animation/AnimationEngine';
import { trackMaskMotion } from '../engines/masks/MaskTracker';
import { ensureCustomFontLoaded } from '../engines/preview/PreviewEngine';
import {
  detectSuperResolutionCapabilities,
  upscaleImageWithSharpening,
} from '../engines/superres/SuperResolutionEngine';
import { AudioReactiveSection } from '../components/inspector/AudioReactiveSection';
import { AudioRecorderPanel } from '../components/inspector/AudioRecorderPanel';
import { CaptionEditorSection } from '../components/inspector/CaptionEditorSection';
import { CollapsibleSection, CompactSlider, ToggleSwitch } from '../components/inspector/CollapsibleSection';
import { EffectsStackSection } from '../components/inspector/EffectsStackSection';
import { KeyframeButton, KeyframeManagerPanel } from '../components/inspector/KeyframeControls';
import { PluginSection } from '../components/inspector/PluginSection';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { BackgroundPatternKind, ProjectBackgroundConfig, ProjectBackgroundKind } from '../types/project';
import type {
  CameraShakePreset,
  ChartKind,
  ClipCrop,
  ClipMask,
  CornerPinOffsets,
  CropMode,
  MaskCombineMode,
  MaskShapeKind,
  MotionAnimationConfig,
  MotionPresetId,
  PanZoomPresetId,
  ParticleBurstMode,
  ParticlePreset,
  ShapeKind,
  TextAnimationMode,
  TransitionCurve,
  TransitionDirection,
  TransitionRef,
  VisualizerStyle,
  VoiceChangerPreset,
} from '../types/timeline';
import { formatAspectRatio, formatFileSize } from '../utils/format';
import { createId } from '../utils/id';

function InspectorRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1 text-[11.5px]">
      <span className="text-[var(--bc-text-muted)] shrink-0">{label}</span>
      <span className="text-right tabular-nums break-all">{value}</span>
    </div>
  );
}

const DEFAULT_CROP: ClipCrop = { top: 0, right: 0, bottom: 0, left: 0, lockAspect: false, mode: 'rect', invert: false };
const DEFAULT_CORNER_PIN: CornerPinOffsets = { tl: [0, 0], tr: [0, 0], br: [0, 0], bl: [0, 0] };
const DEFAULT_MOTION: MotionAnimationConfig = {
  enabled: false,
  preset: 'none',
  durationSec: 0.6,
  delaySec: 0,
  intensity: 1,
  direction: 'left',
  curve: 'ease-out',
};

const MOTION_PRESETS: ReadonlyArray<{ id: MotionPresetId; label: string }> = [
  { id: 'none', label: 'Ninguna' },
  { id: 'fade', label: 'Fundido (Fade)' },
  { id: 'zoom-in', label: 'Acercar (Zoom In)' },
  { id: 'zoom-out', label: 'Alejar (Zoom Out)' },
  { id: 'slide', label: 'Deslizar' },
  { id: 'scale', label: 'Escala' },
  { id: 'scale-in', label: 'Entrada de escala' },
  { id: 'rotate', label: 'Rotación' },
  { id: 'bounce', label: 'Rebote' },
  { id: 'elastic', label: 'Elástico' },
  { id: 'blur-reveal', label: 'Aparición desenfocada' },
  { id: 'pop', label: 'Pop' },
  { id: 'pulse', label: 'Pulso (bucle)' },
  { id: 'float', label: 'Flotar (bucle)' },
  { id: 'swing', label: 'Balanceo (bucle)' },
  { id: 'shake', label: 'Vibración (bucle)' },
  { id: 'orbit', label: 'Órbita (bucle)' },
];

const SHAPE_OPTIONS: ReadonlyArray<{ id: ShapeKind; label: string }> = [
  { id: 'rectangle', label: 'Rectángulo' },
  { id: 'rounded-rect', label: 'Tarjeta redondeada' },
  { id: 'ellipse', label: 'Elipse / Círculo' },
  { id: 'triangle', label: 'Triángulo' },
  { id: 'polygon', label: 'Polígono' },
  { id: 'star', label: 'Estrella' },
  { id: 'arrow', label: 'Flecha' },
  { id: 'line', label: 'Línea' },
  { id: 'custom-path', label: 'Trazo libre' },
];

const CHART_OPTIONS: ReadonlyArray<{ id: ChartKind; label: string }> = [
  { id: 'bar', label: 'Barras' },
  { id: 'line', label: 'Línea' },
  { id: 'area', label: 'Área' },
  { id: 'pie', label: 'Pastel' },
  { id: 'donut', label: 'Dona' },
  { id: 'progress-bar', label: 'Barra de progreso' },
  { id: 'progress-ring', label: 'Anillo de progreso' },
  { id: 'gauge', label: 'Medidor (Gauge)' },
  { id: 'counter', label: 'Contador numérico' },
  { id: 'comparison', label: 'Comparativa' },
];

const RATIO_PRESETS: ReadonlyArray<{ label: string; crop: Partial<ClipCrop> }> = [
  { label: 'Libre', crop: { top: 0, right: 0, bottom: 0, left: 0, aspectRatio: undefined } },
  { label: '16:9', crop: { top: 0.1, bottom: 0.1, left: 0, right: 0, aspectRatio: '16:9' } },
  { label: '9:16', crop: { top: 0, bottom: 0, left: 0.28, right: 0.28, aspectRatio: '9:16' } },
  { label: '1:1', crop: { top: 0, bottom: 0, left: 0.22, right: 0.22, aspectRatio: '1:1' } },
  { label: '4:5', crop: { top: 0, bottom: 0, left: 0.26, right: 0.26, aspectRatio: '4:5' } },
];

const CURVE_OPTIONS: ReadonlyArray<{ value: TransitionCurve; label: string }> = [
  { value: 'linear', label: 'Lineal' },
  { value: 'ease-in', label: 'Acelerar' },
  { value: 'ease-out', label: 'Frenar' },
  { value: 'ease-in-out', label: 'In-Out' },
  { value: 'smooth', label: 'Muy suave' },
  { value: 'bounce', label: 'Rebote' },
  { value: 'elastic', label: 'Elástico' },
  { value: 'back', label: 'Impulso' },
];

export function InspectorPanel() {
  const project = useEditorStore((s) => s.project);
  const activeTimeline = useEditorStore((s) => s.getActiveTimeline());
  const projectFilePath = useEditorStore((s) => s.projectFilePath);
  const selection = useEditorStore((s) => s.selection);
  const selectedClipIds = useEditorStore((s) => s.selectedClipIds);
  const previewEditMode = useEditorStore((s) => s.previewEditMode);
  const previewUrls = useEditorStore((s) => s.previewUrls);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const audioAnalyses = useEditorStore((s) => s.audioAnalyses);
  const globalEffectsBypass = useEditorStore((s) => s.globalEffectsBypass);

  const updateProjectSettings = useEditorStore((s) => s.updateProjectSettings);
  const setProjectCustomThumbnail = useEditorStore((s) => s.setProjectCustomThumbnail);
  const captureCurrentFrameAsThumbnail = useEditorStore((s) => s.captureCurrentFrameAsThumbnail);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const addCaptionLayer = useEditorStore((s) => s.addCaptionLayer);
  const addMaskToClip = useEditorStore((s) => s.addMaskToClip);
  const updateMaskInClip = useEditorStore((s) => s.updateMaskInClip);
  const removeMaskFromClip = useEditorStore((s) => s.removeMaskFromClip);
  const setActiveMaskIdForDraw = useEditorStore((s) => s.setActiveMaskIdForDraw);
  const relinkMedia = useEditorStore((s) => s.relinkMedia);
  const replaceClipSourceFromDialog = useEditorStore((s) => s.replaceClipSourceFromDialog);
  const updateClip = useEditorStore((s) => s.updateClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const removeSelectedClips = useEditorStore((s) => s.removeSelectedClips);
  const createSectionFromSelection = useEditorStore((s) => s.createSectionFromSelection);
  const convertSelectionToComposition = useEditorStore((s) => s.convertSelectionToComposition);
  const openNestedComposition = useEditorStore((s) => s.openNestedComposition);
  const setNodeEditorClipId = useEditorStore((s) => s.setNodeEditorClipId);
  const setCreditsModalClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const setEndSequenceModalClipId = useEditorStore((s) => s.setEndSequenceModalClipId);
  const setSequencerModalOpen = useEditorStore((s) => s.setSequencerModalOpen);
  const analyzeAudioMedia = useEditorStore((s) => s.analyzeAudioMedia);
  const generateBeatMarkersFromAudio = useEditorStore((s) => s.generateBeatMarkersFromAudio);
  const setGlobalEffectsBypass = useEditorStore((s) => s.setGlobalEffectsBypass);
  const updateGlobalEffects = useEditorStore((s) => s.updateGlobalEffects);
  const adaptProjectAspectRatio = useEditorStore((s) => s.adaptProjectAspectRatio);
  const resetClipAllProperties = useEditorStore((s) => s.resetClipAllProperties);
  const duplicateSelectedClips = useEditorStore((s) => s.duplicateSelectedClips);
  const splitClipAtPlayhead = useEditorStore((s) => s.splitClipAtPlayhead);
  const setSelection = useEditorStore((s) => s.setSelection);
  const setPreviewEditMode = useEditorStore((s) => s.setPreviewEditMode);
  const applyEffectToClip = useEditorStore((s) => s.applyEffectToClip);
  const updateEffectParameter = useEditorStore((s) => s.updateEffectParameter);
  const toggleEffectEnabled = useEditorStore((s) => s.toggleEffectEnabled);
  const removeEffectFromClip = useEditorStore((s) => s.removeEffectFromClip);
  const applyTransitionToClip = useEditorStore((s) => s.applyTransitionToClip);
  const updateTransitionDuration = useEditorStore((s) => s.updateTransitionDuration);
  const updateTransitionConfig = useEditorStore((s) => s.updateTransitionConfig);
  const removeTransitionFromClip = useEditorStore((s) => s.removeTransitionFromClip);
  const notify = useEditorStore((s) => s.notify);
  const prefs = usePreferencesStore((s) => s.preferences);
  const updatePrefs = usePreferencesStore((s) => s.updatePreferences);

  const thumbInputRef = useRef<HTMLInputElement | null>(null);
  const customFontInputRef = useRef<HTMLInputElement | null>(null);
  const [replacePreserveBounds, setReplacePreserveBounds] = useState(true);
  const [quickEffectId, setQuickEffectId] = useState('');
  const [quickGlobalEffectId, setQuickGlobalEffectId] = useState('');
  const [quickTransitionId, setQuickTransitionId] = useState('cross-dissolve');
  const [transitionPresetName, setTransitionPresetName] = useState('');
  const [trackingMaskId, setTrackingMaskId] = useState<string | null>(null);
  const [upscaleBusy, setUpscaleBusy] = useState(false);
  const [upscaleFactor, setUpscaleFactor] = useState<2 | 3 | 4>(2);
  const [upscaleSharpen, setUpscaleSharpen] = useState(0.35);

  const superResCaps = useMemo(() => detectSuperResolutionCapabilities(), []);

  const selectedMedia =
    selection.kind === 'media'
      ? project.media.find((m) => m.id === selection.mediaId) ?? null
      : null;

  const activeClipId =
    selection.kind === 'clip' || selection.kind === 'effect' ? selection.clipId : null;
  const selectedClip = activeClipId
    ? activeTimeline.items.find((i) => i.id === activeClipId) ?? null
    : null;

  const activeEffectInstance =
    selection.kind === 'effect' && selectedClip
      ? selectedClip.effects.find((fx) => fx.id === selection.effectId) ?? null
      : null;

  const selectedClipSource =
    selectedClip?.sourceMediaId
      ? project.media.find((m) => m.id === selectedClip.sourceMediaId) ?? null
      : null;

  const currentResPresetId =
    RESOLUTION_PRESETS.find(
      (p) =>
        p.resolution.width === project.settings.resolution.width &&
        p.resolution.height === project.settings.resolution.height
    )?.id ?? 'custom';

  const missingCount = project.media.filter((m) => m.availability === 'missing').length;

  const isVisual = Boolean(selectedClip && selectedClip.type !== 'audio');
  const isMediaVisual = Boolean(selectedClip && (selectedClip.type === 'image' || selectedClip.type === 'video'));
  const hasAudio = Boolean(selectedClip && (selectedClip.type === 'audio' || selectedClip.type === 'video'));
  const localTicks = selectedClip ? Math.max(0, playheadTicks - selectedClip.startTicks) : 0;

  const handleThumbUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (selectedClip) updateClip(selectedClip.id, { customThumbnailDataUrl: reader.result });
        setProjectCustomThumbnail(reader.result);
        notify('info', 'Miniatura actualizada', `Se estableció "${file.name}" como miniatura del proyecto.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunUpscale = async () => {
    if (!selectedClip?.sourceMediaId) return;
    const url = previewUrls[selectedClip.sourceMediaId];
    if (!url || selectedClip.type !== 'image') {
      notify('info', 'Solo imágenes en navegador', 'La ampliación progresiva directa está habilitada para clips de imagen cargados.');
      return;
    }
    setUpscaleBusy(true);
    try {
      const res = await upscaleImageWithSharpening(url, upscaleFactor, upscaleSharpen);
      const byteStr = atob(res.dataUrl.split(',')[1]);
      const buf = new Uint8Array(byteStr.length);
      for (let i = 0; i < byteStr.length; i++) buf[i] = byteStr.charCodeAt(i);
      const blob = new Blob([buf], { type: 'image/png' });
      const file = new File([blob], `${selectedClip.name}_${res.width}x${res.height}.png`, { type: 'image/png' });
      await useEditorStore.getState().importMediaFromFiles([file]);
      notify('info', 'Imagen ampliada', `Se generó "${file.name}" (${res.width}×${res.height}) y se añadió a Recursos.`);
    } catch (err) {
      notify('error', 'Error al ampliar', err instanceof Error ? err.message : 'No se pudo ampliar la imagen.');
    } finally {
      setUpscaleBusy(false);
    }
  };

  const handleCustomFontUpload = (file: File) => {
    if (!selectedClip || selectedClip.type !== 'text') return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const fontName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^a-zA-Z0-9 _-]/g, '') || 'CustomFont';
        ensureCustomFontLoaded(fontName, reader.result);
        updateClip(selectedClip.id, {
          customFontName: fontName,
          customFontDataUrl: reader.result,
          fontFamily: fontName,
        });
        notify('info', 'Fuente cargada', `Se aplicó "${fontName}" al texto seleccionado.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunMaskTracking = async (mask: ClipMask) => {
    if (!selectedClip?.sourceMediaId) return;
    const url = previewUrls[selectedClip.sourceMediaId];
    if (!url || selectedClip.type !== 'video') {
      notify('warning', 'Solo clips de vídeo', 'El seguimiento de máscara requiere un clip de vídeo activo.');
      return;
    }
    setTrackingMaskId(mask.id);
    try {
      const outcome = await trackMaskMotion({
        item: selectedClip,
        mask,
        videoUrl: url,
        frameRate: project.settings.frameRate,
      });
      updateClip(selectedClip.id, { animations: outcome.animations }, 'Seguimiento automático de máscara');
      notify('info', 'Seguimiento completado', outcome.message);
    } catch (err) {
      notify('error', 'Error en seguimiento', err instanceof Error ? err.message : 'No se pudo rastrear la máscara.');
    } finally {
      setTrackingMaskId(null);
    }
  };

  const handleSaveTransitionPreset = (tr: TransitionRef) => {
    const custom = loadCustomTransitionPresets();
    const def = getCatalogItem(tr.transitionId);
    const nextItem: TransitionPresetItem = {
      id: createId('trp'),
      name: transitionPresetName.trim() || `${def?.name ?? tr.transitionId} (${ticksToSeconds(tr.durationTicks).toFixed(1)}s)`,
      transitionId: tr.transitionId,
      durationSec: Number(ticksToSeconds(tr.durationTicks).toFixed(2)),
      curve: tr.curve ?? 'ease-in-out',
      direction: tr.direction ?? 'left',
      intensity: tr.intensity ?? 1,
      speed: tr.speed,
      scale: tr.scale,
      rotationDeg: tr.rotationDeg,
      blurPx: tr.blurPx,
      distortion: tr.distortion,
      color: tr.color,
      elementCount: tr.elementCount,
    };
    saveCustomTransitionPresets([nextItem, ...custom]);
    setTransitionPresetName('');
    notify('info', 'Preset guardado', `"${nextItem.name}" disponible en el panel Transiciones.`);
  };

  const clipTypeLabel =
    selectedClip?.type === 'video' ? 'Vídeo' :
    selectedClip?.type === 'image' ? 'Imagen' :
    selectedClip?.type === 'audio' ? 'Audio' :
    selectedClip?.type === 'text' ? 'Texto' :
    selectedClip?.type === 'shape' ? 'Forma' :
    selectedClip?.type === 'chart' ? 'Gráfica' :
    selectedClip?.type === 'caption' ? 'Subtítulos' :
    selectedClip?.type === 'background' ? 'Fondo' :
    selectedClip?.type === 'visualizer' ? 'Visualizador' :
    selectedClip?.type === 'adjustment' ? 'Capa de ajuste' :
    selectedClip?.type === 'particle' ? 'Partículas' :
    selectedClip?.type === 'camera' ? 'Cámara 2D' :
    selectedClip?.type === 'overlay' ? 'Superposición' :
    selectedClip?.type === 'composition' ? 'Composición' : 'Elemento';

  const resolvedBg = useMemo(
    () => resolveProjectBackground(project.settings),
    [project.settings]
  );

  const applyBackground = (nextBg: ProjectBackgroundConfig) => {
    updateProjectSettings({
      background: nextBg,
      backgroundColor: nextBg.kind === 'transparent' ? '#000000' : nextBg.primaryColor,
    });
  };

  const panelWidthCls =
    prefs.editorPanelSize === 'compact'
      ? 'w-[292px]'
      : prefs.editorPanelSize === 'wide'
        ? 'w-[368px]'
        : 'w-[328px]';

  const totalKeyframes = selectedClip
    ? selectedClip.animations.reduce((sum, tr) => sum + tr.keyframes.length, 0)
    : 0;

  return (
    <aside
      aria-label="Inspector de propiedades"
      className={`${panelWidthCls} shrink-0 flex flex-col bg-[var(--bc-bg-panel)] border-l border-[var(--bc-border)] min-h-0 transition-[width] duration-150`}
    >
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-[13px] font-semibold truncate">
              {selectedClipIds.length > 1
                ? `${selectedClipIds.length} clips seleccionados`
                : activeEffectInstance
                  ? 'Efecto seleccionado'
                  : selectedClip
                    ? `Editar · ${clipTypeLabel}`
                    : selectedMedia
                      ? 'Detalles del recurso'
                      : 'Ajustes del proyecto'}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {(selectedClip || selectedMedia) && (
              <button
                type="button"
                onClick={() => setSelection({ kind: 'project' })}
                title="Volver a ajustes del proyecto y fondo del lienzo"
                className="h-6 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[10.5px] flex items-center gap-1 text-[var(--bc-text-secondary)]"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Lienzo</span>
              </button>
            )}
            {selectedClip && (
              <button
                type="button"
                onClick={() => resetClipAllProperties(selectedClip.id)}
                title="Restablecer todas las propiedades del elemento"
                className="h-6 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[10.5px] flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Todo</span>
              </button>
            )}
          </div>
        </div>
        {selectedClip && (
          <p className="text-[10.5px] font-mono-tabular text-[var(--bc-text-muted)] truncate">
            {selectedClip.name} · {formatShortDuration(selectedClip.durationTicks)} · {selectedClip.effects.length} fx · {totalKeyframes} ◆
          </p>
        )}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {selectedClipIds.length > 1 && (
          <div className="m-2.5 p-2.5 rounded-lg border border-[var(--bc-accent-border)] bg-[var(--bc-accent-soft)] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold" style={{ color: 'var(--bc-accent-text)' }}>
                Selección múltiple ({selectedClipIds.length})
              </span>
              <span className="text-[10px] text-[var(--bc-text-muted)]">Acciones en lote</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
              <button
                type="button"
                onClick={() =>
                  createSectionFromSelection('Grupo', prefs.accentCustomPrimary || '#2563EB')
                }
                className="h-7 px-1.5 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] font-medium truncate"
              >
                Agrupar
              </button>
              <button
                type="button"
                onClick={duplicateSelectedClips}
                className="h-7 px-1.5 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] font-medium truncate"
              >
                Duplicar
              </button>
              <button
                type="button"
                onClick={removeSelectedClips}
                className="h-7 px-1.5 rounded border font-medium truncate"
                style={{
                  backgroundColor: 'var(--bc-danger-bg)',
                  borderColor: 'var(--bc-danger-border)',
                  color: 'var(--bc-danger-text)',
                }}
              >
                Borrar
              </button>
            </div>
          </div>
        )}

        {/* PROJECT SETTINGS */}
        {!selectedMedia && !selectedClip && (
          <>
            <CollapsibleSection
              title="Configuración general"
              description="Nombre, relación de aspecto, resolución y FPS"
              icon={<Settings2 className="w-3.5 h-3.5" />}
              defaultOpen
            >
              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--bc-text-muted)]">Nombre del proyecto</span>
                <input
                  type="text"
                  value={project.metadata.name}
                  onChange={(e) => updateProjectSettings({}, e.target.value)}
                  className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px] focus:border-[var(--bc-accent)] focus:outline-none"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[11px] text-[var(--bc-text-muted)]">Adaptación de formato (re-encuadra capas)</span>
                <div className="grid grid-cols-5 gap-1">
                  {ASPECT_RATIO_PRESETS.slice(0, 5).map((ar) => {
                    const active =
                      project.settings.resolution.width === ar.width &&
                      project.settings.resolution.height === ar.height;
                    return (
                      <button
                        key={ar.id}
                        type="button"
                        onClick={() => adaptProjectAspectRatio(ar.id, ar.width, ar.height)}
                        className={`h-6 rounded border text-[10.5px] font-semibold font-mono-tabular transition-colors ${
                          active
                            ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                            : 'border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-secondary)]'
                        }`}
                        style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                      >
                        {ar.id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--bc-text-muted)]">Resolución predefinida</span>
                <select
                  value={currentResPresetId}
                  onChange={(e) => {
                    const preset = RESOLUTION_PRESETS.find((p) => p.id === e.target.value);
                    if (preset) updateProjectSettings({ resolution: preset.resolution });
                  }}
                  className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px]"
                >
                  {RESOLUTION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                  {currentResPresetId === 'custom' && (
                    <option value="custom">
                      Personalizada ({project.settings.resolution.width} × {project.settings.resolution.height})
                    </option>
                  )}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[var(--bc-text-muted)]">Ancho (px)</span>
                  <input
                    type="number"
                    min={128}
                    max={7680}
                    step={2}
                    value={project.settings.resolution.width}
                    onChange={(e) =>
                      updateProjectSettings({
                        resolution: {
                          width: Math.max(128, Math.min(7680, Math.round(Number(e.target.value) || 1920))),
                          height: project.settings.resolution.height,
                        },
                      })
                    }
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] font-mono-tabular"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px] text-[var(--bc-text-muted)]">Alto (px)</span>
                  <input
                    type="number"
                    min={128}
                    max={4320}
                    step={2}
                    value={project.settings.resolution.height}
                    onChange={(e) =>
                      updateProjectSettings({
                        resolution: {
                          width: project.settings.resolution.width,
                          height: Math.max(128, Math.min(4320, Math.round(Number(e.target.value) || 1080))),
                        },
                      })
                    }
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] font-mono-tabular"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block space-y-1">
                  <span className="text-[10.5px] text-[var(--bc-text-muted)]">FPS</span>
                  <select
                    value={project.settings.frameRate.label}
                    onChange={(e) => {
                      const fr = FRAME_RATE_PRESETS.find((f) => f.label === e.target.value);
                      if (fr) updateProjectSettings({ frameRate: fr });
                    }}
                    className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px] tabular-nums"
                  >
                    {FRAME_RATE_PRESETS.map((fr) => (
                      <option key={fr.label} value={fr.label}>{fr.label}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10.5px] text-[var(--bc-text-muted)]">Audio</span>
                  <select
                    value={project.settings.audioSampleRate}
                    onChange={(e) =>
                      updateProjectSettings({
                        audioSampleRate: Number(e.target.value) as 44100 | 48000 | 96000,
                      })
                    }
                    className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px] tabular-nums"
                  >
                    <option value={44100}>44.1 kHz</option>
                    <option value={48000}>48 kHz</option>
                    <option value={96000}>96 kHz</option>
                  </select>
                </label>
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              title="Fondo del lienzo y guías"
              description="Fondos predefinidos, degradados y ayudas visuales"
              icon={<Palette className="w-3.5 h-3.5" />}
              defaultOpen
              modified={resolvedBg.presetId !== 'obsidian-black' || (resolvedBg.vignette ?? 0) > 0}
              onReset={() => applyBackground(PROJECT_BACKGROUND_PRESETS[0].config)}
            >
              {/* Live background swatch bar */}
              <div className="flex items-center gap-2.5 p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                <div
                  className="w-12 h-8 rounded border border-white/15 shrink-0 relative overflow-hidden"
                  style={{
                    background:
                      resolvedBg.kind === 'transparent'
                        ? CHECKERBOARD_CSS
                        : projectBackgroundToCss(resolvedBg),
                  }}
                >
                  {(resolvedBg.vignette ?? 0) > 0.01 && resolvedBg.kind !== 'transparent' && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background: `radial-gradient(circle, transparent 38%, rgba(0,0,0,${(resolvedBg.vignette ?? 0).toFixed(2)}) 100%)`,
                      }}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-semibold truncate">
                    {describeProjectBackground(resolvedBg)}
                  </div>
                  <div className="text-[10px] font-mono-tabular text-[var(--bc-text-muted)]">
                    {project.settings.resolution.width}×{project.settings.resolution.height} ·{' '}
                    {resolvedBg.kind === 'transparent'
                      ? 'Canal Alfa'
                      : resolvedBg.kind === 'linear'
                        ? `Lineal ${Math.round(resolvedBg.angleDeg)}°`
                        : resolvedBg.kind === 'radial'
                          ? 'Radial'
                          : 'Sólido'}
                  </div>
                </div>
              </div>

              {/* 9 Curated Canvas Background Presets */}
              <div className="space-y-1">
                <span className="text-[10.5px] text-[var(--bc-text-muted)]">Fondos predefinidos</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {PROJECT_BACKGROUND_PRESETS.map((preset) => {
                    const active = resolvedBg.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyBackground({ ...preset.config })}
                        title={`${preset.name} — ${preset.subtitle}`}
                        className={`group relative rounded border overflow-hidden text-left transition-all ${
                          active
                            ? 'border-[var(--bc-accent)] ring-1 ring-[var(--bc-accent)]'
                            : 'border-[var(--bc-border)] hover:border-[var(--bc-border-strong)]'
                        }`}
                      >
                        <div
                          className="h-7 w-full relative"
                          style={{
                            background:
                              preset.config.kind === 'transparent'
                                ? CHECKERBOARD_CSS
                                : projectBackgroundToCss(preset.config),
                          }}
                        >
                          {active && (
                            <span
                              className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center shadow"
                              style={{
                                background: 'var(--bc-button-fill)',
                                color: 'var(--bc-button-contrast)',
                              }}
                            >
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div className="px-1.5 py-1 bg-[var(--bc-bg-input)] text-[9.5px] font-medium truncate">
                          {preset.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Background Mode & Colors */}
              <div className="space-y-2 pt-1.5 border-t border-[var(--bc-border-subtle)]">
                <div className="grid grid-cols-4 gap-1 text-[10px]">
                  {(
                    [
                      ['solid', 'Sólido'],
                      ['linear', 'Degradado'],
                      ['radial', 'Radial'],
                      ['transparent', 'Alfa'],
                    ] as ReadonlyArray<[ProjectBackgroundKind, string]>
                  ).map(([kind, lbl]) => {
                    const active = resolvedBg.kind === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() =>
                          applyBackground({
                            ...resolvedBg,
                            presetId: kind === 'transparent' ? 'transparent' : undefined,
                            kind,
                          })
                        }
                        className={`h-6 rounded border font-medium transition-colors ${
                          active
                            ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                            : 'border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-[var(--bc-text-secondary)]'
                        }`}
                        style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>

                {resolvedBg.kind !== 'transparent' && (
                  <>
                    <div
                      className={`grid gap-2 text-[10.5px] text-[var(--bc-text-muted)] ${
                        resolvedBg.kind === 'solid' ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      <label className="flex items-center justify-between gap-2 p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                        <span>{resolvedBg.kind === 'solid' ? 'Color' : 'Color 1'}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={resolvedBg.primaryColor}
                            onChange={(e) =>
                              applyBackground({
                                ...resolvedBg,
                                presetId: undefined,
                                primaryColor: e.target.value,
                              })
                            }
                            className="h-5 w-6 rounded border border-[var(--bc-border)] bg-transparent cursor-pointer"
                          />
                          <span className="font-mono-tabular text-[10px]">
                            {resolvedBg.primaryColor.toUpperCase()}
                          </span>
                        </div>
                      </label>

                      {resolvedBg.kind !== 'solid' && (
                        <label className="flex items-center justify-between gap-2 p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                          <span>Color 2</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={resolvedBg.secondaryColor}
                              onChange={(e) =>
                                applyBackground({
                                  ...resolvedBg,
                                  presetId: undefined,
                                  secondaryColor: e.target.value,
                                })
                              }
                              className="h-5 w-6 rounded border border-[var(--bc-border)] bg-transparent cursor-pointer"
                            />
                            <span className="font-mono-tabular text-[10px]">
                              {resolvedBg.secondaryColor.toUpperCase()}
                            </span>
                          </div>
                        </label>
                      )}
                    </div>

                    {resolvedBg.kind === 'linear' && (
                      <CompactSlider
                        label="Ángulo"
                        value={resolvedBg.angleDeg}
                        min={0}
                        max={360}
                        step={5}
                        unit="°"
                        onChange={(angleDeg) =>
                          applyBackground({ ...resolvedBg, presetId: undefined, angleDeg })
                        }
                      />
                    )}

                    <CompactSlider
                      label="Viñeta cinematográfica"
                      value={Math.round((resolvedBg.vignette ?? 0) * 100)}
                      min={0}
                      max={80}
                      step={2}
                      unit="%"
                      onChange={(pct) =>
                        applyBackground({ ...resolvedBg, vignette: pct / 100 })
                      }
                    />
                  </>
                )}

                <div className="pt-1.5 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                    <span className="flex items-center gap-1.5">
                      <Grid3x3 className="w-3.5 h-3.5" />
                      <span>Guías seguras y tercios</span>
                    </span>
                    <ToggleSwitch
                      checked={prefs.showSafeGuides}
                      onChange={(showSafeGuides) => updatePrefs({ showSafeGuides })}
                      label="Guías seguras en el visor"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                    <span>Botón rápido de lienzo en visor</span>
                    <ToggleSwitch
                      checked={prefs.showCanvasHud}
                      onChange={(showCanvasHud) => updatePrefs({ showCanvasHud })}
                      label="Mostrar acceso rápido en visor"
                    />
                  </div>
                </div>
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              title="Miniatura del vídeo"
              description="Portada del proyecto en la biblioteca"
              icon={<Camera className="w-3.5 h-3.5" />}
              defaultOpen
              modified={Boolean(project.metadata.customThumbnailDataUrl)}
              onReset={() => setProjectCustomThumbnail(null)}
            >
              {project.metadata.customThumbnailDataUrl && (
                <div className="rounded overflow-hidden border border-[var(--bc-border)] bg-black">
                  <img src={project.metadata.customThumbnailDataUrl} alt="Miniatura del proyecto" className="w-full aspect-video object-cover" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => captureCurrentFrameAsThumbnail()}
                  className="h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11px]"
                >
                  <Camera className="w-3 h-3" />
                  <span>Fotograma</span>
                </button>
                <button
                  type="button"
                  onClick={() => thumbInputRef.current?.click()}
                  className="h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11px]"
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>Importar</span>
                </button>
              </div>
              <p className="text-[10px] text-[var(--bc-text-muted)] leading-snug">
                Se guarda como metadato sin alterar el vídeo ni el fotograma inicial.
              </p>
            </CollapsibleSection>

            <CollapsibleSection
              title="Subtítulos y grabación de voz"
              description="Pistas de subtítulos SRT/VTT y micrófono"
              icon={<Volume2 className="w-3.5 h-3.5" />}
            >
              <button
                type="button"
                onClick={() => addCaptionLayer('project')}
                className="w-full h-7 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11.5px] font-medium"
              >
                + Subtítulos de proyecto
              </button>
              <div className="pt-2 border-t border-[var(--bc-border-subtle)]">
                <AudioRecorderPanel />
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              title="Efectos globales de proyecto"
              description="Se aplican sobre la imagen final de todas las pistas"
              icon={<Sparkles className="w-3.5 h-3.5" />}
              badge={(project.settings.globalEffects?.length ?? 0) > 0 ? `${project.settings.globalEffects!.length}` : undefined}
            >
              <div className="flex gap-1.5">
                <select
                  value={quickGlobalEffectId}
                  onChange={(e) => setQuickGlobalEffectId(e.target.value)}
                  className="flex-1 min-w-0 h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                >
                  <option value="">Añadir efecto global…</option>
                  {EFFECT_CATEGORIES.filter((c) => c.id !== 'transition' && c.id !== 'audio').map((cat) => (
                    <optgroup key={cat.id} label={cat.label}>
                      {EFFECTS_CATALOG.filter((e) => e.kind === 'effect' && e.category === cat.id && e.implemented).map((fx) => (
                        <option key={fx.id} value={fx.id}>{fx.name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!quickGlobalEffectId}
                  onClick={() => {
                    const def = getCatalogItem(quickGlobalEffectId);
                    if (!def) return;
                    const params: Record<string, number | string | boolean> = {};
                    def.params.forEach((p) => { params[p.key] = p.defaultValue; });
                    updateGlobalEffects([
                      ...(project.settings.globalEffects ?? []),
                      { id: createId('gfx'), effectId: def.id, enabled: true, parameters: params },
                    ]);
                    setQuickGlobalEffectId('');
                  }}
                  className="h-7 px-2 rounded disabled:opacity-40"
                  style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <EffectsStackSection
                title="Cadena global"
                effects={project.settings.globalEffects ?? []}
                onChangeEffects={(next) => updateGlobalEffects(next)}
                bypassed={globalEffectsBypass}
                onToggleBypass={() => setGlobalEffectsBypass(!globalEffectsBypass)}
              />
            </CollapsibleSection>

            <CollapsibleSection
              title="Resumen técnico"
              description="Información del archivo .bcut"
              icon={<Layers className="w-3.5 h-3.5" />}
              defaultOpen
            >
              <div className="divide-y divide-[var(--bc-border-subtle)]">
                <InspectorRow label="Relación" value={formatAspectRatio(project.settings.resolution.width, project.settings.resolution.height)} />
                <InspectorRow label="Esquema" value={`.bcut v${project.schemaVersion}`} />
                <InspectorRow label="Recursos" value={`${project.media.length}`} />
                <InspectorRow label="Sin conexión" value={`${missingCount}`} />
                <InspectorRow label="Pistas / Clips" value={`${activeTimeline.tracks.length} / ${activeTimeline.items.length}`} />
                <InspectorRow label="Ubicación" value={projectFilePath ?? 'Sin guardar aún'} />
              </div>
            </CollapsibleSection>
          </>
        )}

        {/* LINKED MEDIA INFO */}
        {selectedMedia && (
          <div className="p-3 space-y-3">
            {selectedMedia.thumbnailDataUrl && (
              <div className="rounded overflow-hidden border border-[var(--bc-border)] bg-black">
                <img src={selectedMedia.thumbnailDataUrl} alt={selectedMedia.displayName} className="w-full h-32 object-contain" />
              </div>
            )}
            <div>
              <p className="text-[12.5px] font-medium break-words">{selectedMedia.displayName}</p>
              <p className="text-[11px] text-[var(--bc-text-muted)] capitalize">{selectedMedia.type} · {selectedMedia.availability}</p>
            </div>
            {selectedMedia.availability === 'missing' && (
              <div className="p-2 rounded border space-y-2" style={{ backgroundColor: 'var(--bc-danger-bg)', borderColor: 'var(--bc-danger-border)' }}>
                <div className="flex items-start gap-2 text-[11px]" style={{ color: 'var(--bc-danger-text)' }}>
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{selectedMedia.availabilityError ?? 'Archivo no encontrado.'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void relinkMedia(selectedMedia.id)}
                  className="w-full h-7 flex items-center justify-center gap-1.5 rounded text-[11.5px] font-medium"
                  style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Revincular recurso</span>
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => addMediaToTimeline(selectedMedia.id)}
              className="w-full h-8 flex items-center justify-center gap-1.5 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border-strong)] text-[11.5px] font-medium hover:bg-[var(--bc-bg-hover)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Añadir a la línea de tiempo</span>
            </button>

            {(selectedMedia.type === 'audio' || selectedMedia.type === 'video') && (
              <div className="p-2.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-[var(--bc-accent)]" />
                    <span>Análisis musical / BPM</span>
                  </span>
                  {audioAnalyses.get(selectedMedia.id) && (
                    <span className="font-mono-tabular text-[10.5px] text-[var(--bc-accent-text)] font-semibold">
                      {Math.round(audioAnalyses.get(selectedMedia.id)!.bpm)} BPM
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void analyzeAudioMedia(selectedMedia.id)}
                    className="h-7 px-2 rounded border border-[var(--bc-border-strong)] hover:border-[var(--bc-accent)] text-[10.5px]"
                  >
                    Analizar BPM
                  </button>
                  <button
                    type="button"
                    onClick={() => void generateBeatMarkersFromAudio(selectedMedia.id)}
                    className="h-7 px-2 rounded border border-[var(--bc-border-strong)] hover:border-[var(--bc-accent)] text-[10.5px]"
                  >
                    Marcar beats
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[var(--bc-border)] divide-y divide-[var(--bc-border-subtle)]">
              <InspectorRow label="Ruta" value={selectedMedia.originalPath} />
              <InspectorRow label="Tamaño" value={formatFileSize(selectedMedia.fileSizeBytes)} />
              {selectedMedia.durationTicks !== null && <InspectorRow label="Duración" value={formatShortDuration(selectedMedia.durationTicks)} />}
              {selectedMedia.width !== null && selectedMedia.height !== null && <InspectorRow label="Dimensiones" value={`${selectedMedia.width} × ${selectedMedia.height}`} />}
              {selectedMedia.containerInfo && <InspectorRow label="Contenedor" value={selectedMedia.containerInfo.format} />}
              {selectedMedia.videoInfo?.codec && <InspectorRow label="Códec vídeo" value={selectedMedia.videoInfo.codec} />}
              {selectedMedia.audioInfo?.codec && <InspectorRow label="Códec audio" value={selectedMedia.audioInfo.codec} />}
            </div>
          </div>
        )}

        {/* SELECTED CLIP CONTEXTUAL INSPECTOR */}
        {selectedClip && (
          <>
            {/* 1. General & Actions */}
            <CollapsibleSection
              title="Elemento y acciones"
              description="Nombre, visibilidad y acciones rápidas"
              icon={<Settings2 className="w-3.5 h-3.5" />}
              defaultOpen
            >
              <input
                type="text"
                value={selectedClip.name}
                onChange={(e) => updateClip(selectedClip.id, { name: e.target.value })}
                className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateClip(selectedClip.id, { enabled: !selectedClip.enabled }, 'Alternar visibilidad')}
                  className="h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-[11px]"
                >
                  {selectedClip.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{selectedClip.enabled ? 'Visible' : 'Oculto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateClip(selectedClip.id, { locked: !selectedClip.locked }, 'Alternar bloqueo')}
                  className="h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-[11px]"
                >
                  {selectedClip.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{selectedClip.locked ? 'Bloqueado' : 'Libre'}</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => splitClipAtPlayhead(selectedClip.id)}
                  className="h-7 flex items-center justify-center gap-1 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11px] hover:bg-[var(--bc-bg-hover)]"
                >
                  <Scissors className="w-3 h-3" />
                  <span>Dividir</span>
                </button>
                <button
                  type="button"
                  onClick={duplicateSelectedClips}
                  className="h-7 flex items-center justify-center gap-1 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11px] hover:bg-[var(--bc-bg-hover)]"
                >
                  <Copy className="w-3 h-3" />
                  <span>Duplicar</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeClip(selectedClip.id)}
                  className="h-7 flex items-center justify-center gap-1 rounded border text-[11px]"
                  style={{ backgroundColor: 'var(--bc-danger-bg)', borderColor: 'var(--bc-danger-border)', color: 'var(--bc-danger-text)' }}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Borrar</span>
                </button>
              </div>
              <div className="flex justify-between text-[10.5px] font-mono-tabular text-[var(--bc-text-muted)] pt-0.5">
                <span>Inicio: {formatTimecode(selectedClip.startTicks, project.settings.frameRate)}</span>
                <span>Dur.: {formatTimecode(selectedClip.durationTicks, project.settings.frameRate)}</span>
              </div>

              {selectedClipSource?.availability === 'missing' && (
                <button
                  type="button"
                  onClick={() => void relinkMedia(selectedClipSource.id)}
                  className="w-full h-7 flex items-center justify-center gap-1.5 rounded text-[11.5px] font-medium"
                  style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Revincular archivo</span>
                </button>
              )}

              {(selectedClip.type === 'image' || selectedClip.type === 'video' || selectedClip.type === 'audio') && (
                <div className="pt-1.5 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <label className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)] cursor-pointer">
                    <span>Adaptar al tamaño anterior</span>
                    <ToggleSwitch checked={replacePreserveBounds} onChange={setReplacePreserveBounds} label="Adaptar al tamaño anterior" />
                  </label>
                  <button
                    type="button"
                    onClick={() => void replaceClipSourceFromDialog(selectedClip.id, replacePreserveBounds)}
                    className="w-full h-7 flex items-center justify-center gap-1.5 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11px] font-medium"
                  >
                    <Replace className="w-3 h-3" />
                    <span>Reemplazar archivo fuente</span>
                  </button>
                </div>
              )}

              {/* Quick Studio Tools (Node Graph, Animation Sequencer, Nested Comp) */}
              {isVisual && (
                <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-[var(--bc-border-subtle)] text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setNodeEditorClipId(selectedClip.id)}
                    className="h-7 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center justify-center gap-1 truncate"
                  >
                    <GitBranch className="w-3 h-3 shrink-0" />
                    <span>Nodos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSequencerModalOpen(true)}
                    className="h-7 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center justify-center gap-1 truncate"
                  >
                    <Wand2 className="w-3 h-3 shrink-0" />
                    <span>Secuencia</span>
                  </button>
                  <button
                    type="button"
                    onClick={convertSelectionToComposition}
                    className="h-7 px-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center justify-center gap-1 truncate"
                  >
                    <Layers className="w-3 h-3 shrink-0" />
                    <span>Anidar</span>
                  </button>
                </div>
              )}
            </CollapsibleSection>

            {/* BACKGROUND LAYER SPECIFIC */}
            {selectedClip.type === 'background' && (
              <CollapsibleSection
                title="Fondo editable"
                description="Colores, degradado, patrón y viñeta de esta capa"
                icon={<Palette className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                  {([
                    ['solid', 'Sólido'],
                    ['linear', 'Degradado'],
                    ['radial', 'Radial'],
                  ] as const).map(([kind, lbl]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, {
                          background: { ...selectedClip.background, presetId: undefined, kind },
                        })
                      }
                      className={`h-6 rounded border font-medium ${
                        selectedClip.background.kind === kind
                          ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                          : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <label className="flex items-center justify-between p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                    <span>Color 1</span>
                    <input
                      type="color"
                      value={selectedClip.background.primaryColor}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          background: { ...selectedClip.background, presetId: undefined, primaryColor: e.target.value },
                        })
                      }
                      className="w-6 h-5 rounded bg-transparent"
                    />
                  </label>
                  {selectedClip.background.kind !== 'solid' && (
                    <label className="flex items-center justify-between p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                      <span>Color 2</span>
                      <input
                        type="color"
                        value={selectedClip.background.secondaryColor}
                        onChange={(e) =>
                          updateClip(selectedClip.id, {
                            background: { ...selectedClip.background, presetId: undefined, secondaryColor: e.target.value },
                          })
                        }
                        className="w-6 h-5 rounded bg-transparent"
                      />
                    </label>
                  )}
                </div>
                {selectedClip.background.kind === 'linear' && (
                  <CompactSlider
                    label="Ángulo"
                    value={selectedClip.background.angleDeg}
                    min={0}
                    max={360}
                    step={5}
                    unit="°"
                    onChange={(angleDeg) =>
                      updateClip(selectedClip.id, { background: { ...selectedClip.background, angleDeg } })
                    }
                  />
                )}
                <CompactSlider
                  label="Viñeta"
                  value={Math.round((selectedClip.background.vignette ?? 0) * 100)}
                  min={0}
                  max={85}
                  step={2}
                  unit="%"
                  onChange={(pct) =>
                    updateClip(selectedClip.id, { background: { ...selectedClip.background, vignette: pct / 100 } })
                  }
                />
                <label className="block space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--bc-text-muted)]">Patrón geométrico</span>
                  <select
                    value={selectedClip.pattern ?? 'none'}
                    onChange={(e) =>
                      updateClip(selectedClip.id, { pattern: e.target.value as BackgroundPatternKind })
                    }
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="none">Sin patrón</option>
                    <option value="grid">Cuadrícula</option>
                    <option value="dots">Puntos</option>
                    <option value="stripes">Franjas</option>
                    <option value="noise">Grano sutil</option>
                  </select>
                </label>
              </CollapsibleSection>
            )}

            {/* VISUALIZER SPECIFIC */}
            {selectedClip.type === 'visualizer' && (
              <CollapsibleSection
                title="Visualizador de audio"
                description="Estilo espectral y fuente de audio vinculada"
                icon={<Activity className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <label className="block space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--bc-text-muted)]">Estilo</span>
                  <select
                    value={selectedClip.visualizerStyle}
                    onChange={(e) => updateClip(selectedClip.id, { visualizerStyle: e.target.value as VisualizerStyle })}
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="bars">Barras clásicas</option>
                    <option value="mirror-bars">Barras espejo</option>
                    <option value="circular">Espectro circular</option>
                    <option value="waveform">Onda continua</option>
                    <option value="pulse-rings">Anillos de pulso</option>
                    <option value="dots-wave">Matriz de puntos</option>
                  </select>
                </label>
                <label className="block space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--bc-text-muted)]">Pista fuente</span>
                  <select
                    value={selectedClip.audioMediaId ?? ''}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      updateClip(selectedClip.id, { audioMediaId: val });
                      if (val) void analyzeAudioMedia(val);
                    }}
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="">Automático (primer audio)</option>
                    {project.media.filter((m) => m.type === 'audio' || m.type === 'video').map((m) => (
                      <option key={m.id} value={m.id}>{m.displayName}</option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <label className="flex items-center justify-between p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                    <span>Color 1</span>
                    <input type="color" value={selectedClip.primaryColor} onChange={(e) => updateClip(selectedClip.id, { primaryColor: e.target.value })} className="w-6 h-5 rounded bg-transparent" />
                  </label>
                  <label className="flex items-center justify-between p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                    <span>Color 2</span>
                    <input type="color" value={selectedClip.secondaryColor} onChange={(e) => updateClip(selectedClip.id, { secondaryColor: e.target.value })} className="w-6 h-5 rounded bg-transparent" />
                  </label>
                </div>
                <CompactSlider label="Barras" value={selectedClip.barCount} min={8} max={96} step={2} onChange={(barCount) => updateClip(selectedClip.id, { barCount })} />
                <CompactSlider label="Sensibilidad" value={selectedClip.sensitivity} min={0.3} max={3} step={0.05} onChange={(sensitivity) => updateClip(selectedClip.id, { sensitivity })} />
                <div className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)]">
                  <span>Bordes redondeados</span>
                  <ToggleSwitch checked={selectedClip.roundCaps} onChange={(roundCaps) => updateClip(selectedClip.id, { roundCaps })} label="Bordes redondeados" />
                </div>
              </CollapsibleSection>
            )}

            {/* ADJUSTMENT LAYER SPECIFIC */}
            {selectedClip.type === 'adjustment' && (
              <CollapsibleSection
                title="Capa de ajuste"
                description="Aplica filtros a todas las capas debajo"
                icon={<Layers className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <label className="block space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--bc-text-muted)]">Alcance</span>
                  <select
                    value={selectedClip.scope}
                    onChange={(e) => updateClip(selectedClip.id, { scope: e.target.value as 'all-below' | 'exclude-background' })}
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="all-below">Todas las capas inferiores</option>
                    <option value="exclude-background">Excluir fondo base</option>
                  </select>
                </label>
              </CollapsibleSection>
            )}

            {/* PARTICLE SPECIFIC */}
            {selectedClip.type === 'particle' && (
              <CollapsibleSection
                title="Sistema de partículas"
                description="Emisor, física, fuerzas y estilo visual"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <label className="space-y-0.5">
                    <span className="text-[var(--bc-text-muted)]">Tipo</span>
                    <select
                      value={selectedClip.preset}
                      onChange={(e) => updateClip(selectedClip.id, { preset: e.target.value as ParticlePreset })}
                      className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="sparkles">Destellos</option>
                      <option value="sparks">Chispas</option>
                      <option value="glow-orbs">Orbes luminosos</option>
                      <option value="confetti">Confeti</option>
                      <option value="snow">Nieve</option>
                      <option value="rain">Lluvia</option>
                      <option value="bubbles">Burbujas</option>
                      <option value="stars">Estrellas</option>
                      <option value="dust">Polvo / Bokeh</option>
                      <option value="smoke">Humo</option>
                      <option value="fragments">Fragmentos</option>
                      <option value="geometric">Geométricas</option>
                    </select>
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[var(--bc-text-muted)]">Modo emisión</span>
                    <select
                      value={selectedClip.burstMode ?? 'continuous'}
                      onChange={(e) => updateClip(selectedClip.id, { burstMode: e.target.value as ParticleBurstMode })}
                      className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="continuous">Continuo</option>
                      <option value="interval">Intervalos</option>
                      <option value="explosion">Explosión</option>
                      <option value="disintegrate">Dispersión</option>
                      <option value="reconstruct">Reconstrucción</option>
                      <option value="path-follow">Órbita / Trazo</option>
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <label className="flex items-center justify-between p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                    <span>Color 1</span>
                    <input type="color" value={selectedClip.primaryColor} onChange={(e) => updateClip(selectedClip.id, { primaryColor: e.target.value })} className="w-6 h-5 rounded bg-transparent" />
                  </label>
                  <label className="flex items-center justify-between p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)]">
                    <span>Color 2</span>
                    <input type="color" value={selectedClip.secondaryColor} onChange={(e) => updateClip(selectedClip.id, { secondaryColor: e.target.value })} className="w-6 h-5 rounded bg-transparent" />
                  </label>
                </div>
                <CompactSlider label="Cantidad" value={selectedClip.count} min={10} max={250} step={5} onChange={(count) => updateClip(selectedClip.id, { count })} />
                <CompactSlider label="Velocidad" value={selectedClip.speed} min={10} max={500} step={5} onChange={(speed) => updateClip(selectedClip.id, { speed })} />
                <CompactSlider label="Tamaño" value={selectedClip.sizePx} min={2} max={48} step={1} unit="px" onChange={(sizePx) => updateClip(selectedClip.id, { sizePx })} />
                <div className="grid grid-cols-2 gap-1.5">
                  <CompactSlider label="Gravedad" value={selectedClip.gravity} min={-200} max={300} step={5} onChange={(gravity) => updateClip(selectedClip.id, { gravity })} />
                  <CompactSlider label="Viento X" value={selectedClip.forceX ?? 0} min={-200} max={200} step={5} onChange={(forceX) => updateClip(selectedClip.id, { forceX })} />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <CompactSlider label="Atracción" value={selectedClip.attractStrength ?? 0} min={0} max={2} step={0.05} onChange={(attractStrength) => updateClip(selectedClip.id, { attractStrength })} />
                  <CompactSlider label="Velocidad orbital" value={selectedClip.orbitalSpeed ?? 0} min={0} max={4} step={0.1} onChange={(orbitalSpeed) => updateClip(selectedClip.id, { orbitalSpeed })} />
                </div>
              </CollapsibleSection>
            )}

            {/* VIRTUAL CAMERA SPECIFIC */}
            {selectedClip.type === 'camera' && (
              <CollapsibleSection
                title="Cámara virtual 2D"
                description="Zoom, encuadre, profundidad y sacudida cinematográfica"
                icon={<Camera className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <CompactSlider label="Zoom" value={selectedClip.zoom} min={0.4} max={3} step={0.02} onChange={(zoom) => updateClip(selectedClip.id, { zoom })} rightSlot={<KeyframeButton clip={selectedClip} property="camera.zoom" currentValue={selectedClip.zoom} label="Zoom cámara" />} />
                <div className="grid grid-cols-2 gap-1.5">
                  <CompactSlider label="Paneo X" value={selectedClip.panX} min={-800} max={800} step={2} unit="px" onChange={(panX) => updateClip(selectedClip.id, { panX })} rightSlot={<KeyframeButton clip={selectedClip} property="camera.panX" currentValue={selectedClip.panX} label="Paneo X" />} />
                  <CompactSlider label="Paneo Y" value={selectedClip.panY} min={-800} max={800} step={2} unit="px" onChange={(panY) => updateClip(selectedClip.id, { panY })} rightSlot={<KeyframeButton clip={selectedClip} property="camera.panY" currentValue={selectedClip.panY} label="Paneo Y" />} />
                </div>
                <CompactSlider label="Rotación cámara" value={selectedClip.rotationDeg} min={-45} max={45} step={0.5} unit="°" onChange={(rotationDeg) => updateClip(selectedClip.id, { rotationDeg })} />
                <CompactSlider label="Desenfoque profundidad" value={selectedClip.dofBlurPx} min={0} max={18} step={0.5} unit="px" onChange={(dofBlurPx) => updateClip(selectedClip.id, { dofBlurPx })} />
                <label className="block space-y-0.5 text-[10.5px]">
                  <span className="text-[var(--bc-text-muted)]">Estilo de sacudida (Shake)</span>
                  <select
                    value={selectedClip.shakePreset}
                    onChange={(e) => updateClip(selectedClip.id, { shakePreset: e.target.value as CameraShakePreset })}
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="none">Estable (sin sacudida)</option>
                    <option value="handheld">Cámara en mano</option>
                    <option value="cinematic">Flotante cinematográfico</option>
                    <option value="impact">Impacto / Golpe</option>
                    <option value="earthquake">Temblor intenso</option>
                  </select>
                </label>
                {selectedClip.shakePreset !== 'none' && (
                  <CompactSlider label="Intensidad shake" value={selectedClip.shakeIntensity} min={0} max={2} step={0.05} onChange={(shakeIntensity) => updateClip(selectedClip.id, { shakeIntensity })} />
                )}
              </CollapsibleSection>
            )}

            {/* COMPOSITION / CREDITS / END SEQUENCE */}
            {selectedClip.type === 'composition' && (
              <CollapsibleSection
                title="Composición y secuencias"
                description="Edita internamente o abre su diseñador especializado"
                icon={<Clapperboard className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <div className="space-y-1.5">
                  {selectedClip.creditsConfig && (
                    <button
                      type="button"
                      onClick={() => setCreditsModalClipId(selectedClip.id)}
                      className="w-full h-8 rounded font-medium text-[11.5px] flex items-center justify-center gap-1.5"
                      style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                    >
                      <Clapperboard className="w-3.5 h-3.5" />
                      <span>Editar en Credits Designer</span>
                    </button>
                  )}
                  {selectedClip.endSequenceTemplate && (
                    <button
                      type="button"
                      onClick={() => setEndSequenceModalClipId(selectedClip.id)}
                      className="w-full h-8 rounded font-medium text-[11.5px] flex items-center justify-center gap-1.5"
                      style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Editar en End Sequence Designer</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openNestedComposition(selectedClip.nestedTimelineId)}
                    className="w-full h-7 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11px] font-medium"
                  >
                    Abrir timeline interno de composición
                  </button>
                </div>
              </CollapsibleSection>
            )}

            {/* CHART SPECIFIC */}
            {selectedClip.type === 'chart' && (
              <CollapsibleSection
                title="Gráfica animada"
                description="Datos, tipo de gráfico y animación de entrada"
                icon={<BarChart3 className="w-3.5 h-3.5" />}
                helpId="charts"
                defaultOpen
              >
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <label className="space-y-0.5 col-span-2">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Tipo de gráfica</span>
                    <select
                      value={selectedClip.chartKind}
                      onChange={(e) => updateClip(selectedClip.id, { chartKind: e.target.value as ChartKind })}
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      {CHART_OPTIONS.map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-0.5 col-span-2">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Título</span>
                    <input
                      type="text"
                      value={selectedClip.title}
                      onChange={(e) => updateClip(selectedClip.id, { title: e.target.value })}
                      className="w-full h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    />
                  </label>
                  <label className="space-y-0.5 col-span-2">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Subtítulo</span>
                    <input
                      type="text"
                      value={selectedClip.subtitle ?? ''}
                      onChange={(e) => updateClip(selectedClip.id, { subtitle: e.target.value })}
                      className="w-full h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Prefijo</span>
                    <input
                      type="text"
                      value={selectedClip.valuePrefix ?? ''}
                      placeholder="$"
                      onChange={(e) => updateClip(selectedClip.id, { valuePrefix: e.target.value })}
                      className="w-full h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Sufijo</span>
                    <input
                      type="text"
                      value={selectedClip.valueSuffix ?? ''}
                      placeholder="%"
                      onChange={(e) => updateClip(selectedClip.id, { valueSuffix: e.target.value })}
                      className="w-full h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Animación</span>
                    <select
                      value={selectedClip.animateMode}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          animateMode: e.target.value as 'grow' | 'fade' | 'slide' | 'none',
                        })
                      }
                      className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="grow">Crecer</option>
                      <option value="fade">Fundido</option>
                      <option value="slide">Deslizar</option>
                      <option value="none">Sin animación</option>
                    </select>
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Duración anim. (s)</span>
                    <input
                      type="number"
                      min={0.2}
                      max={10}
                      step={0.1}
                      value={selectedClip.animateDurationSec}
                      onChange={(e) =>
                        updateClip(selectedClip.id, { animateDurationSec: Math.max(0.2, Number(e.target.value) || 1.2) })
                      }
                      className="w-full h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                </div>

                <CompactSlider
                  label="Grosor de línea / barra"
                  value={selectedClip.thicknessPx ?? 24}
                  min={4}
                  max={80}
                  step={1}
                  unit="px"
                  onChange={(thicknessPx) => updateClip(selectedClip.id, { thicknessPx })}
                />

                <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                  <label className="flex flex-col items-center gap-1 p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                    <span className="text-[var(--bc-text-muted)]">Etiquetas</span>
                    <ToggleSwitch checked={selectedClip.showLabels} onChange={(showLabels) => updateClip(selectedClip.id, { showLabels })} label="Mostrar etiquetas" />
                  </label>
                  <label className="flex flex-col items-center gap-1 p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                    <span className="text-[var(--bc-text-muted)]">Valores</span>
                    <ToggleSwitch checked={selectedClip.showValues} onChange={(showValues) => updateClip(selectedClip.id, { showValues })} label="Mostrar valores" />
                  </label>
                  <label className="flex flex-col items-center gap-1 p-1.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                    <span className="text-[var(--bc-text-muted)]">Leyenda</span>
                    <ToggleSwitch checked={selectedClip.showLegend} onChange={(showLegend) => updateClip(selectedClip.id, { showLegend })} label="Mostrar leyenda" />
                  </label>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-[var(--bc-border-subtle)]">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-medium text-[var(--bc-text-secondary)]">Datos ({selectedClip.data.length})</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, {
                          data: [
                            ...selectedClip.data,
                            {
                              id: createId('dat'),
                              label: `Dato ${selectedClip.data.length + 1}`,
                              value: 50,
                              comparisonValue: 35,
                              color: '#38BDF8',
                            },
                          ],
                        })
                      }
                      className="h-5 px-1.5 rounded border border-[var(--bc-border)] hover:border-[var(--bc-accent)] text-[10px] flex items-center gap-0.5"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      <span>Fila</span>
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {selectedClip.data.map((row, idx) => (
                      <div key={row.id} className="flex items-center gap-1 text-[10.5px]">
                        <input
                          type="color"
                          value={row.color}
                          onChange={(e) => {
                            const next = selectedClip.data.map((d, i) => (i === idx ? { ...d, color: e.target.value } : d));
                            updateClip(selectedClip.id, { data: next });
                          }}
                          className="w-6 h-6 rounded border border-[var(--bc-border)] shrink-0"
                        />
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) => {
                            const next = selectedClip.data.map((d, i) => (i === idx ? { ...d, label: e.target.value } : d));
                            updateClip(selectedClip.id, { data: next });
                          }}
                          className="flex-1 min-w-0 h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                        />
                        <input
                          type="number"
                          value={row.value}
                          onChange={(e) => {
                            const next = selectedClip.data.map((d, i) =>
                              i === idx ? { ...d, value: Number(e.target.value) || 0 } : d
                            );
                            updateClip(selectedClip.id, { data: next });
                          }}
                          className="w-12 h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right tabular-nums"
                        />
                        {selectedClip.chartKind === 'comparison' && (
                          <input
                            type="number"
                            title="Valor de comparación"
                            value={row.comparisonValue ?? 0}
                            onChange={(e) => {
                              const next = selectedClip.data.map((d, i) =>
                                i === idx ? { ...d, comparisonValue: Number(e.target.value) || 0 } : d
                              );
                              updateClip(selectedClip.id, { data: next });
                            }}
                            className="w-12 h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right tabular-nums"
                          />
                        )}
                        <button
                          type="button"
                          disabled={selectedClip.data.length <= 1}
                          onClick={() =>
                            updateClip(selectedClip.id, {
                              data: selectedClip.data.filter((_, i) => i !== idx),
                            })
                          }
                          className="h-6 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)] disabled:opacity-30"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* CAPTION SPECIFIC */}
            {selectedClip.type === 'caption' && (
              <CollapsibleSection
                title="Subtítulos dinámicos"
                description="Edita tiempos, estilos e importa SRT/VTT"
                icon={<Type className="w-3.5 h-3.5" />}
                defaultOpen
                badge={`${selectedClip.segments.length}`}
              >
                <CaptionEditorSection clip={selectedClip} />
              </CollapsibleSection>
            )}

            {/* TEXT SPECIFIC */}
            {selectedClip.type === 'text' && (
              <CollapsibleSection
                title="Tipografía, animación y cues"
                description="Contenido, fuentes personalizadas, trazado y Text FX"
                icon={<Type className="w-3.5 h-3.5" />}
                defaultOpen
              >
                <textarea
                  rows={2}
                  value={selectedClip.textContent}
                  onChange={(e) => updateClip(selectedClip.id, { textContent: e.target.value })}
                  className="w-full p-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
                />
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Fuente</span>
                    <select
                      value={selectedClip.fontFamily}
                      onChange={(e) => updateClip(selectedClip.id, { fontFamily: e.target.value })}
                      className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="Manrope">Manrope</option>
                      <option value="DM Sans">DM Sans</option>
                      <option value="Inter">Inter</option>
                      <option value="JetBrains Mono">JetBrains Mono</option>
                      <option value="Arial Narrow">Arial Narrow</option>
                      <option value="Arial">Arial</option>
                      <option value="Georgia">Georgia</option>
                      {selectedClip.customFontName && (
                        <option value={selectedClip.customFontName}>{selectedClip.customFontName} (Personalizada)</option>
                      )}
                    </select>
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--bc-text-muted)]">Alineación</span>
                    <select
                      value={selectedClip.align ?? 'center'}
                      onChange={(e) => updateClip(selectedClip.id, { align: e.target.value as 'left' | 'center' | 'right' })}
                      className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="left">Izquierda</option>
                      <option value="center">Centro</option>
                      <option value="right">Derecha</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => customFontInputRef.current?.click()}
                    className="h-6 px-2 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center justify-center gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Cargar fuente</span>
                  </button>
                  <select
                    value={selectedClip.textTransformCase ?? 'none'}
                    onChange={(e) => updateClip(selectedClip.id, { textTransformCase: e.target.value as 'none' | 'lowercase' | 'uppercase' })}
                    className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="none">Normal (Aa)</option>
                    <option value="lowercase">minúsculas (aa)</option>
                    <option value="uppercase">MAYÚSCULAS (AA)</option>
                  </select>
                </div>

                <CompactSlider label="Tamaño" value={selectedClip.fontSizePx} min={12} max={280} step={1} unit="px" onChange={(v) => updateClip(selectedClip.id, { fontSizePx: v })} />
                <CompactSlider label="Contorno" value={selectedClip.strokeWidthPx ?? 0} min={0} max={20} step={1} unit="px" onChange={(v) => updateClip(selectedClip.id, { strokeWidthPx: v })} />
                <div className="grid grid-cols-3 gap-1.5 text-[10px] text-[var(--bc-text-muted)]">
                  <label className="space-y-0.5">
                    <span>Color</span>
                    <input type="color" value={selectedClip.fillColor} onChange={(e) => updateClip(selectedClip.id, { fillColor: e.target.value })} className="w-full h-6 rounded border border-[var(--bc-border)]" />
                  </label>
                  <label className="space-y-0.5">
                    <span>Contorno</span>
                    <input type="color" value={selectedClip.strokeColor ?? '#000000'} onChange={(e) => updateClip(selectedClip.id, { strokeColor: e.target.value })} className="w-full h-6 rounded border border-[var(--bc-border)]" />
                  </label>
                  <label className="space-y-0.5">
                    <span>Fondo</span>
                    <input type="color" value={selectedClip.backgroundColor || '#000000'} onChange={(e) => updateClip(selectedClip.id, { backgroundColor: e.target.value })} className="w-full h-6 rounded border border-[var(--bc-border)]" />
                  </label>
                </div>

                {/* Gradient & Path curve */}
                <div className="pt-1.5 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)]">
                    <span>Degradado de texto</span>
                    <div className="flex items-center gap-1.5">
                      {selectedClip.gradientEnabled && (
                        <input
                          type="color"
                          value={selectedClip.gradientColor ?? '#38BDF8'}
                          onChange={(e) => updateClip(selectedClip.id, { gradientColor: e.target.value })}
                          className="w-6 h-5 rounded bg-transparent"
                        />
                      )}
                      <ToggleSwitch
                        checked={Boolean(selectedClip.gradientEnabled)}
                        onChange={(gradientEnabled) => updateClip(selectedClip.id, { gradientEnabled, gradientColor: selectedClip.gradientColor ?? '#38BDF8' })}
                        label="Degradado de texto"
                      />
                    </div>
                  </div>
                  <label className="block space-y-0.5 text-[10.5px]">
                    <span className="text-[var(--bc-text-muted)]">Trazado del texto</span>
                    <select
                      value={selectedClip.pathMode ?? 'straight'}
                      onChange={(e) => updateClip(selectedClip.id, { pathMode: e.target.value as 'straight' | 'arc' | 'wave' | 'circle' })}
                      className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="straight">Línea recta</option>
                      <option value="arc">Arco curvo</option>
                      <option value="wave">Onda animada</option>
                      <option value="circle">Circular</option>
                    </select>
                  </label>
                </div>

                {/* Expanded Text FX */}
                <div className="pt-1.5 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <label className="block space-y-0.5 text-[10.5px]">
                    <span className="text-[var(--bc-text-muted)]">Animación tipográfica (Text FX)</span>
                    <select
                      value={selectedClip.textAnimation?.mode ?? 'none'}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          textAnimation: {
                            mode: e.target.value as TextAnimationMode,
                            speed: selectedClip.textAnimation?.speed ?? 1,
                            intensity: selectedClip.textAnimation?.intensity ?? 1,
                          },
                        })
                      }
                      className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="none">Estático</option>
                      <option value="typewriter">Máquina de escribir</option>
                      <option value="word">Palabra por palabra</option>
                      <option value="char">Letra por letra</option>
                      <option value="char-sequence">Secuencia progresiva de caracteres</option>
                      <option value="progressive-fill">Relleno progresivo</option>
                      <option value="stroke-reveal">Revelado de contorno</option>
                      <option value="animated-trace">Trazo luminoso animado</option>
                      <option value="dispersion">Dispersión de caracteres</option>
                      <option value="reconstruction">Reconstrucción de partículas</option>
                      <option value="fragmentation">Fragmentación cinética</option>
                      <option value="bounce-chars">Rebote de letras</option>
                      <option value="scale-chars">Escala de letras</option>
                      <option value="rotate-chars">Rotación de letras</option>
                      <option value="beat-step">Golpe al ritmo (Beat)</option>
                      <option value="flicker">Parpadeo neón</option>
                      <option value="pulse">Pulso</option>
                    </select>
                  </label>
                  {selectedClip.textAnimation && selectedClip.textAnimation.mode !== 'none' && (
                    <CompactSlider
                      label="Velocidad Text FX"
                      value={selectedClip.textAnimation.speed}
                      min={0.2}
                      max={3}
                      step={0.1}
                      onChange={(speed) =>
                        updateClip(selectedClip.id, {
                          textAnimation: { ...selectedClip.textAnimation!, speed },
                        })
                      }
                    />
                  )}
                </div>

                {/* Inline Text Cues Editor (Synced lyric / phrase cues) */}
                <div className="pt-1.5 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-medium text-[var(--bc-text-secondary)]">
                      Frases / Cues sincronizados ({selectedClip.textCues?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const existing = selectedClip.textCues ?? [];
                        const lastEnd = existing.length > 0 ? existing[existing.length - 1].endTicks : 0;
                        const nextEnd = Math.min(selectedClip.durationTicks, lastEnd + secondsToTicks(1.5));
                        updateClip(selectedClip.id, {
                          textCues: [
                            ...existing,
                            {
                              id: createId('cue'),
                              startTicks: lastEnd,
                              endTicks: Math.max(lastEnd + secondsToTicks(0.5), nextEnd),
                              text: `Frase ${existing.length + 1}`,
                            },
                          ],
                        });
                      }}
                      className="h-5 px-1.5 rounded border border-[var(--bc-border)] hover:border-[var(--bc-accent)] text-[10px]"
                    >
                      + Cue
                    </button>
                  </div>
                  {(selectedClip.textCues?.length ?? 0) > 0 && (
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {selectedClip.textCues!.map((cue, idx) => (
                        <div key={cue.id} className="flex items-center gap-1 text-[10px]">
                          <input
                            type="text"
                            value={cue.text}
                            onChange={(e) => {
                              const next = selectedClip.textCues!.map((c, i) =>
                                i === idx ? { ...c, text: e.target.value } : c
                              );
                              updateClip(selectedClip.id, { textCues: next });
                            }}
                            className="flex-1 min-w-0 h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateClip(selectedClip.id, {
                                textCues: selectedClip.textCues!.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)] px-1"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* SHAPE SPECIFIC */}
            {selectedClip.type === 'shape' && (
              <CollapsibleSection
                title="Forma geométrica"
                description="Geometría, redondeo animado y colores"
                icon={<Shapes className="w-3.5 h-3.5" />}
                helpId="shapes-roundness"
                defaultOpen
                animated={
                  hasKeyframes(selectedClip, 'shape.cornerRadiusPx') ||
                  hasKeyframes(selectedClip, 'shape.widthPx') ||
                  hasKeyframes(selectedClip, 'shape.heightPx')
                }
              >
                <label className="block space-y-0.5 text-[11px]">
                  <span className="text-[10px] text-[var(--bc-text-muted)]">Tipo de forma</span>
                  <select
                    value={selectedClip.shapeKind}
                    onChange={(e) => updateClip(selectedClip.id, { shapeKind: e.target.value as ShapeKind })}
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    {SHAPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  <CompactSlider
                    label="Ancho"
                    value={sharedAnimationEngine.evaluateProperty(selectedClip, 'shape.widthPx', localTicks, selectedClip.widthPx)}
                    min={8}
                    max={2400}
                    step={2}
                    onChange={(v) => updateClip(selectedClip.id, { widthPx: v })}
                    rightSlot={<KeyframeButton clip={selectedClip} property="shape.widthPx" currentValue={selectedClip.widthPx} label="Ancho" />}
                  />
                  <CompactSlider
                    label="Alto"
                    value={sharedAnimationEngine.evaluateProperty(selectedClip, 'shape.heightPx', localTicks, selectedClip.heightPx)}
                    min={8}
                    max={2400}
                    step={2}
                    onChange={(v) => updateClip(selectedClip.id, { heightPx: v })}
                    rightSlot={<KeyframeButton clip={selectedClip} property="shape.heightPx" currentValue={selectedClip.heightPx} label="Alto" />}
                  />
                </div>

                {(selectedClip.shapeKind === 'rectangle' || selectedClip.shapeKind === 'rounded-rect') && (
                  <CompactSlider
                    label="Redondeo de esquinas"
                    description="Anímalo con ◇ para pasar de cuadrado a círculo"
                    value={sharedAnimationEngine.evaluateProperty(selectedClip, 'shape.cornerRadiusPx', localTicks, selectedClip.cornerRadiusPx)}
                    min={0}
                    max={300}
                    step={2}
                    unit="px"
                    onChange={(v) => updateClip(selectedClip.id, { cornerRadiusPx: v })}
                    rightSlot={
                      <KeyframeButton
                        clip={selectedClip}
                        property="shape.cornerRadiusPx"
                        currentValue={selectedClip.cornerRadiusPx}
                        label="Redondeo"
                      />
                    }
                  />
                )}

                {(selectedClip.shapeKind === 'polygon' || selectedClip.shapeKind === 'star') && (
                  <CompactSlider
                    label={selectedClip.shapeKind === 'star' ? 'Puntas' : 'Número de lados'}
                    value={selectedClip.polygonSides ?? 5}
                    min={3}
                    max={12}
                    step={1}
                    onChange={(polygonSides) => updateClip(selectedClip.id, { polygonSides })}
                  />
                )}

                {selectedClip.shapeKind === 'arrow' && (
                  <CompactSlider
                    label="Tamaño de punta"
                    value={selectedClip.arrowHeadSize ?? 48}
                    min={16}
                    max={180}
                    step={2}
                    unit="px"
                    onChange={(arrowHeadSize) => updateClip(selectedClip.id, { arrowHeadSize })}
                  />
                )}

                <CompactSlider
                  label="Grosor de borde"
                  value={sharedAnimationEngine.evaluateProperty(selectedClip, 'shape.strokeWidthPx', localTicks, selectedClip.strokeWidthPx)}
                  min={0}
                  max={40}
                  step={1}
                  unit="px"
                  onChange={(v) => updateClip(selectedClip.id, { strokeWidthPx: v })}
                  rightSlot={<KeyframeButton clip={selectedClip} property="shape.strokeWidthPx" currentValue={selectedClip.strokeWidthPx} label="Grosor borde" />}
                />

                <div className="grid grid-cols-2 gap-2 text-[10.5px] text-[var(--bc-text-muted)]">
                  <label className="space-y-0.5">
                    <span>Relleno</span>
                    <input type="color" value={selectedClip.fillColor} onChange={(e) => updateClip(selectedClip.id, { fillColor: e.target.value })} className="w-full h-6 rounded border border-[var(--bc-border)]" />
                  </label>
                  <label className="space-y-0.5">
                    <span>Color borde</span>
                    <input type="color" value={selectedClip.strokeColor} onChange={(e) => updateClip(selectedClip.id, { strokeColor: e.target.value })} className="w-full h-6 rounded border border-[var(--bc-border)]" />
                  </label>
                </div>

                {/* Shape gradient, progressive drawing & morphing */}
                <div className="pt-1.5 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)]">
                    <span>Relleno degradado</span>
                    <div className="flex items-center gap-1.5">
                      {selectedClip.gradientEnabled && (
                        <input
                          type="color"
                          value={selectedClip.gradientColor ?? '#38BDF8'}
                          onChange={(e) => updateClip(selectedClip.id, { gradientColor: e.target.value })}
                          className="w-6 h-5 rounded bg-transparent"
                        />
                      )}
                      <ToggleSwitch
                        checked={Boolean(selectedClip.gradientEnabled)}
                        onChange={(gradientEnabled) => updateClip(selectedClip.id, { gradientEnabled, gradientColor: selectedClip.gradientColor ?? '#38BDF8' })}
                        label="Relleno degradado"
                      />
                    </div>
                  </div>

                  <CompactSlider
                    label="Dibujado progresivo (Trazo)"
                    value={sharedAnimationEngine.evaluateProperty(selectedClip, 'shape.drawProgress', localTicks, selectedClip.drawProgress ?? 1)}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(drawProgress) => updateClip(selectedClip.id, { drawProgress })}
                    rightSlot={<KeyframeButton clip={selectedClip} property="shape.drawProgress" currentValue={selectedClip.drawProgress ?? 1} label="Dibujado" />}
                  />

                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Morph hacia</span>
                      <select
                        value={selectedClip.morphTargetKind ?? ''}
                        onChange={(e) => updateClip(selectedClip.id, { morphTargetKind: (e.target.value || undefined) as ShapeKind | undefined })}
                        className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      >
                        <option value="">Sin morph</option>
                        {SHAPE_OPTIONS.filter((s) => s.id !== selectedClip.shapeKind).map((opt) => (
                          <option key={opt.id} value={opt.id}>{opt.label}</option>
                        ))}
                      </select>
                    </label>
                    {selectedClip.morphTargetKind && (
                      <CompactSlider
                        label="Progreso Morph"
                        value={sharedAnimationEngine.evaluateProperty(selectedClip, 'shape.morphAmount', localTicks, selectedClip.morphAmount ?? 0)}
                        min={0}
                        max={1}
                        step={0.02}
                        onChange={(morphAmount) => updateClip(selectedClip.id, { morphAmount })}
                        rightSlot={<KeyframeButton clip={selectedClip} property="shape.morphAmount" currentValue={selectedClip.morphAmount ?? 0} label="Morph" />}
                      />
                    )}
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* VISUAL TRANSFORM */}
            {isVisual && (
              <CollapsibleSection
                title="Posición, tamaño y mezcla"
                description="Mueve, escala, gira u oculta con opacidad"
                icon={<Move className="w-3.5 h-3.5" />}
                defaultOpen
                modified={
                  selectedClip.transform.x !== 0 ||
                  selectedClip.transform.y !== 0 ||
                  selectedClip.transform.scaleX !== 1 ||
                  selectedClip.transform.scaleY !== 1 ||
                  selectedClip.transform.rotationDeg !== 0 ||
                  selectedClip.opacity !== 1 ||
                  Boolean(selectedClip.transform.flipH || selectedClip.transform.flipV)
                }
                animated={
                  hasKeyframes(selectedClip, 'transform.x') ||
                  hasKeyframes(selectedClip, 'transform.y') ||
                  hasKeyframes(selectedClip, 'transform.scaleX') ||
                  hasKeyframes(selectedClip, 'transform.rotationDeg') ||
                  hasKeyframes(selectedClip, 'opacity')
                }
                onReset={() =>
                  updateClip(
                    selectedClip.id,
                    {
                      opacity: 1,
                      blendMode: 'source-over',
                      transform: {
                        x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0,
                        anchorX: 0.5, anchorY: 0.5, flipH: false, flipV: false,
                        fitMode: 'contain', uniformScale: true,
                      },
                    },
                    'Restablecer transformación'
                  )
                }
              >
                <div className="space-y-1">
                  <span className="text-[10px] text-[var(--bc-text-muted)]">Alineación y encuadre rápido</span>
                  <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, x: 0 } })}
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] font-medium"
                    >
                      Centro X
                    </button>
                    <button
                      type="button"
                      onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, y: 0 } })}
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] font-medium"
                    >
                      Centro Y
                    </button>
                    <button
                      type="button"
                      onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, x: 0, y: 0 } })}
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] font-medium"
                    >
                      Centrar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, {
                          transform: {
                            ...selectedClip.transform,
                            rotationDeg: ((selectedClip.transform.rotationDeg - 90 + 540) % 360) - 180,
                          },
                        })
                      }
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      <span>-90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, {
                          transform: {
                            ...selectedClip.transform,
                            rotationDeg: ((selectedClip.transform.rotationDeg + 90 + 540) % 360) - 180,
                          },
                        })
                      }
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center gap-1"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                      <span>+90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, {
                          transform: { ...selectedClip.transform, scaleX: 1, scaleY: 1 },
                        })
                      }
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] font-mono-tabular"
                    >
                      100%
                    </button>
                  </div>
                </div>

                {isMediaVisual && (
                  <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, fitMode: 'contain', x: 0, y: 0, scaleX: 1, scaleY: 1 } })}
                      className={`h-6 rounded border flex items-center justify-center gap-1 ${
                        (selectedClip.transform.fitMode ?? 'contain') === 'contain' ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]' : 'border-[var(--bc-border)]'
                      }`}
                    >
                      <Minimize2 className="w-2.5 h-2.5" />
                      <span>Ajustar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, fitMode: 'cover', x: 0, y: 0, scaleX: 1, scaleY: 1 } })}
                      className={`h-6 rounded border flex items-center justify-center gap-1 ${
                        selectedClip.transform.fitMode === 'cover' ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]' : 'border-[var(--bc-border)]'
                      }`}
                    >
                      <Maximize2 className="w-2.5 h-2.5" />
                      <span>Rellenar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, fitMode: 'original', x: 0, y: 0, scaleX: 1, scaleY: 1 } })}
                      className={`h-6 rounded border flex items-center justify-center gap-1 ${
                        selectedClip.transform.fitMode === 'original' ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]' : 'border-[var(--bc-border)]'
                      }`}
                    >
                      <span>Original</span>
                    </button>
                  </div>
                )}

                <CompactSlider label="Posición X" value={selectedClip.transform.x} min={-1500} max={1500} step={1} unit="px" modified={selectedClip.transform.x !== 0} onChange={(x) => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, x } })} rightSlot={<KeyframeButton clip={selectedClip} property="transform.x" currentValue={selectedClip.transform.x} label="Posición X" />} />
                <CompactSlider label="Posición Y" value={selectedClip.transform.y} min={-1500} max={1500} step={1} unit="px" modified={selectedClip.transform.y !== 0} onChange={(y) => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, y } })} rightSlot={<KeyframeButton clip={selectedClip} property="transform.y" currentValue={selectedClip.transform.y} label="Posición Y" />} />

                <div className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)]">
                  <span>Mantener proporción al escalar</span>
                  <ToggleSwitch
                    checked={selectedClip.transform.uniformScale ?? true}
                    onChange={(uniformScale) => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, uniformScale } })}
                    label="Escala uniforme"
                  />
                </div>

                <CompactSlider
                  label={(selectedClip.transform.uniformScale ?? true) ? 'Escala' : 'Escala X'}
                  value={selectedClip.transform.scaleX}
                  min={0.05}
                  max={4}
                  step={0.02}
                  modified={selectedClip.transform.scaleX !== 1}
                  onChange={(val) =>
                    updateClip(selectedClip.id, {
                      transform:
                        selectedClip.transform.uniformScale ?? true
                          ? { ...selectedClip.transform, scaleX: val, scaleY: val }
                          : { ...selectedClip.transform, scaleX: val },
                    })
                  }
                  rightSlot={<KeyframeButton clip={selectedClip} property="transform.scaleX" currentValue={selectedClip.transform.scaleX} label="Escala" />}
                />

                {!(selectedClip.transform.uniformScale ?? true) && (
                  <CompactSlider label="Escala Y" value={selectedClip.transform.scaleY} min={0.05} max={4} step={0.02} modified={selectedClip.transform.scaleY !== 1} onChange={(scaleY) => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, scaleY } })} rightSlot={<KeyframeButton clip={selectedClip} property="transform.scaleY" currentValue={selectedClip.transform.scaleY} label="Escala Y" />} />
                )}

                <CompactSlider label="Rotación" value={selectedClip.transform.rotationDeg} min={-180} max={180} step={1} unit="°" modified={selectedClip.transform.rotationDeg !== 0} onChange={(rotationDeg) => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, rotationDeg } })} rightSlot={<KeyframeButton clip={selectedClip} property="transform.rotationDeg" currentValue={selectedClip.transform.rotationDeg} label="Rotación" />} />
                <CompactSlider label="Opacidad" value={selectedClip.opacity} min={0} max={1} step={0.02} modified={selectedClip.opacity !== 1} onChange={(opacity) => updateClip(selectedClip.id, { opacity })} rightSlot={<KeyframeButton clip={selectedClip} property="opacity" currentValue={selectedClip.opacity} label="Opacidad" />} />

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, flipH: !selectedClip.transform.flipH } })}
                    className={`h-7 rounded border text-[11px] flex items-center justify-center gap-1 ${
                      selectedClip.transform.flipH ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]' : 'border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>Voltear H</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, flipV: !selectedClip.transform.flipV } })}
                    className={`h-7 rounded border text-[11px] flex items-center justify-center gap-1 ${
                      selectedClip.transform.flipV ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]' : 'border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]'
                    }`}
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    <span>Voltear V</span>
                  </button>
                </div>

                <label className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                  <span>Modo de fusión</span>
                  <select
                    value={selectedClip.blendMode ?? 'source-over'}
                    onChange={(e) => updateClip(selectedClip.id, { blendMode: e.target.value as GlobalCompositeOperation })}
                    className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                  >
                    <option value="source-over">Normal</option>
                    <option value="multiply">Multiplicar</option>
                    <option value="screen">Pantalla</option>
                    <option value="overlay">Superponer</option>
                    <option value="lighten">Aclarar</option>
                    <option value="darken">Oscurecer</option>
                    <option value="color-dodge">Sobreexponer</option>
                  </select>
                </label>
              </CollapsibleSection>
            )}

            {/* CROP (RECT / FREE / RATIO / LASSO / POLYGON) */}
            {isMediaVisual && (
              <CollapsibleSection
                title="Recorte"
                description="Rectangular, proporción o selección con lazo"
                icon={<Crop className="w-3.5 h-3.5" />}
                helpId="crop-lasso"
                modified={Boolean(
                  selectedClip.transform.crop &&
                    (selectedClip.transform.crop.top > 0 ||
                      selectedClip.transform.crop.bottom > 0 ||
                      selectedClip.transform.crop.left > 0 ||
                      selectedClip.transform.crop.right > 0 ||
                      (selectedClip.transform.crop.lassoPoints?.length ?? 0) >= 3)
                )}
                onReset={() => updateClip(selectedClip.id, { transform: { ...selectedClip.transform, crop: DEFAULT_CROP } })}
              >
                {(() => {
                  const crop = selectedClip.transform.crop ?? DEFAULT_CROP;
                  const updateCropSide = (side: 'top' | 'right' | 'bottom' | 'left', val: number) => {
                    const next = crop.lockAspect
                      ? { ...crop, top: val, right: val, bottom: val, left: val }
                      : { ...crop, [side]: val };
                    updateClip(selectedClip.id, { transform: { ...selectedClip.transform, crop: next } });
                  };
                  return (
                    <>
                      <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                        {([
                          ['rect', 'Rectangular'],
                          ['ratio', 'Proporción'],
                          ['lasso', 'Lazo libre'],
                        ] as ReadonlyArray<[CropMode, string]>).map(([mode, lbl]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              updateClip(selectedClip.id, { transform: { ...selectedClip.transform, crop: { ...crop, mode } } });
                              setPreviewEditMode(mode === 'lasso' ? 'lasso-crop' : 'crop');
                            }}
                            className={`h-6 rounded border font-medium ${
                              (crop.mode ?? 'rect') === mode
                                ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                                : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)]'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>

                      {crop.mode === 'ratio' && (
                        <div className="flex flex-wrap gap-1">
                          {RATIO_PRESETS.map((r) => (
                            <button
                              key={r.label}
                              type="button"
                              onClick={() =>
                                updateClip(selectedClip.id, {
                                  transform: { ...selectedClip.transform, crop: { ...crop, ...r.crop, mode: 'ratio' } },
                                })
                              }
                              className={`h-6 px-2 rounded border text-[10px] ${
                                crop.aspectRatio === r.crop.aspectRatio
                                  ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                                  : 'border-[var(--bc-border)]'
                              }`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {crop.mode === 'lasso' ? (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => setPreviewEditMode('lasso-crop')}
                            className="w-full h-7 rounded text-[11px] font-medium flex items-center justify-center gap-1.5"
                            style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                          >
                            <Lasso className="w-3.5 h-3.5" />
                            <span>Dibujar lazo en el visor</span>
                          </button>
                          <p className="text-[10px] text-[var(--bc-text-muted)]">
                            {(crop.lassoPoints?.length ?? 0) >= 3
                              ? `Polígono activo con ${crop.lassoPoints!.length} puntos.`
                              : 'Haz clic en el visor para marcar los vértices del recorte.'}
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                            <span>Recorte proporcional</span>
                            <ToggleSwitch
                              checked={crop.lockAspect}
                              onChange={(lockAspect) =>
                                updateClip(selectedClip.id, { transform: { ...selectedClip.transform, crop: { ...crop, lockAspect } } })
                              }
                              label="Recorte proporcional"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <CompactSlider label="Arriba" value={crop.top} min={0} max={0.45} step={0.01} onChange={(v) => updateCropSide('top', v)} />
                            <CompactSlider label="Abajo" value={crop.bottom} min={0} max={0.45} step={0.01} onChange={(v) => updateCropSide('bottom', v)} />
                            <CompactSlider label="Izquierda" value={crop.left} min={0} max={0.45} step={0.01} onChange={(v) => updateCropSide('left', v)} />
                            <CompactSlider label="Derecha" value={crop.right} min={0} max={0.45} step={0.01} onChange={(v) => updateCropSide('right', v)} />
                          </div>
                        </>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)] pt-1 border-t border-[var(--bc-border-subtle)]">
                        <span>Invertir recorte (dejar hueco)</span>
                        <ToggleSwitch
                          checked={Boolean(crop.invert)}
                          onChange={(invert) =>
                            updateClip(selectedClip.id, { transform: { ...selectedClip.transform, crop: { ...crop, invert } } })
                          }
                          label="Invertir recorte"
                        />
                      </div>
                    </>
                  );
                })()}
              </CollapsibleSection>
            )}

            {/* CORNER PIN (4-CORNER PERSPECTIVE) */}
            {isMediaVisual && (
              <CollapsibleSection
                title="Perspectiva (4 esquinas)"
                description="Deforma las esquinas para encajar pantallas"
                icon={<Scan className="w-3.5 h-3.5" />}
                helpId="corner-pin"
                toggleChecked={Boolean(selectedClip.transform.cornerPinEnabled)}
                onToggleChange={(enabled) => {
                  updateClip(selectedClip.id, {
                    transform: {
                      ...selectedClip.transform,
                      cornerPinEnabled: enabled,
                      cornerPin: selectedClip.transform.cornerPin ?? DEFAULT_CORNER_PIN,
                    },
                  });
                  if (enabled) setPreviewEditMode('corner-pin');
                  else if (previewEditMode === 'corner-pin') setPreviewEditMode('transform');
                }}
                modified={Boolean(selectedClip.transform.cornerPinEnabled)}
                animated={
                  hasKeyframes(selectedClip, 'cornerPin.tl.x') ||
                  hasKeyframes(selectedClip, 'cornerPin.tr.x') ||
                  hasKeyframes(selectedClip, 'cornerPin.br.x') ||
                  hasKeyframes(selectedClip, 'cornerPin.bl.x')
                }
                onReset={() =>
                  updateClip(selectedClip.id, {
                    transform: { ...selectedClip.transform, cornerPinEnabled: false, cornerPin: DEFAULT_CORNER_PIN },
                  })
                }
              >
                {!selectedClip.transform.cornerPinEnabled ? (
                  <p className="text-[10.5px] text-[var(--bc-text-muted)] leading-snug">
                    Activa el interruptor superior para mover las 4 esquinas (SI, SD, ID, II) y ajustar la perspectiva en el visor.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setPreviewEditMode('corner-pin')}
                      className="w-full h-7 rounded text-[11px] font-medium flex items-center justify-center gap-1.5"
                      style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                    >
                      <Scan className="w-3.5 h-3.5" />
                      <span>Editar esquinas en el visor</span>
                    </button>
                    {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => {
                      const pin = selectedClip.transform.cornerPin ?? DEFAULT_CORNER_PIN;
                      const label = corner === 'tl' ? 'SI (Arriba izq.)' : corner === 'tr' ? 'SD (Arriba der.)' : corner === 'bl' ? 'II (Abajo izq.)' : 'ID (Abajo der.)';
                      return (
                        <div key={corner} className="grid grid-cols-[1fr_54px_20px_54px_20px] items-center gap-1 text-[10px]">
                          <span className="text-[var(--bc-text-muted)] truncate">{label}</span>
                          <input
                            type="number"
                            step={0.02}
                            value={Number(pin[corner][0].toFixed(2))}
                            onChange={(e) =>
                              updateClip(selectedClip.id, {
                                transform: {
                                  ...selectedClip.transform,
                                  cornerPin: { ...pin, [corner]: [Number(e.target.value) || 0, pin[corner][1]] },
                                },
                              })
                            }
                            className="h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                          />
                          <KeyframeButton clip={selectedClip} property={`cornerPin.${corner}.x`} currentValue={pin[corner][0]} label={`${label} X`} />
                          <input
                            type="number"
                            step={0.02}
                            value={Number(pin[corner][1].toFixed(2))}
                            onChange={(e) =>
                              updateClip(selectedClip.id, {
                                transform: {
                                  ...selectedClip.transform,
                                  cornerPin: { ...pin, [corner]: [pin[corner][0], Number(e.target.value) || 0] },
                                },
                              })
                            }
                            className="h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                          />
                          <KeyframeButton clip={selectedClip} property={`cornerPin.${corner}.y`} currentValue={pin[corner][1]} label={`${label} Y`} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </CollapsibleSection>
            )}

            {/* MASKS */}
            {isVisual && (
              <CollapsibleSection
                title="Máscaras"
                description="Muestra u oculta zonas con bordes suaves"
                icon={<Layers className="w-3.5 h-3.5" />}
                helpId="masks"
                badge={(selectedClip.masks?.length ?? 0) > 0 ? `${selectedClip.masks!.length}` : undefined}
                modified={(selectedClip.masks?.length ?? 0) > 0}
                onReset={() => updateClip(selectedClip.id, { masks: [] })}
              >
                <div className="grid grid-cols-4 gap-1 text-[10px]">
                  {([
                    ['rect', 'Rect.'],
                    ['circle', 'Círculo'],
                    ['polygon', 'Políg.'],
                    ['lasso', 'Lazo'],
                  ] as ReadonlyArray<[MaskShapeKind, string]>).map(([kind, lbl]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        const maskId = addMaskToClip(selectedClip.id, kind);
                        if (kind === 'lasso') {
                          setActiveMaskIdForDraw(maskId);
                          setPreviewEditMode('lasso-mask');
                        }
                      }}
                      className="h-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] font-medium"
                    >
                      + {lbl}
                    </button>
                  ))}
                </div>

                {(selectedClip.masks?.length ?? 0) === 0 ? (
                  <p className="text-[10.5px] text-[var(--bc-text-muted)]">
                    Añade una o varias máscaras combinables para aislar sujetos o suavizar bordes.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedClip.masks!.map((mask: ClipMask) => (
                      <div key={mask.id} className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-medium truncate">{mask.name}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <ToggleSwitch
                              checked={mask.enabled}
                              onChange={(enabled) => updateMaskInClip(selectedClip.id, mask.id, { enabled })}
                              label={`Activar ${mask.name}`}
                            />
                            <button
                              type="button"
                              onClick={() => removeMaskFromClip(selectedClip.id, mask.id)}
                              className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {mask.kind === 'lasso' && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMaskIdForDraw(mask.id);
                              setPreviewEditMode('lasso-mask');
                            }}
                            className="w-full h-6 rounded border border-[var(--bc-accent)] text-[10.5px] font-medium flex items-center justify-center gap-1"
                            style={{ color: 'var(--bc-accent-text)' }}
                          >
                            <Lasso className="w-3 h-3" />
                            <span>Dibujar contorno en visor</span>
                          </button>
                        )}

                        <div className="grid grid-cols-2 gap-1.5">
                          <CompactSlider label="Pos. X" value={mask.x} min={-0.5} max={0.5} step={0.01} onChange={(x) => updateMaskInClip(selectedClip.id, mask.id, { x })} rightSlot={<KeyframeButton clip={selectedClip} property={`mask.${mask.id}.x`} currentValue={mask.x} label="Máscara X" />} />
                          <CompactSlider label="Pos. Y" value={mask.y} min={-0.5} max={0.5} step={0.01} onChange={(y) => updateMaskInClip(selectedClip.id, mask.id, { y })} rightSlot={<KeyframeButton clip={selectedClip} property={`mask.${mask.id}.y`} currentValue={mask.y} label="Máscara Y" />} />
                        </div>

                        {mask.kind !== 'lasso' && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <CompactSlider label="Ancho" value={mask.width} min={0.05} max={1.5} step={0.02} onChange={(width) => updateMaskInClip(selectedClip.id, mask.id, { width })} />
                            <CompactSlider label="Alto" value={mask.height} min={0.05} max={1.5} step={0.02} onChange={(height) => updateMaskInClip(selectedClip.id, mask.id, { height })} />
                          </div>
                        )}

                        <CompactSlider label="Difuminado (Feather)" value={mask.featherPx} min={0} max={80} step={1} unit="px" onChange={(featherPx) => updateMaskInClip(selectedClip.id, mask.id, { featherPx })} rightSlot={<KeyframeButton clip={selectedClip} property={`mask.${mask.id}.featherPx`} currentValue={mask.featherPx} label="Difuminado" />} />
                        <CompactSlider label="Expansión" value={mask.expansionPx} min={-80} max={80} step={1} unit="px" onChange={(expansionPx) => updateMaskInClip(selectedClip.id, mask.id, { expansionPx })} rightSlot={<KeyframeButton clip={selectedClip} property={`mask.${mask.id}.expansionPx`} currentValue={mask.expansionPx} label="Expansión" />} />

                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                          <label className="space-y-0.5">
                            <span className="text-[var(--bc-text-muted)]">Operación</span>
                            <select
                              value={mask.mode ?? 'add'}
                              onChange={(e) => updateMaskInClip(selectedClip.id, mask.id, { mode: e.target.value as MaskCombineMode })}
                              className="w-full h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                            >
                              <option value="add">Sumar</option>
                              <option value="subtract">Restar</option>
                              <option value="intersect">Intersectar</option>
                            </select>
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[var(--bc-text-muted)]">Aplicar a</span>
                            <select
                              value={mask.targetEffectId ?? 'clip'}
                              onChange={(e) => updateMaskInClip(selectedClip.id, mask.id, { targetEffectId: e.target.value })}
                              className="w-full h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                            >
                              <option value="clip">Todo el clip</option>
                              {selectedClip.effects.map((fx) => (
                                <option key={fx.id} value={fx.id}>Efecto: {getCatalogItem(fx.effectId)?.name ?? fx.effectId}</option>
                              ))}
                            </select>
                          </label>
                        </div>

                        <div className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)] pt-0.5">
                          <span>Invertir máscara</span>
                          <ToggleSwitch
                            checked={mask.invert}
                            onChange={(invert) => updateMaskInClip(selectedClip.id, mask.id, { invert })}
                            label="Invertir máscara"
                          />
                        </div>

                        {selectedClip.type === 'video' && (
                          <button
                            type="button"
                            disabled={trackingMaskId === mask.id}
                            onClick={() => void handleRunMaskTracking(mask)}
                            className="w-full h-6 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-input)] hover:border-[var(--bc-accent)] text-[10px] font-medium disabled:opacity-45"
                          >
                            {trackingMaskId === mask.id ? 'Rastreando fotogramas…' : 'Rastrear máscara automáticamente'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CollapsibleSection>
            )}

            {/* PAN & ZOOM */}
            {isMediaVisual && (
              <CollapsibleSection
                title="Paneo y zoom"
                description="Movimiento de cámara suave sobre el clip"
                icon={<Maximize2 className="w-3.5 h-3.5" />}
                toggleChecked={Boolean(selectedClip.panZoom?.enabled)}
                onToggleChange={(enabled) => {
                  if (!enabled) {
                    updateClip(selectedClip.id, {
                      panZoom: selectedClip.panZoom ? { ...selectedClip.panZoom, enabled: false } : undefined,
                    });
                  } else {
                    const p = PAN_ZOOM_PRESETS[0];
                    updateClip(selectedClip.id, {
                      panZoom: selectedClip.panZoom
                        ? { ...selectedClip.panZoom, enabled: true }
                        : { enabled: true, preset: p.id, ...p.config },
                    });
                  }
                }}
                modified={Boolean(selectedClip.panZoom?.enabled)}
                onReset={() => updateClip(selectedClip.id, { panZoom: undefined })}
              >
                <label className="block space-y-1 text-[11px]">
                  <span className="text-[var(--bc-text-muted)]">Estilo</span>
                  <select
                    value={selectedClip.panZoom?.enabled ? selectedClip.panZoom.preset : 'none'}
                    onChange={(e) => {
                      const pid = e.target.value as PanZoomPresetId;
                      if (pid === 'none') {
                        updateClip(selectedClip.id, { panZoom: undefined });
                        return;
                      }
                      const preset = PAN_ZOOM_PRESETS.find((p) => p.id === pid);
                      updateClip(selectedClip.id, {
                        panZoom: {
                          enabled: true,
                          preset: pid,
                          ...(preset?.config ?? {
                            startScale: 1, endScale: 1.2, startX: 0, startY: 0, endX: 0, endY: 0, intensity: 1, curve: 'ease-in-out',
                          }),
                        },
                      });
                    }}
                    className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="none">Desactivado</option>
                    {PAN_ZOOM_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                    <option value="custom">Personalizado</option>
                  </select>
                </label>

                {selectedClip.panZoom?.enabled && (
                  <>
                    <div className="grid grid-cols-2 gap-1.5">
                      <CompactSlider label="Escala ini." value={selectedClip.panZoom.startScale} min={0.5} max={2.5} step={0.02} onChange={(startScale) => updateClip(selectedClip.id, { panZoom: { ...selectedClip.panZoom!, preset: 'custom', startScale } })} />
                      <CompactSlider label="Escala fin." value={selectedClip.panZoom.endScale} min={0.5} max={2.5} step={0.02} onChange={(endScale) => updateClip(selectedClip.id, { panZoom: { ...selectedClip.panZoom!, preset: 'custom', endScale } })} />
                    </div>
                    <CompactSlider label="Intensidad" value={selectedClip.panZoom.intensity} min={0} max={2} step={0.05} onChange={(intensity) => updateClip(selectedClip.id, { panZoom: { ...selectedClip.panZoom!, intensity } })} />
                    <label className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                      <span>Curva</span>
                      <select
                        value={selectedClip.panZoom.curve}
                        onChange={(e) => updateClip(selectedClip.id, { panZoom: { ...selectedClip.panZoom!, curve: e.target.value as TransitionCurve } })}
                        className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      >
                        {CURVE_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </CollapsibleSection>
            )}

            {/* KEYFRAMES & CURVES */}
            <CollapsibleSection
              title="Keyframes y curvas"
              description="Anima cualquier propiedad en el tiempo"
              icon={<Activity className="w-3.5 h-3.5" />}
              helpId="keyframes"
              animated={selectedClip.animations.length > 0}
              badge={selectedClip.animations.reduce((a, t) => a + t.keyframes.length, 0) > 0 ? `${selectedClip.animations.reduce((a, t) => a + t.keyframes.length, 0)}` : undefined}
              onReset={() => updateClip(selectedClip.id, { animations: [] }, 'Limpiar keyframes')}
            >
              <KeyframeManagerPanel clip={selectedClip} />
            </CollapsibleSection>

            {/* IN / OUT / LOOP MOTION ANIMATIONS */}
            {isVisual && (
              <CollapsibleSection
                title="Animaciones rápidas"
                description="Entrada, salida y movimiento en bucle"
                icon={<Wand2 className="w-3.5 h-3.5" />}
                modified={Boolean(
                  selectedClip.motionAnimations?.in?.enabled ||
                  selectedClip.motionAnimations?.out?.enabled ||
                  selectedClip.motionAnimations?.loop?.enabled
                )}
                onReset={() => updateClip(selectedClip.id, { motionAnimations: undefined })}
              >
                {(['in', 'out', 'loop'] as const).map((slot) => {
                  const slotLabel = slot === 'in' ? 'Entrada' : slot === 'out' ? 'Salida' : 'General (Bucle)';
                  const cfg = selectedClip.motionAnimations?.[slot] ?? DEFAULT_MOTION;
                  const patchSlot = (p: Partial<MotionAnimationConfig>) =>
                    updateClip(selectedClip.id, {
                      motionAnimations: {
                        ...selectedClip.motionAnimations,
                        [slot]: { ...cfg, ...p },
                      },
                    });

                  return (
                    <div key={slot} className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{slotLabel}</span>
                        <select
                          value={cfg.enabled ? cfg.preset : 'none'}
                          onChange={(e) => {
                            const preset = e.target.value as MotionPresetId;
                            patchSlot({ enabled: preset !== 'none', preset });
                          }}
                          className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10.5px]"
                        >
                          {MOTION_PRESETS.filter((m) =>
                            slot === 'loop'
                              ? ['none', 'pulse', 'float', 'swing', 'shake', 'orbit', 'rotate', 'fade'].includes(m.id)
                              : !['pulse', 'float', 'swing', 'shake', 'orbit'].includes(m.id)
                          ).map((m) => (
                            <option key={m.id} value={m.id}>{m.label}</option>
                          ))}
                        </select>
                      </div>
                      {cfg.enabled && cfg.preset !== 'none' && (
                        <div className="space-y-1.5 pt-1">
                          <div className="grid grid-cols-2 gap-1.5">
                            <CompactSlider label={slot === 'loop' ? 'Periodo (s)' : 'Duración (s)'} value={cfg.durationSec} min={0.1} max={5} step={0.1} onChange={(durationSec) => patchSlot({ durationSec })} />
                            <CompactSlider label="Intensidad" value={cfg.intensity} min={0.1} max={2} step={0.05} onChange={(intensity) => patchSlot({ intensity })} />
                          </div>
                          {slot !== 'loop' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={cfg.direction}
                                onChange={(e) => patchSlot({ direction: e.target.value as TransitionDirection })}
                                className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10.5px]"
                              >
                                <option value="left">Desde izq.</option>
                                <option value="right">Desde der.</option>
                                <option value="up">Desde arriba</option>
                                <option value="down">Desde abajo</option>
                                <option value="center">Centro</option>
                              </select>
                              <select
                                value={cfg.curve}
                                onChange={(e) => patchSlot({ curve: e.target.value as TransitionCurve })}
                                className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10.5px]"
                              >
                                {CURVE_OPTIONS.map((c) => (
                                  <option key={c.value} value={c.value}>{c.label}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                <p className="text-[10px] text-[var(--bc-text-muted)] leading-snug">
                  Se combinan de forma aditiva con tus keyframes sin sobrescribirlos.
                </p>
              </CollapsibleSection>
            )}

            {/* VISUAL EFFECTS STACK */}
            {isVisual && (
              <CollapsibleSection
                title="Efectos visuales y filtros"
                description="Color, croma, contorno, sombra y brillo"
                icon={<Palette className="w-3.5 h-3.5" />}
                helpId="chroma-key"
                badge={`${selectedClip.effects.length}`}
                modified={selectedClip.effects.length > 0}
                onReset={() => updateClip(selectedClip.id, { effects: [] }, 'Quitar efectos')}
              >
                <div className="flex gap-1.5">
                  <select
                    value={quickEffectId}
                    onChange={(e) => setQuickEffectId(e.target.value)}
                    className="flex-1 min-w-0 h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                  >
                    <option value="">Añadir efecto o filtro…</option>
                    {EFFECT_CATEGORIES.filter((c) => c.id !== 'transition' && c.id !== 'audio').map((cat) => (
                      <optgroup key={cat.id} label={cat.label}>
                        {EFFECTS_CATALOG.filter((e) => e.kind === 'effect' && e.category === cat.id && e.implemented).map((fx) => (
                          <option key={fx.id} value={fx.id}>{fx.name}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!quickEffectId}
                    onClick={() => {
                      if (quickEffectId) {
                        applyEffectToClip(selectedClip.id, quickEffectId);
                        setQuickEffectId('');
                      }
                    }}
                    className="h-7 px-2 rounded disabled:opacity-40"
                    style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {selectedClip.effects.length === 0 ? (
                  <p className="text-[11px] text-[var(--bc-text-muted)]">
                    Añade correcciones de color, filtros, contorno (alfa o marco), chroma key, sombra o brillo.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedClip.effects.map((fx) => {
                      const def = getCatalogItem(fx.effectId);
                      return (
                        <div
                          key={fx.id}
                          onClick={() => setSelection({ kind: 'effect', clipId: selectedClip.id, effectId: fx.id })}
                          className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-2"
                          style={activeEffectInstance?.id === fx.id ? { borderColor: 'var(--bc-accent)' } : undefined}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="font-medium truncate">{def?.name ?? fx.effectId}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <ToggleSwitch
                                checked={fx.enabled}
                                onChange={() => toggleEffectEnabled(selectedClip.id, fx.id)}
                                label={`Activar ${def?.name ?? fx.effectId}`}
                              />
                              <button type="button" onClick={(e) => { e.stopPropagation(); removeEffectFromClip(selectedClip.id, fx.id); }} className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {fx.enabled && def?.params.map((param) => {
                            const val = fx.parameters[param.key] ?? param.defaultValue;
                            if (param.type === 'select') {
                              return (
                                <label key={param.key} className="block space-y-0.5 text-[10.5px] text-[var(--bc-text-muted)]">
                                  <span>{param.label}</span>
                                  <select
                                    value={String(val)}
                                    onChange={(e) => updateEffectParameter(selectedClip.id, fx.id, param.key, e.target.value)}
                                    className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                                  >
                                    {param.options?.map((opt) => (
                                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                  </select>
                                </label>
                              );
                            }
                            if (param.type === 'color') {
                              return (
                                <label key={param.key} className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)]">
                                  <span>{param.label}</span>
                                  <input
                                    type="color"
                                    value={String(val)}
                                    onChange={(e) => updateEffectParameter(selectedClip.id, fx.id, param.key, e.target.value)}
                                    className="h-6 w-8 rounded border border-[var(--bc-border)]"
                                  />
                                </label>
                              );
                            }
                            if (param.type === 'boolean') {
                              return (
                                <div key={param.key} className="flex items-center justify-between text-[10.5px] text-[var(--bc-text-muted)]">
                                  <span>{param.label}</span>
                                  <ToggleSwitch
                                    checked={Boolean(val)}
                                    onChange={(checked) => updateEffectParameter(selectedClip.id, fx.id, param.key, checked)}
                                    label={param.label}
                                  />
                                </div>
                              );
                            }
                            return (
                              <CompactSlider
                                key={param.key}
                                label={param.label}
                                value={Number(val)}
                                min={param.min ?? 0}
                                max={param.max ?? 1}
                                step={param.step ?? 0.01}
                                unit={param.unit}
                                onChange={(num) => updateEffectParameter(selectedClip.id, fx.id, param.key, num)}
                                rightSlot={
                                  param.animatable ? (
                                    <KeyframeButton
                                      clip={selectedClip}
                                      property={`effect.${fx.id}.${param.key}`}
                                      currentValue={Number(val)}
                                      label={param.label}
                                    />
                                  ) : undefined
                                }
                              />
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}

                {selectedClip.effects.length > 0 && (
                  <div className="pt-2 border-t border-[var(--bc-border-subtle)]">
                    <EffectsStackSection
                      title="Orden y cadenas de presets"
                      effects={selectedClip.effects}
                      masks={selectedClip.masks}
                      onChangeEffects={(next) => updateClip(selectedClip.id, { effects: [...next] })}
                      onAssignMaskEffect={(maskId, targetEffectId) => updateMaskInClip(selectedClip.id, maskId, { targetEffectId })}
                    />
                  </div>
                )}

                {selectedClip.type === 'image' && (
                  <div className="pt-2 border-t border-[var(--bc-border-subtle)] space-y-2 text-[10.5px]">
                    <div className="flex items-center gap-1.5 font-medium text-[var(--bc-text-secondary)]">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--bc-accent-text)' }} />
                      <span>Super Resolution</span>
                    </div>
                    <p className="text-[10px] text-[var(--bc-text-muted)] leading-snug">
                      {superResCaps.requirementsNote}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={upscaleFactor}
                        onChange={(e) => setUpscaleFactor(Number(e.target.value) as 2 | 3 | 4)}
                        className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      >
                        <option value={2}>2× Escalado</option>
                        <option value={3}>3× Escalado</option>
                        <option value={4}>4× Escalado</option>
                      </select>
                      <button
                        type="button"
                        disabled={upscaleBusy}
                        onClick={() => void handleRunUpscale()}
                        className="h-6 px-2 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-40"
                      >
                        {upscaleBusy ? 'Ampliando…' : 'Ampliar copia'}
                      </button>
                    </div>
                    <CompactSlider label="Enfoque (Unsharp)" value={upscaleSharpen} min={0} max={1} step={0.05} onChange={setUpscaleSharpen} />
                  </div>
                )}
              </CollapsibleSection>
            )}

            {/* AUDIO-REACTIVE ANIMATION BINDINGS */}
            {isVisual && (
              <CollapsibleSection
                title="Reacción al audio"
                description="Conecta graves, agudos o beats a escala, rotación o brillo"
                icon={<Activity className="w-3.5 h-3.5" />}
                badge={(selectedClip.audioReactive?.bindings.length ?? 0) > 0 ? `${selectedClip.audioReactive!.bindings.length}` : undefined}
                modified={Boolean(selectedClip.audioReactive?.enabled)}
              >
                <AudioReactiveSection clip={selectedClip} />
              </CollapsibleSection>
            )}

            {/* TRANSITIONS */}
            {isVisual && (
              <CollapsibleSection
                title="Transiciones"
                description="Entrada y salida suave entre clips"
                icon={<Layers className="w-3.5 h-3.5" />}
                helpId="transitions"
                badge={`${selectedClip.transitions.length}`}
                modified={selectedClip.transitions.length > 0}
                onReset={() => updateClip(selectedClip.id, { transitions: [] })}
              >
                <div className="flex gap-1 text-[10.5px]">
                  <select
                    value={quickTransitionId}
                    onChange={(e) => setQuickTransitionId(e.target.value)}
                    className="flex-1 min-w-0 h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    {EFFECTS_CATALOG.filter((e) => e.kind === 'transition').map((tr) => (
                      <option key={tr.id} value={tr.id}>{tr.subcategory ? `${tr.subcategory}: ` : ''}{tr.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => applyTransitionToClip(selectedClip.id, quickTransitionId, 'in')}
                    className="h-7 px-2 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)]"
                  >
                    In
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTransitionToClip(selectedClip.id, quickTransitionId, 'out')}
                    className="h-7 px-2 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)]"
                  >
                    Out
                  </button>
                </div>

                {selectedClip.transitions.map((tr) => {
                  const def = getCatalogItem(tr.transitionId);
                  return (
                    <div key={tr.id} className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {def?.name ?? tr.transitionId} ({tr.placement === 'in' ? 'Entrada' : 'Salida'})
                        </span>
                        <button type="button" onClick={() => removeTransitionFromClip(selectedClip.id, tr.id)} className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <CompactSlider label="Duración" value={ticksToSeconds(tr.durationTicks)} min={0.1} max={5} step={0.1} unit="s" onChange={(sec) => updateTransitionDuration(selectedClip.id, tr.id, sec)} />
                      <CompactSlider label="Intensidad" value={tr.intensity ?? 1} min={0.2} max={2} step={0.05} onChange={(intensity) => updateTransitionConfig(selectedClip.id, tr.id, { intensity })} />
                      <div className="grid grid-cols-2 gap-1.5">
                        <CompactSlider label="Velocidad" value={tr.speed ?? 1} min={0.25} max={3} step={0.05} onChange={(speed) => updateTransitionConfig(selectedClip.id, tr.id, { speed })} />
                        <CompactSlider label="Escala" value={tr.scale ?? 1} min={0.2} max={2.5} step={0.05} onChange={(scale) => updateTransitionConfig(selectedClip.id, tr.id, { scale })} />
                        <CompactSlider label="Rotación" value={tr.rotationDeg ?? 0} min={-360} max={360} step={5} unit="°" onChange={(rotationDeg) => updateTransitionConfig(selectedClip.id, tr.id, { rotationDeg })} />
                        <CompactSlider label="Desenfoque" value={tr.blurPx ?? 0} min={0} max={48} step={1} unit="px" onChange={(blurPx) => updateTransitionConfig(selectedClip.id, tr.id, { blurPx })} />
                        <CompactSlider label="Distorsión" value={tr.distortion ?? 0} min={0} max={2} step={0.05} onChange={(distortion) => updateTransitionConfig(selectedClip.id, tr.id, { distortion })} />
                        <CompactSlider label="Elementos" value={tr.elementCount ?? 12} min={4} max={80} step={1} onChange={(elementCount) => updateTransitionConfig(selectedClip.id, tr.id, { elementCount })} />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 items-center text-[10.5px]">
                        <select
                          value={tr.direction ?? 'left'}
                          onChange={(e) => updateTransitionConfig(selectedClip.id, tr.id, { direction: e.target.value as TransitionDirection })}
                          className="h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                        >
                          <option value="left">Izquierda</option>
                          <option value="right">Derecha</option>
                          <option value="up">Arriba</option>
                          <option value="down">Abajo</option>
                          <option value="center">Centro</option>
                        </select>
                        <select
                          value={tr.curve ?? 'ease-in-out'}
                          onChange={(e) => updateTransitionConfig(selectedClip.id, tr.id, { curve: e.target.value as TransitionCurve })}
                          className="h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                        >
                          {CURVE_OPTIONS.map((c) => (
                            <option key={c.value} value={c.value}>{c.label}</option>
                          ))}
                        </select>
                        <input
                          type="color"
                          title="Color de acento de transición"
                          value={tr.color ?? '#FFFFFF'}
                          onChange={(e) => updateTransitionConfig(selectedClip.id, tr.id, { color: e.target.value })}
                          className="w-full h-6 rounded border border-[var(--bc-border)] bg-transparent"
                        />
                      </div>
                      <div className="flex items-center gap-1 pt-1 border-t border-[var(--bc-border-subtle)]">
                        <input
                          type="text"
                          value={transitionPresetName}
                          onChange={(e) => setTransitionPresetName(e.target.value)}
                          placeholder="Guardar como preset…"
                          className="flex-1 min-w-0 h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTransitionPreset(tr)}
                          className="h-6 px-2 rounded border border-[var(--bc-border-strong)] hover:border-[var(--bc-accent)] text-[10px] flex items-center gap-1"
                        >
                          <Save className="w-3 h-3" />
                          <span>Preset</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </CollapsibleSection>
            )}

            {/* AUDIO FULL DSP INSPECTOR */}
            {hasAudio && (
              <CollapsibleSection
                title="Audio, EQ y efectos de voz"
                description="Volumen, pitch, ecualizador y reducción de ruido"
                icon={<Volume2 className="w-3.5 h-3.5" />}
                helpId="audio-dsp"
                defaultOpen={selectedClip.type === 'audio'}
                modified={
                  selectedClip.audio.gainDb !== 0 ||
                  Boolean(selectedClip.audio.eqEnabled) ||
                  (selectedClip.audio.pitchSemitones ?? 0) !== 0 ||
                  (selectedClip.audio.reverbMix ?? 0) > 0 ||
                  (selectedClip.audio.noiseReduction ?? 0) > 0 ||
                  (selectedClip.audio.voiceChangerPreset && selectedClip.audio.voiceChangerPreset !== 'none')
                }
                onReset={() =>
                  updateClip(selectedClip.id, {
                    audio: {
                      gainDb: 0, pan: 0, muted: false, volume: 1, balance: 0, invertChannels: false,
                      fadeInSec: 0, fadeOutSec: 0, normalize: false, pitchSemitones: 0, preservePitch: true,
                      eqBands: [0, 0, 0, 0, 0], eqEnabled: false, eqPreset: 'flat',
                      reverbMix: 0, delayMs: 0, echoMix: 0, compressionThresholdDb: -18, compressionRatio: 1,
                      limiterDb: 0, distortionAmount: 0, lowCutHz: 20, highCutHz: 20000, noiseReduction: 0,
                      voiceChangerPreset: 'none',
                    },
                  })
                }
              >
                <CompactSlider
                  label="Ganancia (dB)"
                  value={selectedClip.audio.gainDb}
                  min={-24}
                  max={12}
                  step={0.5}
                  unit="dB"
                  onChange={(gainDb) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, gainDb } })}
                  rightSlot={<KeyframeButton clip={selectedClip} property="audio.gainDb" currentValue={selectedClip.audio.gainDb} label="Volumen" />}
                />
                <CompactSlider label="Paneo / Balance" value={selectedClip.audio.pan} min={-1} max={1} step={0.05} onChange={(pan) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, pan } })} />
                <div className="grid grid-cols-2 gap-1.5">
                  <CompactSlider label="Fade In (s)" value={selectedClip.audio.fadeInSec ?? 0} min={0} max={5} step={0.1} onChange={(fadeInSec) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, fadeInSec } })} />
                  <CompactSlider label="Fade Out (s)" value={selectedClip.audio.fadeOutSec ?? 0} min={0} max={5} step={0.1} onChange={(fadeOutSec) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, fadeOutSec } })} />
                </div>

                <div className="space-y-1.5 text-[10.5px] text-[var(--bc-text-muted)]">
                  <div className="flex items-center justify-between">
                    <span>Silenciar audio</span>
                    <ToggleSwitch checked={Boolean(selectedClip.audio.muted)} onChange={(muted) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, muted } })} label="Silenciar audio" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Normalizar volumen</span>
                    <ToggleSwitch checked={Boolean(selectedClip.audio.normalize)} onChange={(normalize) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, normalize } })} label="Normalizar" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Invertir canales L/R</span>
                    <ToggleSwitch checked={Boolean(selectedClip.audio.invertChannels)} onChange={(invertChannels) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, invertChannels } })} label="Invertir canales" />
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--bc-border-subtle)] space-y-2">
                  <CompactSlider label="Pitch (semitonos)" value={selectedClip.audio.pitchSemitones ?? 0} min={-12} max={12} step={0.5} unit="st" onChange={(pitchSemitones) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, pitchSemitones } })} />
                  <label className="block space-y-1 text-[10.5px]">
                    <span className="text-[var(--bc-text-muted)]">Cambiador de voz</span>
                    <select
                      value={selectedClip.audio.voiceChangerPreset ?? 'none'}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          audio: { ...selectedClip.audio, voiceChangerPreset: e.target.value as VoiceChangerPreset },
                        })
                      }
                      className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      {VOICE_CHANGER_PRESETS.map((v) => (
                        <option key={v.id} value={v.id}>{v.label}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="pt-2 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium">Ecualizador 5 bandas</span>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={selectedClip.audio.eqPreset ?? 'flat'}
                        onChange={(e) => {
                          const p = EQ_PRESETS.find((x) => x.id === e.target.value);
                          if (p) {
                            updateClip(selectedClip.id, {
                              audio: { ...selectedClip.audio, eqEnabled: true, eqPreset: p.id, eqBands: [...p.bands] },
                            });
                          }
                        }}
                        className="h-5 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10px]"
                      >
                        {EQ_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                      <ToggleSwitch
                        checked={Boolean(selectedClip.audio.eqEnabled)}
                        onChange={(eqEnabled) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, eqEnabled } })}
                        label="Activar ecualizador"
                      />
                    </div>
                  </div>
                  {selectedClip.audio.eqEnabled && (
                    <div className="space-y-1">
                      {EQ_LABELS.map((lbl, idx) => {
                        const bands = selectedClip.audio.eqBands ?? [0, 0, 0, 0, 0];
                        return (
                          <CompactSlider
                            key={lbl}
                            label={lbl}
                            value={bands[idx] ?? 0}
                            min={-12}
                            max={12}
                            step={0.5}
                            unit="dB"
                            onChange={(val) => {
                              const next = [...bands];
                              next[idx] = val;
                              updateClip(selectedClip.id, { audio: { ...selectedClip.audio, eqBands: next, eqPreset: 'custom' } });
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[var(--bc-border-subtle)] space-y-1.5">
                  <CompactSlider label="Reducción de ruido" value={selectedClip.audio.noiseReduction ?? 0} min={0} max={1} step={0.05} onChange={(noiseReduction) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, noiseReduction } })} />
                  <CompactSlider label="Reverb" value={selectedClip.audio.reverbMix ?? 0} min={0} max={1} step={0.02} onChange={(reverbMix) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, reverbMix } })} />
                  <div className="grid grid-cols-2 gap-1.5">
                    <CompactSlider label="Delay (ms)" value={selectedClip.audio.delayMs ?? 0} min={0} max={1000} step={10} onChange={(delayMs) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, delayMs } })} />
                    <CompactSlider label="Eco (mezcla)" value={selectedClip.audio.echoMix ?? 0} min={0} max={1} step={0.02} onChange={(echoMix) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, echoMix } })} />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <CompactSlider label="Compresión" value={selectedClip.audio.compressionRatio ?? 1} min={1} max={20} step={0.5} onChange={(compressionRatio) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, compressionRatio } })} />
                    <CompactSlider label="Limitador dB" value={selectedClip.audio.limiterDb ?? 0} min={-24} max={0} step={0.5} onChange={(limiterDb) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, limiterDb } })} />
                  </div>
                  <CompactSlider label="Distorsión" value={selectedClip.audio.distortionAmount ?? 0} min={0} max={100} step={1} onChange={(distortionAmount) => updateClip(selectedClip.id, { audio: { ...selectedClip.audio, distortionAmount } })} />
                </div>

                <button
                  type="button"
                  onClick={() => addCaptionLayer('clip', selectedClip.id)}
                  className="w-full h-7 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11px] font-medium"
                >
                  + Subtítulos para este clip
                </button>
              </CollapsibleSection>
            )}

            {/* UNIVERSAL PLUGINS */}
            <CollapsibleSection
              title="Complementos"
              description="Módulos extra instalados en este clip"
              icon={<Sparkles className="w-3.5 h-3.5" />}
              badge={(selectedClip.plugins?.length ?? 0) > 0 ? `${selectedClip.plugins!.length}` : undefined}
              modified={(selectedClip.plugins?.length ?? 0) > 0}
            >
              <PluginSection clip={selectedClip} />
            </CollapsibleSection>
          </>
        )}
      </div>

      {/* Hidden custom font file input */}
      <input
        ref={customFontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleCustomFontUpload(f);
          e.target.value = '';
        }}
      />

      {/* Hidden thumbnail file input */}
      <input
        ref={thumbInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleThumbUpload(f);
          e.target.value = '';
        }}
      />
    </aside>
  );
}
