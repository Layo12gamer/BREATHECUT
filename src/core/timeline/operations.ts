import type { MediaReference } from '../../types/media';
import type { ProjectBackgroundConfig } from '../../types/project';
import type { FrameRate, Tick } from '../../types/time';
import { TICKS_PER_SECOND } from '../../types/time';
import type {
  AdjustmentTimelineItem,
  AudioTimelineItem,
  BackgroundTimelineItem,
  CameraTimelineItem,
  CaptionSegment,
  CaptionTimelineItem,
  ChartDatum,
  ChartKind,
  ChartTimelineItem,
  CompositionTimelineItem,
  EffectInstance,
  ImageTimelineItem,
  ParticlePreset,
  ParticleTimelineItem,
  ShapeKind,
  ShapeTimelineItem,
  TextTimelineItem,
  TimelineItem,
  TimelineSection,
  TimelineState,
  TimelineTrack,
  TrackKind,
  TransitionRef,
  VideoTimelineItem,
  VisualizerStyle,
  VisualizerTimelineItem,
} from '../../types/timeline';
import { createId } from '../../utils/id';
import { DEFAULT_PROJECT_BACKGROUND, describeProjectBackground } from '../project/backgrounds';
import { DEFAULT_TRACK_COLOR } from '../project/defaults';
import { frameToTicks, snapTicksToFrame } from './timebase';

const DEFAULT_IMAGE_DURATION_TICKS = 5 * TICKS_PER_SECOND;
const DEFAULT_UNKNOWN_DURATION_TICKS = 5 * TICKS_PER_SECOND;
const MIN_CLIP_FRAMES = 1;

const TRACK_PREFIX: Record<TrackKind, string> = {
  video: 'V',
  audio: 'A',
  image: 'IMG',
  text: 'T',
  shape: 'F',
  chart: 'GR',
  caption: 'SUB',
  layer: 'L',
  adjustment: 'AJ',
  particle: 'PT',
  camera: 'CAM',
  composition: 'C',
};

export function createTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  kind: TrackKind,
  options?: { customName?: string; color?: string; parentTrackId?: string | null; category?: string }
): TimelineTrack {
  const sameKindCount = tracks.filter((t) => t.kind === kind).length;
  return {
    id: createId('trk'),
    name: options?.customName ?? `${TRACK_PREFIX[kind]}${sameKindCount + 1}`,
    kind,
    order: tracks.length,
    heightPx: kind === 'audio' ? 56 : kind === 'text' || kind === 'shape' ? 46 : 62,
    muted: false,
    hidden: false,
    locked: false,
    color: options?.color ?? DEFAULT_TRACK_COLOR[kind],
    volume: 1,
    parentTrackId: options?.parentTrackId ?? null,
    category: kind === 'audio' ? (options?.category ?? 'General') : undefined,
    collapsed: false,
  };
}

export function addTimelineTrack(
  timeline: TimelineState,
  kind: TrackKind,
  customName?: string
): TimelineState {
  const newTrack = createTrack(timeline.tracks, kind, { customName });
  const nextTracks =
    kind === 'audio' ? [...timeline.tracks, newTrack] : [newTrack, ...timeline.tracks];
  return {
    ...timeline,
    tracks: nextTracks.map((t, index) => ({ ...t, order: index })),
  };
}

export function reorderTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  trackId: string,
  direction: 'up' | 'down'
): TimelineTrack[] {
  const sorted = [...tracks].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((t) => t.id === trackId);
  if (idx < 0) return sorted;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return sorted;
  const copy = [...sorted];
  [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
  return copy.map((t, order) => ({ ...t, order }));
}

export function findCompatibleTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  mediaType: MediaReference['type']
): TimelineTrack | null {
  const sorted = [...tracks].sort((a, b) => a.order - b.order);
  if (mediaType === 'audio') {
    return sorted.find((t) => t.kind === 'audio' && !t.locked) ?? null;
  }
  if (mediaType === 'image') {
    return (
      sorted.find((t) => t.kind === 'image' && !t.locked) ??
      sorted.find((t) => t.kind === 'layer' && !t.locked) ??
      sorted.find((t) => t.kind === 'video' && !t.locked) ??
      null
    );
  }
  return (
    sorted.find((t) => t.kind === 'video' && !t.locked) ??
    sorted.find((t) => t.kind === 'composition' && !t.locked) ??
    null
  );
}

