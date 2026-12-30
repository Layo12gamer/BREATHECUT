export type ThemeId = 'obsidian' | 'slate' | 'midnight' | 'light';
export type AccentId = 'blue' | 'teal' | 'indigo' | 'amber' | 'rose';
export type PreviewQuality = 'full' | 'balanced' | 'fast';

export interface BreatheCutPreferences {
  // Apariencia y temas
  readonly theme: ThemeId;
  readonly accent: AccentId;
  readonly compactUi: boolean;
  readonly showThumbnailsInLibrary: boolean;

  // General
  readonly language: 'es';
  readonly openHubOnStart: boolean;
  readonly confirmBeforeDelete: boolean;

  // Edición
  readonly defaultImageDurationSec: number;
  readonly defaultTextDurationSec: number;
  readonly defaultTransitionDurationSec: number;
  readonly rippleDeleteByDefault: boolean;

  // Línea de tiempo
  readonly defaultZoomPxPerSec: number;
  readonly snapEnabledByDefault: boolean;
  readonly autoScrollDuringPlayback: boolean;
  readonly showAudioWaveforms: boolean;
  readonly showTrackColors: boolean;

  // Reproducción
  readonly loopPlayback: boolean;
  readonly previewQuality: PreviewQuality;
  readonly pauseOnWindowBlur: boolean;

  // Audio
  readonly defaultAudioSampleRate: 44100 | 48000 | 96000;
  readonly masterVolume: number; // 0..1
  readonly defaultAudioMuted: boolean;

  // Rendimiento y almacenamiento
  readonly hardwareAcceleration: boolean;
  readonly autosaveEnabled: boolean;
  readonly autosaveIntervalSec: number;
  readonly defaultProjectDirectoryLabel: string;
}

export const DEFAULT_PREFERENCES: BreatheCutPreferences = {
  theme: 'obsidian',
  accent: 'blue',
  compactUi: false,
  showThumbnailsInLibrary: true,
  language: 'es',
  openHubOnStart: true,
  confirmBeforeDelete: true,
  defaultImageDurationSec: 5,
  defaultTextDurationSec: 4,
  defaultTransitionDurationSec: 0.6,
  rippleDeleteByDefault: false,
  defaultZoomPxPerSec: 80,
  snapEnabledByDefault: true,
  autoScrollDuringPlayback: true,
  showAudioWaveforms: true,
  showTrackColors: true,
  loopPlayback: false,
  previewQuality: 'full',
  pauseOnWindowBlur: false,
  defaultAudioSampleRate: 48000,
  masterVolume: 1,
  defaultAudioMuted: false,
  hardwareAcceleration: true,
  autosaveEnabled: true,
  autosaveIntervalSec: 3,
  defaultProjectDirectoryLabel: '',
};
