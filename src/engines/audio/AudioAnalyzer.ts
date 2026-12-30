import { createId } from '../../core/utils/id';
import { ticksToSeconds, secondsToTicks, snapTicksToFrame } from '../../core/timeline/timebase';
import type { FrameRate, Tick } from '../../types/time';
import type {
  AudioReactiveCurve,
  AudioReactiveParam,
  TimelineItem,
  TimelineMarker,
  TimelineState,
} from '../../types/timeline';

export interface AudioAnalysisData {
  readonly mediaId: string;
  readonly durationSec: number;
  readonly sampleRateHz: number;
  readonly fps: number;
  readonly bpm: number;
  readonly beatTimesSec: ReadonlyArray<number>;
  readonly volume: Float32Array;
  readonly bass: Float32Array;
  readonly mid: Float32Array;
  readonly treble: Float32Array;
  readonly energy: Float32Array;
  readonly transient: Float32Array;
  readonly beatPulse: Float32Array;
}

export interface AudioReactiveDelta {
  dx: number;
  dy: number;
  scaleMul: number;
  rotDeg: number;
  opacityMul: number;
  blurPx: number;
  brightnessMul: number;
  shadowMul: number;
  shapeSizeMul: number;
  outlinePxDelta: number;
  hueShiftDeg: number;
  skewX: number;
}

export const NEUTRAL_REACTIVE_DELTA: AudioReactiveDelta = {
  dx: 0,
  dy: 0,
  scaleMul: 1,
  rotDeg: 0,
  opacityMul: 1,
  blurPx: 0,
  brightnessMul: 1,
  shadowMul: 1,
  shapeSizeMul: 1,
  outlinePxDelta: 0,
  hueShiftDeg: 0,
  skewX: 0,
};

const ANALYSIS_CACHE = new Map<string, AudioAnalysisData>();

export function getCachedAudioAnalysis(mediaId: string): AudioAnalysisData | undefined {
  return ANALYSIS_CACHE.get(mediaId);
}

/**
 * Computes deterministic 60Hz envelopes (volume, bass, mid, treble, energy,
 * transients, and beat pulses) + BPM estimate directly from decoded PCM audio.
 */