export function createClipFromMedia(params: {
  media: MediaReference;
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  defaultImageDurationSec?: number;
}): VideoTimelineItem | AudioTimelineItem | ImageTimelineItem {
  const { media, trackId, layerOrder, frameRate, defaultImageDurationSec } = params;
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, frameRate));
  const imgDuration = defaultImageDurationSec
    ? Math.round(defaultImageDurationSec * TICKS_PER_SECOND)
    : DEFAULT_IMAGE_DURATION_TICKS;
  const rawDuration =
    media.type === 'image'
      ? imgDuration
      : media.durationTicks && media.durationTicks > 0
        ? media.durationTicks
        : DEFAULT_UNKNOWN_DURATION_TICKS;
  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const durationTicks = Math.max(minDuration, snapTicksToFrame(rawDuration, frameRate));

  const base = {
    id: createId('clip'),
    trackId,
    name: media.displayName,
    sourceMediaId: media.id,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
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
    },
    opacity: 1,
    layerOrder,
    audio: { gainDb: 0, pan: 0, muted: false },
    effects: [],
    transitions: [],
    animations: [],
  };

  if (media.type === 'audio') return { ...base, type: 'audio' };
  if (media.type === 'image') return { ...base, type: 'image' };
  return { ...base, type: 'video' };
}

export function createAudioClip(params: {
  media: MediaReference;
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
}): AudioTimelineItem {
  const clip = createClipFromMedia(params);
  return { ...clip, type: 'audio', audio: { ...clip.audio, muted: false } };
}

export function createImageClip(params: {
  media: MediaReference;
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  durationTicks?: Tick;
}): ImageTimelineItem {
  const clip = createClipFromMedia(params);
  const dur = params.durationTicks && params.durationTicks > 0 ? params.durationTicks : clip.durationTicks;
  return { ...clip, type: 'image', durationTicks: dur, sourceOutTicks: dur };
}

export function createVideoClip(params: {
  media: MediaReference;
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
}): VideoTimelineItem {
  const clip = createClipFromMedia(params);
  return { ...clip, type: 'video' };
}

export function createTextLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  textContent?: string;
  text?: string;
  color?: string;
  durationSec?: number;
}): TextTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.round((params.durationSec ?? 4) * TICKS_PER_SECOND);
  const resolvedText = params.textContent ?? params.text ?? 'Nuevo título';
  return {
    id: createId('clip'),
    type: 'text',
    trackId: params.trackId,
    name: resolvedText.slice(0, 28) || 'Título',
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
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
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    textContent: resolvedText,
    fontFamily: 'Manrope',
    fontSizePx: 84,
    fillColor: params.color ?? '#FFFFFF',
    backgroundColor: '',
    align: 'center',
  };
}

export function createShapeLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  shapeKind: ShapeKind;
  name?: string;
  durationSec?: number;
}): ShapeTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.round((params.durationSec ?? 4) * TICKS_PER_SECOND);
  return {
    id: createId('clip'),
    type: 'shape',
    trackId: params.trackId,
    name: params.name ?? (params.shapeKind === 'ellipse' ? 'Círculo' : params.shapeKind === 'line' ? 'Línea' : 'Rectángulo'),
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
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
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    shapeKind: params.shapeKind,
    widthPx: params.shapeKind === 'line' ? 520 : 320,
    heightPx: params.shapeKind === 'line' ? 8 : 200,
    fillColor: '#3B82F6',
    strokeColor: '#FFFFFF',
    strokeWidthPx: params.shapeKind === 'arrow' ? 8 : 0,
    cornerRadiusPx: params.shapeKind === 'rounded-rect' ? 28 : 0,
    polygonSides: params.shapeKind === 'polygon' ? 6 : params.shapeKind === 'star' ? 5 : 3,
    arrowHeadSize: 36,
    customPoints:
      params.shapeKind === 'custom-path'
        ? [
            [-0.4, -0.2],
            [0.0, -0.45],
            [0.42, -0.15],
            [0.25, 0.4],
            [-0.3, 0.35],
          ]
        : undefined,
  };
}

