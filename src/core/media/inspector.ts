import type {
  AudioStreamInfo,
  ContainerInfo,
  MediaType,
  VideoStreamInfo,
} from '../../types/media';
import type { Tick } from '../../types/time';
import { secondsToTicks } from '../timeline/timebase';
import { getExtension, isIsoBmffContainer } from './formats';

export interface MediaInspectionResult {
  readonly durationTicks: Tick | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly frameRate: { readonly numerator: number; readonly denominator: number } | null;
  readonly videoInfo: VideoStreamInfo | null;
  readonly audioInfo: AudioStreamInfo | null;
  readonly containerInfo: ContainerInfo;
  readonly thumbnailDataUrl: string | null;
  readonly warnings: ReadonlyArray<string>;
}

let workerInstance: Worker | null = null;
let workerSeq = 0;

function getProbeWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(
        new URL('../../workers/mediaProbeWorker.ts', import.meta.url),
        { type: 'module' }
      );
    } catch {
      return null;
    }
  }
  return workerInstance;
}

interface WorkerContainerResult {
  brand: string | null;
  durationSeconds: number | null;
  trackCount: number;
  video: {
    codec: string | null;
    width: number;
    height: number;
    bitrate: number | null;
    frameRate: { numerator: number; denominator: number } | null;
  } | null;
  audio: {
    codec: string | null;
    sampleRate: number | null;
    channels: number | null;
    bitrate: number | null;
  } | null;
}

async function probeIsoBmffViaWorker(file: File | undefined, previewUrl: string | null): Promise<WorkerContainerResult | null> {
  const worker = getProbeWorker();
  if (!worker) return null;

  const MAX_PROBE_BYTES = 8 * 1024 * 1024; // Read up to 8 MB header chunk; never load huge files fully.
  let buffer: ArrayBuffer | null = null;

  try {
    if (file) {
      buffer = await file.slice(0, MAX_PROBE_BYTES).arrayBuffer();
    } else if (previewUrl) {
      const res = await fetch(previewUrl, {
        headers: { Range: `bytes=0-${MAX_PROBE_BYTES - 1}` },
      });
      if (res.ok) {
        buffer = await res.arrayBuffer();
      }
    }
  } catch {
    return null;
  }

  if (!buffer || buffer.byteLength === 0) return null;

  return new Promise<WorkerContainerResult | null>((resolve) => {
    const id = ++workerSeq;
    const timeout = window.setTimeout(() => {
      worker.removeEventListener('message', handleMsg);
      resolve(null);
    }, 4000);

    const handleMsg = (event: MessageEvent) => {
      if (event.data?.id !== id) return;
      window.clearTimeout(timeout);
      worker.removeEventListener('message', handleMsg);
      if (event.data.ok && event.data.info) {
        resolve(event.data.info as WorkerContainerResult);
      } else {
        resolve(null);
      }
    };

    worker.addEventListener('message', handleMsg);
    worker.postMessage({ id, buffer }, [buffer]);
  });
}

function captureThumbnail(source: HTMLVideoElement | HTMLImageElement, maxWidth = 240): string | null {
  try {
    const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
    const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
    if (srcW <= 0 || srcH <= 0) return null;

    const scale = Math.min(1, maxWidth / srcW);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(srcW * scale));
    canvas.height = Math.max(1, Math.round(srcH * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

async function probeImageElement(url: string): Promise<{
  width: number;
  height: number;
  thumbnail: string | null;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        thumbnail: captureThumbnail(img),
      });
    };
    img.onerror = () => reject(new Error('Browser could not decode image for preview or thumbnail.'));
    img.src = url;
  });
}

async function probeVideoElement(url: string): Promise<{
  durationSeconds: number | null;
  width: number;
  height: number;
  thumbnail: string | null;
}> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
    };

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Video metadata extraction timed out.'));
    }, 6000);

    video.onloadedmetadata = () => {
      const durationSeconds = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;

      const finish = (thumbnail: string | null) => {
        window.clearTimeout(timer);
        cleanup();
        resolve({ durationSeconds, width, height, thumbnail });
      };

      // Seek briefly to grab a real poster frame if possible.
      const seekTime = durationSeconds ? Math.min(0.25, durationSeconds * 0.1) : 0;
      video.onseeked = () => finish(captureThumbnail(video));
      video.onerror = () => finish(null);
      try {
        video.currentTime = seekTime;
      } catch {
        finish(null);
      }
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Container or codec is not supported by the built-in decoder.'));
    };

    video.src = url;
  });
}

