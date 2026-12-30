export type ThemeId = 'obsidian' | 'slate' | 'midnight' | 'light' | 'paper' | 'forest';
export type AccentId = 'blue' | 'teal' | 'indigo' | 'amber' | 'rose';
export type PreviewQuality = 'full' | 'balanced' | 'fast';
export type AmbientBgPreset =
  | 'obsidian-purple'
  | 'indigo-night'
  | 'deep-cyan'
  | 'night-emerald'
  | 'neutral-carbon'
  | 'follow-accent'
  | 'custom';
export type AccentFillStyle = 'solid' | 'gradient';
export type ButtonColorMode = 'follow-accent' | 'custom';
export type CornerStyle = 'rounded' | 'editorial';
export type EditorPanelSize = 'compact' | 'standard' | 'wide';

export interface BreatheCutPreferences {
  // Apariencia y temas
  readonly theme: ThemeId;
  readonly accent: AccentId;
  readonly accentStyle: AccentFillStyle;
  readonly accentCustomPrimary: string;
  readonly accentCustomSecondary: string;
  readonly buttonColorMode: ButtonColorMode;
  readonly buttonFillStyle: AccentFillStyle;
  readonly buttonCustomPrimary: string;
  readonly buttonCustomSecondary: string;
  readonly ambientPreset: AmbientBgPreset;
  readonly ambientIntensity: number; // 0..100
  readonly ambientBaseColor: string;
  readonly ambientGlowColor: string;
  readonly cornerStyle: CornerStyle;
  readonly compactUi: boolean;
  readonly editorPanelSize: EditorPanelSize;
  readonly showThumbnailsInLibrary: boolean;
  readonly showSafeGuides: boolean;
  readonly showCanvasHud: boolean;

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

export interface ThemeDefaultPreset {
  readonly theme: ThemeId;
  readonly accent: AccentId;
  readonly accentStyle: AccentFillStyle;
  readonly accentCustomPrimary: string;
  readonly accentCustomSecondary: string;
  readonly ambientPreset: AmbientBgPreset;
  readonly ambientIntensity: number;
  readonly ambientBaseColor: string;
  readonly ambientGlowColor: string;
}

export const THEME_DEFAULTS: Record<ThemeId, ThemeDefaultPreset> = {
  obsidian: {
    theme: 'obsidian',
    accent: 'blue',
    accentStyle: 'gradient',
    accentCustomPrimary: '#2563EB',
    accentCustomSecondary: '#38BDF8',
    ambientPreset: 'neutral-carbon',
    ambientIntensity: 48,
    ambientBaseColor: '#0B0D12',
    ambientGlowColor: '#1E2536',
  },
  light: {
    theme: 'light',
    accent: 'blue',
    accentStyle: 'gradient',
    accentCustomPrimary: '#2563EB',
    accentCustomSecondary: '#0EA5E9',
    ambientPreset: 'custom',
    ambientIntensity: 40,
    ambientBaseColor: '#F3F6FB',
    ambientGlowColor: '#DBE8FA',
  },
  paper: {
    theme: 'paper',
    accent: 'amber',
    accentStyle: 'gradient',
    accentCustomPrimary: '#B45309',
    accentCustomSecondary: '#D97706',
    ambientPreset: 'custom',
    ambientIntensity: 38,
    ambientBaseColor: '#F6F1E7',
    ambientGlowColor: '#EBDCC2',
  },
  slate: {
    theme: 'slate',
    accent: 'blue',
    accentStyle: 'gradient',
    accentCustomPrimary: '#2563EB',
    accentCustomSecondary: '#38BDF8',
    ambientPreset: 'custom',
    ambientIntensity: 55,
    ambientBaseColor: '#0E131A',
    ambientGlowColor: '#1A2535',
  },
  forest: {
    theme: 'forest',
    accent: 'teal',
    accentStyle: 'gradient',
    accentCustomPrimary: '#059669',
    accentCustomSecondary: '#34D399',
    ambientPreset: 'night-emerald',
    ambientIntensity: 52,
    ambientBaseColor: '#071410',
    ambientGlowColor: '#0E4E3B',
  },
  midnight: {
    theme: 'midnight',
    accent: 'indigo',
    accentStyle: 'solid',
    accentCustomPrimary: '#4F46E5',
    accentCustomSecondary: '#6366F1',
    ambientPreset: 'neutral-carbon',
    ambientIntensity: 35,
    ambientBaseColor: '#06070A',
    ambientGlowColor: '#161A24',
  },
};

export const DEFAULT_PREFERENCES: BreatheCutPreferences = {
  theme: THEME_DEFAULTS.obsidian.theme,
  accent: THEME_DEFAULTS.obsidian.accent,
  accentStyle: THEME_DEFAULTS.obsidian.accentStyle,
  accentCustomPrimary: THEME_DEFAULTS.obsidian.accentCustomPrimary,
  accentCustomSecondary: THEME_DEFAULTS.obsidian.accentCustomSecondary,
  buttonColorMode: 'follow-accent',
  buttonFillStyle: 'gradient',
  buttonCustomPrimary: THEME_DEFAULTS.obsidian.accentCustomPrimary,
  buttonCustomSecondary: THEME_DEFAULTS.obsidian.accentCustomSecondary,
  ambientPreset: THEME_DEFAULTS.obsidian.ambientPreset,
  ambientIntensity: THEME_DEFAULTS.obsidian.ambientIntensity,
  ambientBaseColor: THEME_DEFAULTS.obsidian.ambientBaseColor,
  ambientGlowColor: THEME_DEFAULTS.obsidian.ambientGlowColor,
  cornerStyle: 'rounded',
  compactUi: false,
  editorPanelSize: 'standard',
  showThumbnailsInLibrary: true,
  showSafeGuides: false,
  showCanvasHud: true,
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