export function createChartLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  chartKind: ChartKind;
  title?: string;
  data?: ReadonlyArray<ChartDatum>;
}): ChartTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = DEFAULT_IMAGE_DURATION_TICKS;
  const defaultData: ChartDatum[] = [
    { id: createId('cd'), label: 'Ene', value: 42, comparisonValue: 30, color: '#6D28D9' },
    { id: createId('cd'), label: 'Feb', value: 68, comparisonValue: 52, color: '#3B82F6' },
    { id: createId('cd'), label: 'Mar', value: 84, comparisonValue: 61, color: '#14B8A6' },
    { id: createId('cd'), label: 'Abr', value: 95, comparisonValue: 74, color: '#F59E0B' },
  ];
  const labels: Record<ChartKind, string> = {
    bar: 'Gráfica de barras',
    line: 'Gráfica de líneas',
    area: 'Gráfica de área',
    pie: 'Gráfica circular',
    donut: 'Gráfica de anillo',
    'progress-bar': 'Barra de progreso',
    gauge: 'Medidor',
    'progress-ring': 'Rueda de progreso',
    counter: 'Contador animado',
    comparison: 'Comparativa',
  };
  return {
    id: createId('clip'),
    type: 'chart',
    trackId: params.trackId,
    name: params.title ?? labels[params.chartKind],
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, anchorX: 0.5, anchorY: 0.5 },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    masks: [],
    animations: [],
    chartKind: params.chartKind,
    title: params.title ?? labels[params.chartKind],
    subtitle: 'Datos editables',
    data: params.data ? params.data.map((d) => ({ ...d })) : defaultData,
    widthPx: params.chartKind === 'counter' ? 460 : 780,
    heightPx: params.chartKind === 'progress-bar' ? 160 : params.chartKind === 'counter' ? 220 : 440,
    fontFamily: 'Manrope',
    fontSizePx: 22,
    textColor: '#F8FAFC',
    backgroundColor: 'rgba(15, 16, 26, 0.86)',
    accentColor: '#6D28D9',
    showLabels: true,
    showLegend: params.chartKind === 'pie' || params.chartKind === 'donut' || params.chartKind === 'comparison',
    showValues: true,
    thicknessPx: 28,
    valuePrefix: '',
    valueSuffix: params.chartKind.includes('progress') || params.chartKind === 'gauge' ? '%' : '',
    animateMode: 'grow',
    animateDurationSec: 1.4,
  };
}

export function createCaptionLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  sourceScope: 'clip' | 'project';
  sourceClipId?: string | null;
  segments?: ReadonlyArray<CaptionSegment>;
  name?: string;
}): CaptionTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(frameToTicks(1, params.frameRate), Math.round(params.durationTicks));
  return {
    id: createId('clip'),
    type: 'caption',
    trackId: params.trackId,
    name: params.name ?? (params.sourceScope === 'project' ? 'Subtítulos proyecto' : 'Subtítulos clip'),
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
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
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    sourceScope: params.sourceScope,
    sourceClipId: params.sourceClipId ?? null,
    segments: params.segments ?? [],
    fontFamily: 'Manrope',
    fontSizePx: 54,
    fillColor: '#FFFFFF',
    highlightColor: '#38BDF8',
    strokeColor: '#000000',
    strokeWidthPx: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    positionYPercent: 84,
    animationPreset: 'karaoke',
    styleVariant: 'default',
  };
}

export function createBackgroundLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationSec?: number;
  layerOrder: number;
  frameRate: FrameRate;
  background?: ProjectBackgroundConfig;
  name?: string;
}): BackgroundTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(
    frameToTicks(1, params.frameRate),
    Math.round((params.durationSec ?? 10) * TICKS_PER_SECOND)
  );
  const bg = params.background ?? DEFAULT_PROJECT_BACKGROUND;
  return {
    id: createId('clip'),
    type: 'background',
    trackId: params.trackId,
    name: params.name ?? `Fondo · ${describeProjectBackground(bg)}`,
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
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
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    background: { ...bg },
    pattern: bg.pattern ?? 'none',
    color: '#6366F1',
  };
}