export function analyzeAudioBuffer(
  mediaId: string,
  buffer: AudioBuffer,
  fps = 60
): AudioAnalysisData {
  const sr = buffer.sampleRate || 44100;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const totalSamples = buffer.length;
  const durationSec = Math.max(0.1, totalSamples / sr);
  const frameCount = Math.max(1, Math.ceil(durationSec * fps));
  const hop = Math.max(64, Math.floor(sr / fps));

  const volume = new Float32Array(frameCount);
  const bass = new Float32Array(frameCount);
  const mid = new Float32Array(frameCount);
  const treble = new Float32Array(frameCount);
  const energy = new Float32Array(frameCount);
  const transient = new Float32Array(frameCount);
  const beatPulse = new Float32Array(frameCount);

  // Two cascaded 1-pole IIR filters splitting mono signal into Bass (<220Hz), Mid (220..2600Hz), Treble (>2600Hz)
  const dt = 1 / sr;
  const rcLow = 1 / (2 * Math.PI * 220);
  const alphaLow = dt / (rcLow + dt);
  const rcHigh = 1 / (2 * Math.PI * 2600);
  const alphaHigh = dt / (rcHigh + dt);

  let lpState = 0;
  let hpLpState = 0;
  let prevEnergy = 0;
  let maxVol = 1e-4;
  let maxBass = 1e-4;
  let maxMid = 1e-4;
  let maxTreble = 1e-4;
  let maxEnergy = 1e-4;

  for (let f = 0; f < frameCount; f++) {
    const start = Math.min(totalSamples - 1, f * hop);
    const end = Math.min(totalSamples, start + hop);
    const len = Math.max(1, end - start);

    let sumSq = 0;
    let bassSq = 0;
    let midSq = 0;
    let trebleSq = 0;

    for (let i = start; i < end; i++) {
      const s = 0.5 * (ch0[i] + ch1[i]);
      lpState += alphaLow * (s - lpState);
      hpLpState += alphaHigh * (s - hpLpState);
      const bVal = lpState;
      const tVal = s - hpLpState;
      const mVal = hpLpState - lpState;

      sumSq += s * s;
      bassSq += bVal * bVal;
      midSq += mVal * mVal;
      trebleSq += tVal * tVal;
    }

    const v = Math.sqrt(sumSq / len);
    const b = Math.sqrt(bassSq / len);
    const m = Math.sqrt(midSq / len);
    const t = Math.sqrt(trebleSq / len);
    const e = b * 0.5 + m * 0.35 + t * 0.25;

    volume[f] = v;
    bass[f] = b;
    mid[f] = m;
    treble[f] = t;
    energy[f] = e;
    transient[f] = Math.max(0, e - prevEnergy);
    prevEnergy = e;

    if (v > maxVol) maxVol = v;
    if (b > maxBass) maxBass = b;
    if (m > maxMid) maxMid = m;
    if (t > maxTreble) maxTreble = t;
    if (e > maxEnergy) maxEnergy = e;
  }

  // Normalize envelopes cleanly into [0..1]
  let maxFlux = 1e-4;
  for (let f = 0; f < frameCount; f++) {
    volume[f] = Math.min(1, volume[f] / (maxVol * 0.92));
    bass[f] = Math.min(1, bass[f] / (maxBass * 0.92));
    mid[f] = Math.min(1, mid[f] / (maxMid * 0.92));
    treble[f] = Math.min(1, treble[f] / (maxTreble * 0.92));
    energy[f] = Math.min(1, energy[f] / (maxEnergy * 0.92));
    if (transient[f] > maxFlux) maxFlux = transient[f];
  }
  for (let f = 0; f < frameCount; f++) {
    transient[f] = Math.min(1, transient[f] / (maxFlux * 0.85));
  }

  // Adaptive local peak picking for beat detection
  const beatTimesSec: number[] = [];
  const winFrames = Math.max(8, Math.round(fps * 0.45));
  const minBeatGapFrames = Math.max(6, Math.round(fps * 0.24)); // max ~250 BPM
  let lastBeatFrame = -minBeatGapFrames;

  for (let f = 2; f < frameCount - 2; f++) {
    const startW = Math.max(0, f - winFrames);
    const endW = Math.min(frameCount, f + winFrames);
    let localAvg = 0;
    for (let k = startW; k < endW; k++) {
      localAvg += transient[k] * 0.7 + bass[k] * 0.3;
    }
    localAvg /= Math.max(1, endW - startW);

    const score = transient[f] * 0.7 + bass[f] * 0.3;
    const prevScore = transient[f - 1] * 0.7 + bass[f - 1] * 0.3;
    const nextScore = transient[f + 1] * 0.7 + bass[f + 1] * 0.3;

    if (
      score > localAvg * 1.48 + 0.08 &&
      score >= prevScore &&
      score >= nextScore &&
      f - lastBeatFrame >= minBeatGapFrames
    ) {
      lastBeatFrame = f;
      beatTimesSec.push(f / fps);
      // Generate smooth exponentially decaying beat pulse envelope
      for (let p = 0; p < Math.round(fps * 0.35) && f + p < frameCount; p++) {
        const decay = Math.exp(-p / (fps * 0.1));
        if (decay > beatPulse[f + p]) {
          beatPulse[f + p] = decay;
        }
      }
    }
  }

  // Estimate BPM via median inter-beat interval
  let bpm = 120;
  if (beatTimesSec.length >= 3) {
    const intervals: number[] = [];
    for (let i = 1; i < beatTimesSec.length; i++) {
      const dtBeat = beatTimesSec[i] - beatTimesSec[i - 1];
      if (dtBeat >= 0.26 && dtBeat <= 1.5) intervals.push(dtBeat);
    }
    if (intervals.length > 0) {
      intervals.sort((a, b) => a - b);
      const median = intervals[Math.floor(intervals.length / 2)];
      let est = 60 / median;
      while (est < 72) est *= 2;
      while (est > 175) est /= 2;
      bpm = Math.round(est);
    }
  }

  const result: AudioAnalysisData = {
    mediaId,
    durationSec,
    sampleRateHz: sr,
    fps,
    bpm,
    beatTimesSec,
    volume,
    bass,
    mid,
    treble,
    energy,
    transient,
    beatPulse,
  };
  ANALYSIS_CACHE.set(mediaId, result);
  return result;
}

