export type MediaType = 'video' | 'audio' | 'image';

/**
 * Distinct availability states required for linked-file media architecture.
 */
export type MediaAvailability = 'available' | 'missing' | 'unsupported' | 'analyzing';

export interface AudioStreamInfo {
  readonly codec: string | null;
  readonly sampleRate: number | null;
  readonly channels: number | null;
  readonly bitrate: number | null;
}

export interface VideoStreamInfo {
  readonly codec: string | null;
  readonly width: number;
  readonly height: number;
  readonly frameRate: {
    readonly numerator: number;
    readonly denominator: number;
  } | null;
  readonly bitrate: number | null;
  readonly colorSpace: string | null;
}

export interface ProxyMetadata {
  readonly enabled: boolean;
  readonly proxyPath: string | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly status: 'none' | 'queued' | 'ready' | 'failed';
}

export interface ContainerInfo {
  readonly format: string;
  readonly brand: string | null;
  readonly parser: 'mp4box' | 'browser-metadata' | 'none';
  readonly trackCount: number;
}

/**
 * Stored inside .bcut project files.
 * Source media is NEVER copied or embedded — only linked references are persisted.
 */
export interface MediaReference {
  readonly id: string;
  /** Original filesystem path (absolute on Electron; file identifier in browser session). */
  readonly originalPath: string;
  readonly displayName: string;
  readonly type: MediaType;
  readonly fileSizeBytes: number;
  readonly lastModifiedMs: number;
  /** Duration in exact integer Ticks, or null when not yet known / still images. */
  readonly durationTicks: number | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly frameRate: {
    readonly numerator: number;
    readonly denominator: number;
  } | null;
  readonly videoInfo: VideoStreamInfo | null;
  readonly audioInfo: AudioStreamInfo | null;
  readonly containerInfo: ContainerInfo | null;
  readonly availability: MediaAvailability;
  readonly availabilityError: string | null;
  /** Optional thumbnail data URL (cached small JPEG/WebP preview, never full media). */
  readonly thumbnailDataUrl: string | null;
  readonly proxy: ProxyMetadata;
  readonly importedAt: string;
  /** Optional organizational folder / collection ID. */
  readonly folderId?: string | null;
}