export function createVisualizerLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationSec?: number;
  layerOrder: number;
  frameRate: FrameRate;
  visualizerStyle?: VisualizerStyle;
  style?: VisualizerStyle;
  audioMediaId?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  name?: string;
}): VisualizerTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(
    frameToTicks(1, params.frameRate),
    Math.round((params.durationSec ?? 10) * TICKS_PER_SECOND)
  );
  const style = params.visualizerStyle ?? params.style ?? 'bars';
  return {
    id: createId('clip'),
    type: 'visualizer',
    trackId: params.trackId,
    name: params.name ?? 'Visualizador de audio',
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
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
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    visualizerStyle: style,
    audioMediaId: params.audioMediaId ?? null,
    barCount: 36,
    primaryColor: params.primaryColor ?? '#38BDF8',
    secondaryColor: params.secondaryColor ?? '#A855F7',
    widthPx: style === 'circular' || style === 'pulse-rings' ? 540 : 880,
    heightPx: style === 'circular' || style === 'pulse-rings' ? 540 : 240,
    sensitivity: 1.15,
    smoothing: 0.65,
    roundCaps: true,
    color: '#06B6D4',
  };
}

export function createAdjustmentLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationSec?: number;
  layerOrder: number;
  frameRate: FrameRate;
  name?: string;
}): AdjustmentTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(
    frameToTicks(1, params.frameRate),
    Math.round((params.durationSec ?? 8) * TICKS_PER_SECOND)
  );
  return {
    id: createId('clip'),
    type: 'adjustment',
    trackId: params.trackId,
    name: params.name ?? 'Capa de ajuste',
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, anchorX: 0.5, anchorY: 0.5 },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    scope: 'all-below',
    color: '#EC4899',
  };
}

export function createParticleLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationSec?: number;
  layerOrder: number;
  frameRate: FrameRate;
  preset?: ParticlePreset;
  primaryColor?: string;
  secondaryColor?: string;
  name?: string;
}): ParticleTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(
    frameToTicks(1, params.frameRate),
    Math.round((params.durationSec ?? 8) * TICKS_PER_SECOND)
  );
  const preset = params.preset ?? 'sparkles';
  return {
    id: createId('clip'),
    type: 'particle',
    trackId: params.trackId,
    name: params.name ?? `Partículas · ${preset}`,
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, anchorX: 0.5, anchorY: 0.5 },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    preset,
    count: preset === 'rain' || preset === 'snow' ? 120 : 64,
    speed: preset === 'rain' ? 520 : preset === 'snow' ? 140 : 180,
    directionDeg: preset === 'rain' || preset === 'snow' ? 90 : -90,
    spreadDeg: preset === 'rain' ? 12 : 70,
    sizePx: preset === 'bubbles' ? 18 : 8,
    sizeVariation: 0.5,
    gravity: preset === 'confetti' || preset === 'sparks' ? 180 : 0,
    primaryColor: params.primaryColor ?? (preset === 'sparks' ? '#FBBF24' : '#FFFFFF'),
    secondaryColor: params.secondaryColor ?? (preset === 'confetti' ? '#EC4899' : '#38BDF8'),
    emitterShape: preset === 'rain' || preset === 'snow' ? 'line' : 'box',
    emitterWidth: 1,
    emitterHeight: 1,
    customImageMediaId: null,
    seed: Math.floor(Math.random() * 9999) + 1,
    color: '#F59E0B',
  };
}

export function createCameraLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationSec?: number;
  layerOrder: number;
  frameRate: FrameRate;
  name?: string;
}): CameraTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(
    frameToTicks(1, params.frameRate),
    Math.round((params.durationSec ?? 8) * TICKS_PER_SECOND)
  );
  return {
    id: createId('clip'),
    type: 'camera',
    trackId: params.trackId,
    name: params.name ?? 'Cámara virtual',
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, anchorX: 0.5, anchorY: 0.5 },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    zoom: 1,
    panX: 0,
    panY: 0,
    rotationDeg: 0,
    focalLengthMm: 35,
    dofBlurPx: 0,
    shakePreset: 'none',
    shakeIntensity: 0.4,
    shakeFrequency: 4,
    lensDistortion: 0,
    color: '#22D3EE',
  };
}

