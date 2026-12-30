import type { FrameRate, Resolution } from '../../types/time';
import type { TrackKind } from '../../types/timeline';

export interface ResolutionPreset {
  readonly id: string;
  readonly label: string;
  readonly resolution: Resolution;
  readonly aspectRatio: string;
}

export const RESOLUTION_PRESETS: ReadonlyArray<ResolutionPreset> = [
  { id: '1080p', label: '1920 × 1080 (Full HD 16:9)', resolution: { width: 1920, height: 1080 }, aspectRatio: '16:9' },
  { id: '4k', label: '3840 × 2160 (4K UHD 16:9)', resolution: { width: 3840, height: 2160 }, aspectRatio: '16:9' },
  { id: '1440p', label: '2560 × 1440 (QHD 16:9)', resolution: { width: 2560, height: 1440 }, aspectRatio: '16:9' },
  { id: '720p', label: '1280 × 720 (HD 16:9)', resolution: { width: 1280, height: 720 }, aspectRatio: '16:9' },
  { id: 'vertical', label: '1080 × 1920 (Vertical 9:16)', resolution: { width: 1080, height: 1920 }, aspectRatio: '9:16' },
  { id: 'square', label: '1080 × 1080 (Cuadrado 1:1)', resolution: { width: 1080, height: 1080 }, aspectRatio: '1:1' },
  { id: 'portrait', label: '1080 × 1350 (Retrato 4:5)', resolution: { width: 1080, height: 1350 }, aspectRatio: '4:5' },
  { id: 'editorial34', label: '1080 × 1440 (Editorial 3:4)', resolution: { width: 1080, height: 1440 }, aspectRatio: '3:4' },
  { id: 'cinema', label: '2560 × 1080 (Ultrawide 21:9)', resolution: { width: 2560, height: 1080 }, aspectRatio: '21:9' },
];

export const ASPECT_RATIO_PRESETS: ReadonlyArray<{ id: string; label: string; width: number; height: number }> = [
  { id: '16:9', label: '16:9 Horizontal', width: 1920, height: 1080 },
  { id: '9:16', label: '9:16 Vertical', width: 1080, height: 1920 },
  { id: '1:1', label: '1:1 Cuadrado', width: 1080, height: 1080 },
  { id: '4:5', label: '4:5 Retrato', width: 1080, height: 1350 },
  { id: '3:4', label: '3:4 Editorial', width: 1080, height: 1440 },
  { id: '21:9', label: '21:9 Cinemático', width: 2560, height: 1080 },
];

export const FRAME_RATE_PRESETS: ReadonlyArray<FrameRate> = [
  { numerator: 24000, denominator: 1001, label: '23.976 fps' },
  { numerator: 24, denominator: 1, label: '24 fps' },
  { numerator: 25, denominator: 1, label: '25 fps' },
  { numerator: 30000, denominator: 1001, label: '29.97 fps' },
  { numerator: 30, denominator: 1, label: '30 fps' },
  { numerator: 50, denominator: 1, label: '50 fps' },
  { numerator: 60000, denominator: 1001, label: '59.94 fps' },
  { numerator: 60, denominator: 1, label: '60 fps' },
];

export const TRACK_COLORS: ReadonlyArray<{ id: string; label: string; hex: string }> = [
  { id: 'blue', label: 'Azul', hex: '#3B82F6' },
  { id: 'teal', label: 'Verde agua', hex: '#14B8A6' },
  { id: 'emerald', label: 'Esmeralda', hex: '#10B981' },
  { id: 'violet', label: 'Violeta', hex: '#8B5CF6' },
  { id: 'amber', label: 'Ámbar', hex: '#D97706' },
  { id: 'rose', label: 'Carmesí', hex: '#E11D48' },
  { id: 'slate', label: 'Pizarra', hex: '#64748B' },
];

export const DEFAULT_TRACK_COLOR: Record<TrackKind, string> = {
  video: '#3B82F6',
  audio: '#10B981',
  image: '#8B5CF6',
  text: '#D97706',
  shape: '#E11D48',
  chart: '#0EA5E9',
  caption: '#06B6D4',
  layer: '#6366F1',
  adjustment: '#EC4899',
  particle: '#F59E0B',
  camera: '#22D3EE',
  composition: '#14B8A6',
};

export const TRACK_KIND_LABELS: Record<TrackKind, string> = {
  video: 'Vídeo',
  audio: 'Audio',
  image: 'Imagen',
  text: 'Texto',
  shape: 'Forma',
  chart: 'Gráfica',
  caption: 'Subtítulos',
  layer: 'Capa',
  adjustment: 'Ajuste',
  particle: 'Partículas',
  camera: 'Cámara',
  composition: 'Composición',
};

export const AUDIO_CATEGORIES: ReadonlyArray<string> = [
  'Voz / Diálogo',
  'Música',
  'Efectos de sonido',
  'Ambiente',
  'General',
];

export const DEFAULT_RESOLUTION: Resolution = { width: 1920, height: 1080 };
export const DEFAULT_FRAME_RATE: FrameRate = { numerator: 30, denominator: 1, label: '30 fps' };
export const APP_VERSION = '2.0.5';
