/**
 * Real audio waveform peak extractor powered by Web Audio API.
 * Peaks are cached strictly in memory (never bloated into .bcut JSON).
 */

const waveformCache = new Map<string, number[]>();
const pendingRequests = new Map<string, Promise<number[] | null>>();

const MAX_WAVEFORM_BYTES = 45 * 1024 * 1024; // Safety cap for browser decoding

export function getCachedWaveform(mediaId: string): number[] | null {
  return waveformCache.get(mediaId) ?? null;
}

export async function extractWaveformPeaks(
  mediaId: string,
  previewUrl: string,
  sampleBuckets = 160
): Promise<number[] | null> {
  const cached = waveformCache.get(mediaId);
  if (cached) return cached;

  const existing = pendingRequests.get(mediaId);
  if (existing) return existing;

  const job = (async (): Promise<number[] | null> => {
    let ctx: AudioContext | null = null;
    try {
      const response = await fetch(previewUrl);
      if (!response.ok) return null;

      const contentLength = Number(response.headers.get('content-length') ?? '0');
      if (contentLength > MAX_WAVEFORM_BYTES) return null;

      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_WAVEFORM_BYTES || arrayBuffer.byteLength === 0) return null;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      ctx = new AudioCtx();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      const channelData = audioBuffer.getChannelData(0);
      const blockSize = Math.max(1, Math.floor(channelData.length / sampleBuckets));
      const peaks: number[] = [];
      let maxPeak = 0.001;

      for (let i = 0; i < sampleBuckets; i++) {
        const start = i * blockSize;
        const end = Math.min(channelData.length, start + blockSize);
        let peak = 0;
        const step = Math.max(1, Math.floor((end - start) / 64));
        for (let j = start; j < end; j += step) {
          const v = Math.abs(channelData[j]);
          if (v > peak) peak = v;
        }
        peaks.push(peak);
        if (peak > maxPeak) maxPeak = peak;
      }

      const normalized = peaks.map((p) => Number((p / maxPeak).toFixed(3)));
      waveformCache.set(mediaId, normalized);
      return normalized;
    } catch {
      return null;
    } finally {
      if (ctx) {
        void ctx.close().catch(() => {});
      }
      pendingRequests.delete(mediaId);
    }
  })();

  pendingRequests.set(mediaId, job);
  return job;
}