export function createCompositionLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  durationTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  nestedTimelineId: string;
  name: string;
}): CompositionTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.max(frameToTicks(1, params.frameRate), Math.round(params.durationTicks));
  return {
    id: createId('clip'),
    type: 'composition',
    trackId: params.trackId,
    name: params.name,
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, anchorX: 0.5, anchorY: 0.5 },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: false },
    effects: [],
    transitions: [],
    animations: [],
    nestedTimelineId: params.nestedTimelineId,
    color: '#14B8A6',
  };
}

export function isTrackCompatibleWithItem(trackKind: TrackKind, itemType: TimelineItem['type']): boolean {
  if (itemType === 'audio') return trackKind === 'audio';
  if (trackKind === 'audio') return false;
  return true;
}

export function moveTimelineItem(
  timeline: TimelineState,
  itemId: string,
  targetTrackId: string,
  rawStartTicks: Tick,
  frameRate: FrameRate
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  const track = timeline.tracks.find((t) => t.id === targetTrackId);
  if (!item || !track || item.locked || track.locked) return timeline;
  if (!isTrackCompatibleWithItem(track.kind, item.type)) return timeline;

  const nextStart = timeline.snappingEnabled
    ? Math.max(0, snapTicksToFrame(rawStartTicks, frameRate))
    : Math.max(0, Math.round(rawStartTicks));

  return {
    ...timeline,
    items: timeline.items.map((entry) =>
      entry.id === itemId ? { ...entry, trackId: targetTrackId, startTicks: nextStart } : entry
    ),
  };
}

export function trimTimelineItemLeft(
  timeline: TimelineState,
  itemId: string,
  rawNewStartTicks: Tick,
  frameRate: FrameRate
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  if (!item || item.locked) return timeline;

  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const snappedStart = timeline.snappingEnabled
    ? snapTicksToFrame(rawNewStartTicks, frameRate)
    : Math.round(rawNewStartTicks);

  const isProcedural =
    item.type === 'image' ||
    item.type === 'text' ||
    item.type === 'shape' ||
    item.type === 'chart' ||
    item.type === 'caption' ||
    item.type === 'background' ||
    item.type === 'visualizer' ||
    item.type === 'adjustment' ||
    item.type === 'particle' ||
    item.type === 'camera' ||
    item.type === 'composition';
  const clipEnd = item.startTicks + item.durationTicks;
  const minAllowedStart = isProcedural ? 0 : Math.max(0, item.startTicks - item.sourceInTicks);
  const maxAllowedStart = clipEnd - minDuration;
  const clampedStart = Math.max(minAllowedStart, Math.min(maxAllowedStart, snappedStart));
  const delta = clampedStart - item.startTicks;

  if (delta === 0) return timeline;

  return {
    ...timeline,
    items: timeline.items.map((entry) =>
      entry.id === itemId
        ? {
            ...entry,
            startTicks: clampedStart,
            sourceInTicks: isProcedural ? 0 : entry.sourceInTicks + delta,
            durationTicks: entry.durationTicks - delta,
          }
        : entry
    ),
  };
}

export function trimTimelineItemRight(
  timeline: TimelineState,
  itemId: string,
  rawNewEndTicks: Tick,
  frameRate: FrameRate,
  sourceMaxDurationTicks: Tick | null
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  if (!item || item.locked) return timeline;

  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const snappedEnd = timeline.snappingEnabled
    ? snapTicksToFrame(rawNewEndTicks, frameRate)
    : Math.round(rawNewEndTicks);

  const isProcedural =
    item.type === 'image' ||
    item.type === 'text' ||
    item.type === 'shape' ||
    item.type === 'chart' ||
    item.type === 'caption' ||
    item.type === 'background' ||
    item.type === 'visualizer' ||
    item.type === 'adjustment' ||
    item.type === 'particle' ||
    item.type === 'camera' ||
    item.type === 'composition';
  let maxEnd = Number.MAX_SAFE_INTEGER;
  if (!isProcedural && sourceMaxDurationTicks !== null && sourceMaxDurationTicks > 0) {
    maxEnd = item.startTicks + (sourceMaxDurationTicks - item.sourceInTicks);
  }

  const clampedEnd = Math.max(item.startTicks + minDuration, Math.min(maxEnd, snappedEnd));
  const nextDuration = clampedEnd - item.startTicks;

  if (nextDuration === item.durationTicks) return timeline;

  return {
    ...timeline,
    items: timeline.items.map((entry) =>
      entry.id === itemId
        ? {
            ...entry,
            durationTicks: nextDuration,
            sourceOutTicks: entry.sourceInTicks + nextDuration,
          }
        : entry
    ),
  };
}

