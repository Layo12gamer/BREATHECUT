import type { Resolution } from './time';
import type { Tick } from './time';

export type ExportFormatId = 'mp4' | 'mov' | 'webm' | 'mkv' | 'gif' | 'mp3' | 'wav';
export type ExportVideoCodec = 'h264' | 'h265' | 'vp9' | 'av1' | 'prores' | 'none';
export type ExportAudioCodec = 'aac' | 'opus' | 'mp3' | 'pcm_s16le' | 'none';
export type ExportQualityPreset = 'draft' | 'standard' | 'high' | 'master' | 'custom';

export interface ExportSettingsConfig {
  readonly format: ExportFormatId;
  readonly container: string;
  readonly videoCodec: ExportVideoCodec;
  readonly audioCodec: ExportAudioCodec;
  readonly resolutionMode: 'project' | '1080p' | '1440p' | '4k' | '720p' | 'custom';
  readonly customWidth: number;
  readonly customHeight: number;
  readonly fps: number;
  readonly quality: ExportQualityPreset;
  readonly videoBitrateMbps: number;
  readonly audioBitrateKbps: number;
  readonly audioSampleRate: 44100 | 48000 | 96000;
  readonly includeAudio: boolean;
  readonly normalizeAudio: boolean;
  readonly rangeMode: 'full' | 'custom';
  readonly rangeStartTicks: Tick;
  readonly rangeEndTicks: Tick;
  readonly embedThumbnail: boolean;
}

export interface ExportProfilePreset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly config: ExportSettingsConfig;
  readonly isBuiltIn?: boolean;
}

export interface ExportPlanResult {
  readonly resolution: Resolution;
  readonly durationSec: number;
  readonly activeTrackCount: number;
  readonly activeClipCount: number;
  readonly effectCount: number;
  readonly transitionCount: number;
  readonly keyframeCount: number;
  readonly captionSegmentCount: number;
  readonly estimatedSizeMB: number;
  readonly ffmpegCommand: string;
  readonly manifestJson: string;
}
