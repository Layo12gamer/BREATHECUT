import type { FrameRate, Resolution } from '../../types/time';

export interface ResolutionPreset {
  readonly id: string;
  readonly label: string;
  readonly resolution: Resolution;
}

export const RESOLUTION_PRESETS: ReadonlyArray<ResolutionPreset> = [
  { id: '1080p', label: '1920 × 1080 (Full HD 16:9)', resolution: { width: 1920, height: 1080 } },
  { id: '4k', label: '3840 × 2160 (4K UHD 16:9)', resolution: { width: 3840, height: 2160 } },
  { id: '1440p', label: '2560 × 1440 (QHD 16:9)', resolution: { width: 2560, height: 1440 } },
  { id: '720p', label: '1280 × 720 (HD 16:9)', resolution: { width: 1280, height: 720 } },
  { id: 'vertical', label: '1080 × 1920 (Vertical 9:16)', resolution: { width: 1080, height: 1920 } },
  { id: 'square', label: '1080 × 1080 (Square 1:1)', resolution: { width: 1080, height: 1080 } },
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

export const DEFAULT_RESOLUTION: Resolution = { width: 1920, height: 1080 };
export const DEFAULT_FRAME_RATE: FrameRate = { numerator: 30, denominator: 1, label: '30 fps' };
export const APP_VERSION = '0.1.0';
