import type { MediaReference } from './media';
import type { FrameRate, Resolution } from './time';
import type { TimelineState } from './timeline';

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
}

export interface ProjectSettings {
  readonly resolution: Resolution;
  readonly frameRate: FrameRate;
  readonly audioSampleRate: 44100 | 48000 | 96000;
  readonly backgroundColor: string;
  readonly aspectRatioLabel?: string;
}

export interface BreatheCutProject {
  readonly format: typeof BCUT_FORMAT_ID;
  readonly schemaVersion: typeof BCUT_SCHEMA_VERSION;
  readonly metadata: ProjectMetadata;
  readonly settings: ProjectSettings;
  readonly media: ReadonlyArray<MediaReference>;
  readonly timeline: TimelineState;
  readonly extensions: Record<string, unknown>;
}