export function splitTimelineItemAtTick(
  timeline: TimelineState,
  itemId: string,
  splitTicks: Tick,
  frameRate: FrameRate
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  if (!item || item.locked) return timeline;

  const snapped = snapTicksToFrame(splitTicks, frameRate);
  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const clipEnd = item.startTicks + item.durationTicks;

  if (snapped <= item.startTicks + minDuration || snapped >= clipEnd - minDuration) {
    return timeline;
  }

  const isProcedural =
    item.type === 'image' ||
    item.type === 'text' ||
    item.type === 'shape' ||
    item.type === 'chart' ||
    item.type === 'caption' ||
    item.type === 'background' ||
    item.type === 'visualizer' ||
    item.type === 'adjustment' ||
    item.type === 'particle' ||
    item.type === 'camera' ||
    item.type === 'composition';
  const firstDuration = snapped - item.startTicks;
  const secondDuration = clipEnd - snapped;

  const firstHalf: TimelineItem = {
    ...item,
    durationTicks: firstDuration,
    sourceOutTicks: item.sourceInTicks + firstDuration,
    effects: item.effects.map((e) => ({ ...e, id: e.id })),
    transitions: item.transitions.filter((t) => t.placement === 'in'),
  };

  const secondHalf: TimelineItem = {
    ...item,
    id: createId('clip'),
    startTicks: snapped,
    sourceInTicks: isProcedural ? 0 : item.sourceInTicks + firstDuration,
    sourceOutTicks: isProcedural ? secondDuration : item.sourceInTicks + firstDuration + secondDuration,
    durationTicks: secondDuration,
    effects: item.effects.map((e) => ({ ...e, id: createId('fx'), parameters: { ...e.parameters } })),
    transitions: item.transitions
      .filter((t) => t.placement === 'out')
      .map((t) => ({ ...t, id: createId('tr') })),
  };

  const idx = timeline.items.findIndex((i) => i.id === itemId);
  const nextItems = [...timeline.items];
  nextItems.splice(idx, 1, firstHalf, secondHalf);

  return { ...timeline, items: nextItems };
}