export async function analyzeAudioFromUrl(
  mediaId: string,
  url: string,
  fps = 60
): Promise<AudioAnalysisData> {
  const existing = ANALYSIS_CACHE.get(mediaId);
  if (existing && existing.fps === fps) return existing;

  const response = await fetch(url);
  const arrayBuffer = await response.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    return analyzeAudioBuffer(mediaId, decoded, fps);
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function sampleAudioParamAtTime(
  analysis: AudioAnalysisData | undefined,
  timeSec: number,
  param: AudioReactiveParam
): number {
  if (!analysis || timeSec < 0 || timeSec > analysis.durationSec) return 0;
  const arr = analysis[param];
  const f = timeSec * analysis.fps;
  const idx = Math.max(0, Math.min(arr.length - 1, Math.floor(f)));
  const next = Math.min(arr.length - 1, idx + 1);
  const frac = f - idx;
  return arr[idx] * (1 - frac) + arr[next] * frac;
}

export function sampleSpectrumBandsAtTime(
  analysis: AudioAnalysisData | undefined,
  timeSec: number,
  barCount = 24
): number[] {
  const count = Math.max(4, Math.min(64, barCount));
  const out = new Array<number>(count).fill(0);
  if (!analysis || timeSec < 0 || timeSec > analysis.durationSec) return out;

  const b = sampleAudioParamAtTime(analysis, timeSec, 'bass');
  const m = sampleAudioParamAtTime(analysis, timeSec, 'mid');
  const t = sampleAudioParamAtTime(analysis, timeSec, 'treble');
  const tr = sampleAudioParamAtTime(analysis, timeSec, 'transient');

  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    let base: number;
    if (u < 0.35) {
      const k = u / 0.35;
      base = b * (1 - k * 0.4) + m * (k * 0.4);
    } else if (u < 0.72) {
      const k = (u - 0.35) / 0.37;
      base = m * (1 - Math.abs(k - 0.5) * 0.35) + b * (1 - k) * 0.25 + t * k * 0.25;
    } else {
      const k = (u - 0.72) / 0.28;
      base = t * (0.75 + 0.25 * (1 - k)) + m * (1 - k) * 0.3;
    }
    // Deterministic spectral ripple driven by transient & band position
    const ripple = 0.85 + 0.22 * Math.sin(u * Math.PI * 5 + timeSec * 12) * (0.4 + tr * 0.6);
    out[i] = Math.max(0.03, Math.min(1, base * ripple));
  }
  return out;
}

export function detectBeatMarkers(
  analysis: AudioAnalysisData,
  frameRate: FrameRate,
  sensitivity = 0.65,
  offsetTicks = 0,
  maxDurationTicks?: Tick
): TimelineMarker[] {
  const markers: TimelineMarker[] = [];
  const keepRatio = Math.max(0.15, Math.min(1, sensitivity));
  const minGapSec = 0.24 + (1 - keepRatio) * 0.36;
  let prevTime = -10;
  let beatIdx = 0;

  for (const tSec of analysis.beatTimesSec) {
    if (tSec - prevTime < minGapSec) continue;
    prevTime = tSec;
    const tick = snapTicksToFrame(offsetTicks + secondsToTicks(tSec), frameRate);
    if (maxDurationTicks !== undefined && tick > maxDurationTicks) break;
    const isDownbeat = beatIdx % 4 === 0;
    markers.push({
      id: createId('mk'),
      timeTicks: tick,
      label: isDownbeat ? `Compás ${Math.floor(beatIdx / 4) + 1}` : `Beat ${beatIdx + 1}`,
      color: isDownbeat ? '#F59E0B' : '#38BDF8',
      kind: isDownbeat ? 'downbeat' : 'beat',
    });
    beatIdx += 1;
  }
  return markers;
}

