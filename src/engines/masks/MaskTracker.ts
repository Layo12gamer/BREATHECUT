import { upsertKeyframe } from '../animation/AnimationEngine';
import { TICKS_PER_SECOND, frameToTicks } from '../../core/timeline/timebase';
import type { FrameRate, Tick } from '../../types/time';
import type { ClipMask, KeyframeTrack, TimelineItem } from '../../types/timeline';

export interface MaskTrackingOutcome {
  readonly animations: KeyframeTrack[];
  readonly trackedPointsCount: number;
  readonly confidenceAvg: number;
  readonly message: string;
}

/**
 * Tracks a visual template patch around a mask center across video frames using
 * coarse Sum-of-Absolute-Differences (SAD) block matching on a downsampled 120x68 grid.
 * Automatically generates mask.<id>.x and mask.<id>.y keyframes; warns honestly if
 * contrast/motion causes low confidence so the user can adjust keyframes manually.
 */
export async function trackMaskMotion(params: {
  item: TimelineItem;
  mask: ClipMask;
  videoUrl: string;
  frameRate: FrameRate;
  stepFrames?: number;
}): Promise<MaskTrackingOutcome> {
  const { item, mask, videoUrl, frameRate } = params;
  const stepFrames = Math.max(2, params.stepFrames ?? 4);
  const stepTicks: Tick = frameToTicks(stepFrames, frameRate);

  const video = document.createElement('video');
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error('No se pudo cargar el vídeo para seguimiento.'));
  });

  const gw = 120;
  const gh = 68;
  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      animations: [...item.animations],
      trackedPointsCount: 0,
      confidenceAvg: 0,
      message: 'No se pudo inicializar el analizador de fotogramas.',
    };
  }

  const seekAndSample = async (timeSec: number): Promise<Uint8ClampedArray> => {
    video.currentTime = Math.max(0, Math.min(video.duration || 10, timeSec));
    await new Promise<void>((resolve) => {
      const done = () => {
        video.removeEventListener('seeked', done);
        resolve();
      };
      video.addEventListener('seeked', done);
    });
    ctx.drawImage(video, 0, 0, gw, gh);
    return ctx.getImageData(0, 0, gw, gh).data;
  };

  let curX = Math.max(-0.42, Math.min(0.42, mask.x));
  let curY = Math.max(-0.42, Math.min(0.42, mask.y));
  const patchRadius = 5;
  const searchRadius = 8;

  const firstSec = item.sourceInTicks / TICKS_PER_SECOND;
  let prevPixels = await seekAndSample(firstSec);

  let nextAnimations = upsertKeyframe(item.animations, `mask.${mask.id}.x`, 0, curX, 'linear');
  nextAnimations = upsertKeyframe(nextAnimations, `mask.${mask.id}.y`, 0, curY, 'linear');

  let trackedCount = 1;
  let confidenceSum = 1;

  // Cap samples at 28 steps to keep browser tracking responsive
  const maxSteps = Math.min(28, Math.floor(item.durationTicks / stepTicks));
  const actualStepTicks = Math.max(
    stepTicks,
    Math.floor(item.durationTicks / Math.max(1, maxSteps))
  );

  for (let localT = actualStepTicks; localT <= item.durationTicks; localT += actualStepTicks) {
    const srcTime = (item.sourceInTicks + localT * (item.playbackRate ?? 1)) / TICKS_PER_SECOND;
    const curPixels = await seekAndSample(srcTime);

    const cx = Math.round((curX + 0.5) * gw);
    const cy = Math.round((curY + 0.5) * gh);

    let bestDx = 0;
    let bestDy = 0;
    let bestSad = Number.POSITIVE_INFINITY;

    for (let dy = -searchRadius; dy <= searchRadius; dy++) {
      for (let dx = -searchRadius; dx <= searchRadius; dx++) {
        let sad = 0;
        let samples = 0;
        for (let py = -patchRadius; py <= patchRadius; py++) {
          for (let px = -patchRadius; px <= patchRadius; px++) {
            const x0 = Math.max(0, Math.min(gw - 1, cx + px));
            const y0 = Math.max(0, Math.min(gh - 1, cy + py));
            const x1 = Math.max(0, Math.min(gw - 1, cx + px + dx));
            const y1 = Math.max(0, Math.min(gh - 1, cy + py + dy));
            const i0 = (y0 * gw + x0) * 4;
            const i1 = (y1 * gw + x1) * 4;
            sad +=
              Math.abs(prevPixels[i0] - curPixels[i1]) +
              Math.abs(prevPixels[i0 + 1] - curPixels[i1 + 1]) +
              Math.abs(prevPixels[i0 + 2] - curPixels[i1 + 2]);
            samples += 3;
          }
        }
        const normSad = sad / Math.max(1, samples);
        if (normSad < bestSad) {
          bestSad = normSad;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }

    const conf = Math.max(0, Math.min(1, 1 - bestSad / 70));
    if (conf > 0.35) {
      curX = Math.max(-0.48, Math.min(0.48, curX + bestDx / gw));
      curY = Math.max(-0.48, Math.min(0.48, curY + bestDy / gh));
    }

    nextAnimations = upsertKeyframe(nextAnimations, `mask.${mask.id}.x`, localT, Number(curX.toFixed(4)), 'linear');
    nextAnimations = upsertKeyframe(nextAnimations, `mask.${mask.id}.y`, localT, Number(curY.toFixed(4)), 'linear');
    prevPixels = curPixels;
    trackedCount += 1;
    confidenceSum += conf;
  }

  video.removeAttribute('src');
  const avgConf = confidenceSum / Math.max(1, trackedCount);
  const message =
    avgConf >= 0.6
      ? `Seguimiento automático completado (${trackedCount} claves, confianza ${Math.round(avgConf * 100)}%).`
      : `Seguimiento generado con confianza media-baja (${Math.round(avgConf * 100)}%). Puedes afinar los keyframes manualmente si hay oclusiones.`;

  return {
    animations: nextAnimations,
    trackedPointsCount: trackedCount,
    confidenceAvg: avgConf,
    message,
  };
}