export function cloneTimelineItem(item: TimelineItem, startTicks: Tick, sectionId?: string | null): TimelineItem {
  const baseClone: TimelineItem = {
    ...item,
    id: createId('clip'),
    startTicks,
    sectionId: sectionId ?? null,
    transform: {
      ...item.transform,
      crop: item.transform.crop
        ? {
            ...item.transform.crop,
            lassoPoints: item.transform.crop.lassoPoints
              ? item.transform.crop.lassoPoints.map((pt) => [pt[0], pt[1]] as const)
              : undefined,
          }
        : undefined,
      cornerPin: item.transform.cornerPin
        ? {
            tl: [...item.transform.cornerPin.tl] as const,
            tr: [...item.transform.cornerPin.tr] as const,
            br: [...item.transform.cornerPin.br] as const,
            bl: [...item.transform.cornerPin.bl] as const,
          }
        : undefined,
    },
    masks: item.masks
      ? item.masks.map((m) => ({
          ...m,
          id: createId('msk'),
          points: m.points ? m.points.map((pt) => [pt[0], pt[1]] as const) : undefined,
        }))
      : undefined,
    audio: {
      ...item.audio,
      eqBands: item.audio.eqBands ? [...item.audio.eqBands] : undefined,
    },
    motionAnimations: item.motionAnimations
      ? {
          in: item.motionAnimations.in ? { ...item.motionAnimations.in } : undefined,
          out: item.motionAnimations.out ? { ...item.motionAnimations.out } : undefined,
          loop: item.motionAnimations.loop ? { ...item.motionAnimations.loop } : undefined,
        }
      : undefined,
    panZoom: item.panZoom ? { ...item.panZoom } : undefined,
    plugins: item.plugins
      ? item.plugins.map((pl) => ({ ...pl, id: createId('plg'), parameters: { ...pl.parameters } }))
      : undefined,
    audioReactive: item.audioReactive
      ? {
          enabled: item.audioReactive.enabled,
          bindings: item.audioReactive.bindings.map((b) => ({ ...b, id: createId('arb') })),
        }
      : undefined,
    nodeGraph: item.nodeGraph
      ? {
          enabled: item.nodeGraph.enabled,
          nodes: item.nodeGraph.nodes.map((n) => ({ ...n, parameters: { ...n.parameters } })),
          edges: item.nodeGraph.edges.map((e) => ({ ...e })),
        }
      : undefined,
    effects: item.effects.map((fx) => ({
      ...fx,
      id: createId('fx'),
      parameters: { ...fx.parameters },
    })),
    transitions: item.transitions.map((tr) => ({
      ...tr,
      id: createId('tr'),
      parameters: tr.parameters ? { ...tr.parameters } : undefined,
    })),
    animations: item.animations.map((track) => ({
      ...track,
      keyframes: track.keyframes.map((kf) => ({
        ...kf,
        id: createId('kf'),
        bezier: kf.bezier ? ([...kf.bezier] as const) : undefined,
      })),
    })),
  };
  if (item.type === 'text' && baseClone.type === 'text') {
    return {
      ...baseClone,
      textAnimation: item.textAnimation ? { ...item.textAnimation } : undefined,
      textCues: item.textCues ? item.textCues.map((c) => ({ ...c, id: createId('cue') })) : undefined,
    };
  }
  if (item.type === 'background' && baseClone.type === 'background') {
    return {
      ...baseClone,
      background: { ...item.background },
    };
  }
  if (item.type === 'shape' && baseClone.type === 'shape') {
    return {
      ...baseClone,
      customPoints: item.customPoints
        ? item.customPoints.map((pt) => [pt[0], pt[1]] as const)
        : undefined,
    };
  }
  if (item.type === 'chart' && baseClone.type === 'chart') {
    return {
      ...baseClone,
      data: item.data.map((d) => ({ ...d, id: createId('cd') })),
    };
  }
  if (item.type === 'caption' && baseClone.type === 'caption') {
    return {
      ...baseClone,
      segments: item.segments.map((seg) => ({
        ...seg,
        id: createId('seg'),
        words: seg.words.map((w) => ({ ...w, id: createId('wd') })),
      })),
    };
  }
  if (item.type === 'composition' && baseClone.type === 'composition' && item.creditsConfig) {
    return {
      ...baseClone,
      creditsConfig: {
        ...item.creditsConfig,
        blocks: item.creditsConfig.blocks.map((blk) => ({
          ...blk,
          id: createId('cblk'),
          rows: blk.rows.map((r) => ({ ...r, id: createId('crow') })),
        })),
      },
    };
  }
  return baseClone;
}

export function duplicateTimelineItems(
  timeline: TimelineState,
  clipIds: ReadonlyArray<string>,
  frameRate: FrameRate
): { timeline: TimelineState; newClipIds: string[] } {
  const originals = timeline.items.filter((i) => clipIds.includes(i.id));
  if (originals.length === 0) return { timeline, newClipIds: [] };

  const minStart = Math.min(...originals.map((i) => i.startTicks));
  const maxEnd = Math.max(...originals.map((i) => i.startTicks + i.durationTicks));
  const span = maxEnd - minStart;

  const clones = originals.map((orig) =>
    cloneTimelineItem(
      orig,
      snapTicksToFrame(orig.startTicks + span, frameRate),
      null
    )
  );

  return {
    timeline: { ...timeline, items: [...timeline.items, ...clones] },
    newClipIds: clones.map((c) => c.id),
  };
}