async function probeAudioElement(url: string): Promise<{ durationSeconds: number | null }> {
  return new Promise((resolve, reject) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const timer = window.setTimeout(() => {
      audio.removeAttribute('src');
      reject(new Error('Audio metadata extraction timed out.'));
    }, 5000);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const durationSeconds = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null;
      audio.removeAttribute('src');
      resolve({ durationSeconds });
    };

    audio.onerror = () => {
      window.clearTimeout(timer);
      audio.removeAttribute('src');
      reject(new Error('Audio format is not supported by the built-in decoder.'));
    };

    audio.src = url;
  });
}

export async function inspectMediaAsset(params: {
  name: string;
  type: MediaType;
  previewUrl: string | null;
  fileObject?: File;
}): Promise<MediaInspectionResult> {
  const { name, type, previewUrl, fileObject } = params;
  const format = getExtension(name).toUpperCase() || type.toUpperCase();
  const warnings: string[] = [];

  if (!previewUrl) {
    return {
      durationTicks: null,
      width: null,
      height: null,
      frameRate: null,
      videoInfo: null,
      audioInfo: null,
      containerInfo: { format, brand: null, parser: 'none', trackCount: 0 },
      thumbnailDataUrl: null,
      warnings: ['No readable preview stream available for metadata analysis.'],
    };
  }

  let mp4Info: WorkerContainerResult | null = null;
  if (isIsoBmffContainer(name) && (type === 'video' || type === 'audio')) {
    mp4Info = await probeIsoBmffViaWorker(fileObject, previewUrl);
  }

  if (type === 'image') {
    try {
      const img = await probeImageElement(previewUrl);
      return {
        durationTicks: null,
        width: img.width,
        height: img.height,
        frameRate: null,
        videoInfo: null,
        audioInfo: null,
        containerInfo: { format, brand: null, parser: 'browser-metadata', trackCount: 1 },
        thumbnailDataUrl: img.thumbnail,
        warnings,
      };
    } catch (err) {
      warnings.push(err instanceof Error ? err.message : 'Thumbnail generation failed.');
      return {
        durationTicks: null,
        width: null,
        height: null,
        frameRate: null,
        videoInfo: null,
        audioInfo: null,
        containerInfo: { format, brand: null, parser: 'none', trackCount: 0 },
        thumbnailDataUrl: null,
        warnings,
      };
    }
  }

  if (type === 'audio') {
    let durationSeconds = mp4Info?.durationSeconds ?? null;
    try {
      const probe = await probeAudioElement(previewUrl);
      if (probe.durationSeconds) durationSeconds = probe.durationSeconds;
    } catch (err) {
      warnings.push(err instanceof Error ? err.message : 'Audio metadata extraction failed.');
    }

    return {
      durationTicks: durationSeconds ? secondsToTicks(durationSeconds) : null,
      width: null,
      height: null,
      frameRate: null,
      videoInfo: null,
      audioInfo: mp4Info?.audio ?? {
        codec: null,
        sampleRate: null,
        channels: null,
        bitrate: null,
      },
      containerInfo: {
        format,
        brand: mp4Info?.brand ?? null,
        parser: mp4Info ? 'mp4box' : 'browser-metadata',
        trackCount: mp4Info?.trackCount ?? 1,
      },
      thumbnailDataUrl: null,
      warnings,
    };
  }

  // Video asset
  let durationSeconds = mp4Info?.durationSeconds ?? null;
  let width = mp4Info?.video?.width || null;
  let height = mp4Info?.video?.height || null;
  let thumbnail: string | null = null;

  try {
    const probed = await probeVideoElement(previewUrl);
    if (probed.durationSeconds) durationSeconds = probed.durationSeconds;
    if (probed.width > 0) width = probed.width;
    if (probed.height > 0) height = probed.height;
    thumbnail = probed.thumbnail;
    if (!thumbnail) warnings.push('Could not extract a thumbnail frame from this video.');
  } catch (err) {
    warnings.push(err instanceof Error ? err.message : 'Video metadata extraction failed.');
  }

  return {
    durationTicks: durationSeconds ? secondsToTicks(durationSeconds) : null,
    width,
    height,
    frameRate: mp4Info?.video?.frameRate ?? null,
    videoInfo:
      mp4Info?.video || (width && height)
        ? {
            codec: mp4Info?.video?.codec ?? null,
            width: width ?? 0,
            height: height ?? 0,
            frameRate: mp4Info?.video?.frameRate ?? null,
            bitrate: mp4Info?.video?.bitrate ?? null,
            colorSpace: null,
          }
        : null,
    audioInfo: mp4Info?.audio ?? null,
    containerInfo: {
      format,
      brand: mp4Info?.brand ?? null,
      parser: mp4Info ? 'mp4box' : 'browser-metadata',
      trackCount: mp4Info?.trackCount ?? 1,
    },
    thumbnailDataUrl: thumbnail,
    warnings,
  };
}