function applyReactiveCurve(v: number, curve: AudioReactiveCurve): number {
  const c = Math.max(0, Math.min(1, v));
  switch (curve) {
    case 'ease-in':
      return c * c;
    case 'ease-out':
      return 1 - (1 - c) * (1 - c);
    case 'exponential':
      return Math.pow(c, 2.4);
    case 'threshold':
      return c >= 0.48 ? Math.min(1, (c - 0.48) / 0.52) : 0;
    case 'linear':
    default:
      return c;
  }
}

export function evaluateAudioReactiveDelta(
  item: TimelineItem,
  playheadTicks: Tick,
  timeline: TimelineState,
  analyses: ReadonlyMap<string, AudioAnalysisData>
): AudioReactiveDelta {
  if (!item.audioReactive?.enabled || item.audioReactive.bindings.length === 0) {
    return NEUTRAL_REACTIVE_DELTA;
  }

  const delta: AudioReactiveDelta = { ...NEUTRAL_REACTIVE_DELTA };

  for (const b of item.audioReactive.bindings) {
    if (!b.enabled) continue;

    // Resolve matching active audio clip at playheadTicks
    const audioClip = timeline.items.find(
      (c) =>
        (c.type === 'audio' || c.type === 'video') &&
        c.sourceMediaId &&
        !c.audio.muted &&
        playheadTicks >= c.startTicks &&
        playheadTicks <= c.startTicks + c.durationTicks &&
        (b.audioMediaId === 'any' || c.sourceMediaId === b.audioMediaId) &&
        analyses.has(c.sourceMediaId)
    );
    if (!audioClip || !audioClip.sourceMediaId) continue;

    const analysis = analyses.get(audioClip.sourceMediaId);
    if (!analysis) continue;

    const localAudioTicks =
      audioClip.sourceInTicks + (playheadTicks - audioClip.startTicks) * (audioClip.playbackRate ?? 1);
    const timeSec = ticksToSeconds(localAudioTicks);

    // Temporal smoothing by averaging 4 neighboring taps within smoothing window
    const smoothTaps = Math.max(1, Math.round(b.smoothing * 6));
    let rawSum = 0;
    for (let s = 0; s < smoothTaps; s++) {
      rawSum += sampleAudioParamAtTime(analysis, Math.max(0, timeSec - s * 0.016), b.parameter);
    }
    const avgRaw = rawSum / smoothTaps;
    const scaled = Math.max(0, Math.min(1, avgRaw * b.sensitivity));
    const curved = applyReactiveCurve(scaled, b.curve);
    const mapped = b.minValue + (b.maxValue - b.minValue) * curved;
    const weighted = mapped * b.intensity;

    switch (b.target) {
      case 'scale':
        delta.scaleMul *= Math.max(0.1, 1 + weighted);
        break;
      case 'x':
        delta.dx += weighted;
        break;
      case 'y':
        delta.dy += weighted;
        break;
      case 'rotation':
        delta.rotDeg += weighted;
        break;
      case 'opacity':
        delta.opacityMul *= Math.max(0, Math.min(1.5, 1 + weighted));
        break;
      case 'blur':
        delta.blurPx += Math.max(0, weighted);
        break;
      case 'brightness':
        delta.brightnessMul *= Math.max(0.2, 1 + weighted);
        break;
      case 'shadowIntensity':
        delta.shadowMul *= Math.max(0, 1 + weighted);
        break;
      case 'shapeSize':
        delta.shapeSizeMul *= Math.max(0.2, 1 + weighted);
        break;
      case 'outlineThickness':
        delta.outlinePxDelta += weighted;
        break;
      case 'hueShift':
        delta.hueShiftDeg += weighted;
        break;
      case 'stretchSkew':
        delta.skewX += weighted;
        break;
    }
  }

  return delta;
}
