import type { ExportSettingsConfig } from './export';
import type { MediaReference } from './media';
import type { FrameRate, Resolution } from './time';
import type { EffectInstance, TimelineState } from './timeline';

export const BCUT_SCHEMA_VERSION = 1 as const;
export const BCUT_FORMAT_ID = 'breathecut-project' as const;

export interface ProjectMetadata {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly appVersion: string;
  readonly notes: string;
  readonly storageLocation?: string;
  readonly customThumbnailDataUrl?: string | null;
}

export type ProjectBackgroundKind = 'solid' | 'linear' | 'radial' | 'transparent';
export type BackgroundPatternKind = 'none' | 'grid' | 'dots' | 'stripes' | 'noise';

export interface ProjectBackgroundConfig {
  readonly presetId?: string;
  readonly kind: ProjectBackgroundKind;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly angleDeg: number;
  readonly vignette?: number;
  readonly pattern?: BackgroundPatternKind;
}

export interface ProjectSettings {
  readonly resolution: Resolution;
  readonly frameRate: FrameRate;
  readonly audioSampleRate: 44100 | 48000 | 96000;
  readonly backgroundColor: string;
  readonly background?: ProjectBackgroundConfig;
  readonly aspectRatioLabel?: string;
  readonly exportConfig?: ExportSettingsConfig;
  readonly globalEffects?: ReadonlyArray<EffectInstance>;
  readonly globalEffectsEnabled?: boolean;
}

export interface AssetFolder {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
}

export interface NestedComposition {
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly timeline: TimelineState;
}

export interface BreatheCutProject {
  readonly format: typeof BCUT_FORMAT_ID;
  readonly schemaVersion: typeof BCUT_SCHEMA_VERSION;
  readonly metadata: ProjectMetadata;
  readonly settings: ProjectSettings;
  readonly media: ReadonlyArray<MediaReference>;
  readonly assetFolders?: ReadonlyArray<AssetFolder>;
  readonly timeline: TimelineState;
  readonly compositions?: ReadonlyArray<NestedComposition>;
  readonly extensions: Record<string, unknown>;
}