export function createSectionFromClips(
  timeline: TimelineState,
  clipIds: ReadonlyArray<string>,
  name: string,
  color: string
): { timeline: TimelineState; section: TimelineSection | null } {
  const members = timeline.items.filter((i) => clipIds.includes(i.id));
  if (members.length === 0) return { timeline, section: null };

  const startTicks = Math.min(...members.map((m) => m.startTicks));
  const endTicks = Math.max(...members.map((m) => m.startTicks + m.durationTicks));
  const section: TimelineSection = {
    id: createId('sec'),
    name: name.trim() || 'Sección',
    color,
    startTicks,
    endTicks,
    clipIds: members.map((m) => m.id),
  };

  const memberSet = new Set(section.clipIds);
  const nextItems = timeline.items.map((item) =>
    memberSet.has(item.id) ? { ...item, sectionId: section.id } : item
  );

  return {
    timeline: {
      ...timeline,
      items: nextItems,
      sections: [...(timeline.sections ?? []), section],
    },
    section,
  };
}

/**
 * Independently duplicates a complete section: clones every member clip,
 * relative timing, tracks, effects, transitions, and properties with fresh IDs.
 */
export function duplicateSection(
  timeline: TimelineState,
  sectionId: string,
  frameRate: FrameRate
): { timeline: TimelineState; newSection: TimelineSection | null; newClipIds: string[] } {
  const section = (timeline.sections ?? []).find((s) => s.id === sectionId);
  if (!section) return { timeline, newSection: null, newClipIds: [] };

  const memberSet = new Set(section.clipIds);
  const members = timeline.items.filter((i) => memberSet.has(i.id) || i.sectionId === sectionId);
  if (members.length === 0) return { timeline, newSection: null, newClipIds: [] };

  const minStart = Math.min(...members.map((m) => m.startTicks));
  const maxEnd = Math.max(...members.map((m) => m.startTicks + m.durationTicks));
  const span = Math.max(frameToTicks(1, frameRate), maxEnd - minStart);
  const targetStart = snapTicksToFrame(maxEnd, frameRate);
  const newSectionId = createId('sec');

  const clones = members.map((m) => {
    const relativeOffset = m.startTicks - minStart;
    return cloneTimelineItem(m, targetStart + relativeOffset, newSectionId);
  });

  const newSection: TimelineSection = {
    id: newSectionId,
    name: `${section.name} (Copia)`,
    color: section.color,
    startTicks: targetStart,
    endTicks: targetStart + span,
    clipIds: clones.map((c) => c.id),
  };

  return {
    timeline: {
      ...timeline,
      items: [...timeline.items, ...clones],
      sections: [...(timeline.sections ?? []), newSection],
    },
    newSection,
    newClipIds: clones.map((c) => c.id),
  };
}

export function applyEffectInstance(
  item: TimelineItem,
  effect: EffectInstance
): TimelineItem {
  return {
    ...item,
    effects: [...item.effects, effect],
  };
}

export function applyTransitionInstance(
  item: TimelineItem,
  transition: TransitionRef
): TimelineItem {
  // Replace existing transition at same placement (in or out) to stay deterministic.
  const filtered = item.transitions.filter((t) => t.placement !== transition.placement);
  return {
    ...item,
    transitions: [...filtered, transition],
  };
}

export function computeTimelineDurationTicks(timeline: TimelineState): Tick {
  let maxEnd = 0;
  for (const item of timeline.items) {
    const end = item.startTicks + item.durationTicks;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

export function isTrackEffectivelyHidden(
  track: TimelineTrack,
  trackMap: ReadonlyMap<string, TimelineTrack>
): boolean {
  if (track.hidden) return true;
  if (track.parentTrackId) {
    const parent = trackMap.get(track.parentTrackId);
    if (parent && parent.hidden) return true;
  }
  return false;
}

/**
 * Returns active enabled items at a given tick ordered bottom-to-top for visual composition.
 */
export function getActiveItemsAtTick(timeline: TimelineState, tick: Tick): TimelineItem[] {
  const trackMap = new Map(timeline.tracks.map((t) => [t.id, t]));
  return timeline.items
    .filter((item) => {
      if (!item.enabled) return false;
      const track = trackMap.get(item.trackId);
      if (!track || isTrackEffectivelyHidden(track, trackMap)) return false;
      return tick >= item.startTicks && tick < item.startTicks + item.durationTicks;
    })
    .sort((a, b) => {
      const ta = trackMap.get(a.trackId);
      const tb = trackMap.get(b.trackId);
      const orderDiff = (tb?.order ?? 0) - (ta?.order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return a.layerOrder - b.layerOrder;
    });
}
