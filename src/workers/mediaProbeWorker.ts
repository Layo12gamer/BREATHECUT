interface Mp4BoxVideoTrack {
  codec?: string;
  nb_samples?: number;
  duration?: number;
  timescale?: number;
  bitrate?: number;
  video?: { width?: number; height?: number };
}

interface Mp4BoxAudioTrack {
  codec?: string;
  bitrate?: number;
  audio?: { sample_rate?: number; channel_count?: number };
}

interface Mp4BoxInfo {
  brands?: string[];
  timescale?: number;
  duration?: number;
  tracks?: unknown[];
  videoTracks?: Mp4BoxVideoTrack[];
  audioTracks?: Mp4BoxAudioTrack[];
}

interface ProbeMessage {
  id: number;
  buffer: ArrayBuffer;
}

interface ProbeResponse {
  id: number;
  ok: boolean;
  info?: {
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
  };
  error?: string;
}

/**
 * Web Worker performing ISO BMFF (MP4 / MOV / M4V / M4A) container demux header inspection
 * via MP4Box off the main UI thread.
 */
self.onmessage = async (event: MessageEvent<ProbeMessage>) => {
  const { id, buffer } = event.data;
  try {
    const mp4boxMod = await import('mp4box');
    const mp4box = (mp4boxMod as unknown as {
      createFile: () => {
        onReady: ((info: Mp4BoxInfo) => void) | null;
        onError: ((err: unknown) => void) | null;
        appendBuffer: (buf: ArrayBuffer & { fileStart: number }) => void;
        flush: () => void;
      };
    });
    const mp4file = mp4box.createFile();

    const parsedInfo = await new Promise<Mp4BoxInfo>((resolve, reject) => {
      const timeout = self.setTimeout(() => {
        reject(new Error('Container header inspection timed out.'));
      }, 3500);

      mp4file.onReady = (info: Mp4BoxInfo) => {
        self.clearTimeout(timeout);
        resolve(info);
      };

      mp4file.onError = (error: unknown) => {
        self.clearTimeout(timeout);
        reject(new Error(typeof error === 'string' ? error : 'MP4Box failed to parse container.'));
      };

      const arrayBuf = buffer as ArrayBuffer & { fileStart: number };
      arrayBuf.fileStart = 0;
      mp4file.appendBuffer(arrayBuf);
      mp4file.flush();
    });

    const vTrack = parsedInfo.videoTracks?.[0];
    const aTrack = parsedInfo.audioTracks?.[0];
    const timescale = parsedInfo.timescale ?? 0;
    const duration = parsedInfo.duration ?? 0;
    const durationSeconds =
      timescale > 0 && duration > 0 ? duration / timescale : null;

    let frameRate: { numerator: number; denominator: number } | null = null;
    if (
      vTrack &&
      (vTrack.nb_samples ?? 0) > 0 &&
      (vTrack.duration ?? 0) > 0 &&
      (vTrack.timescale ?? 0) > 0
    ) {
      const approxFps =
        (vTrack.nb_samples as number) / ((vTrack.duration as number) / (vTrack.timescale as number));
      const rounded = Math.round(approxFps * 1000);
      if (rounded > 0 && rounded <= 240_000) {
        frameRate = { numerator: rounded, denominator: 1000 };
      }
    }

    const response: ProbeResponse = {
      id,
      ok: true,
      info: {
        brand: parsedInfo.brands?.[0] ?? null,
        durationSeconds,
        trackCount: parsedInfo.tracks?.length ?? 0,
        video: vTrack
          ? {
              codec: vTrack.codec ?? null,
              width: vTrack.video?.width ?? 0,
              height: vTrack.video?.height ?? 0,
              bitrate:
                typeof vTrack.bitrate === 'number' && Number.isFinite(vTrack.bitrate)
                  ? Math.round(vTrack.bitrate)
                  : null,
              frameRate,
            }
          : null,
        audio: aTrack
          ? {
              codec: aTrack.codec ?? null,
              sampleRate: aTrack.audio?.sample_rate ?? null,
              channels: aTrack.audio?.channel_count ?? null,
              bitrate:
                typeof aTrack.bitrate === 'number' && Number.isFinite(aTrack.bitrate)
                  ? Math.round(aTrack.bitrate)
                  : null,
            }
          : null,
      },
    };
    self.postMessage(response);
  } catch (err) {
    const response: ProbeResponse = {
      id,
      ok: false,
      error: err instanceof Error ? err.message : 'Container inspection failed.',
    };
    self.postMessage(response);
  }
};
