import { TICKS_PER_SECOND, type FrameIndex, type FrameRate, type Tick } from '../../types/time';

export { TICKS_PER_SECOND };

/**
 * Exact integer tick <-> frame <-> timecode conversion utilities.
 * Editing operations MUST operate on integer Ticks, never raw floating-point seconds.
 */

export function secondsToTicks(seconds: number): Tick {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  return Math.round(seconds * TICKS_PER_SECOND);
}

export function ticksToSeconds(ticks: Tick): number {
  return ticks / TICKS_PER_SECOND;
}

export function msToTicks(ms: number): Tick {
  if (!Number.isFinite(ms) || ms < 0) return 0;
  return Math.round((ms / 1000) * TICKS_PER_SECOND);
}

export function ticksPerFrame(frameRate: FrameRate): number {
  return (TICKS_PER_SECOND * frameRate.denominator) / frameRate.numerator;
}

export function frameToTicks(frame: FrameIndex, frameRate: FrameRate): Tick {
  const safeFrame = Math.max(0, Math.round(frame));
  return Math.round((safeFrame * frameRate.denominator * TICKS_PER_SECOND) / frameRate.numerator);
}

export function ticksToFrame(ticks: Tick, frameRate: FrameRate): FrameIndex {
  const safeTicks = Math.max(0, Math.round(ticks));
  return Math.floor((safeTicks * frameRate.numerator) / (frameRate.denominator * TICKS_PER_SECOND));
}

export function snapTicksToFrame(ticks: Tick, frameRate: FrameRate): Tick {
  const safeTicks = Math.max(0, Math.round(ticks));
  const nearestFrame = Math.round(
    (safeTicks * frameRate.numerator) / (frameRate.denominator * TICKS_PER_SECOND)
  );
  return frameToTicks(nearestFrame, frameRate);
}

export function clampTicks(value: Tick, min: Tick, max: Tick): Tick {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Format exact integer ticks as SMPTE-style non-drop timecode (HH:MM:SS:FF).
 */
export function formatTimecode(ticks: Tick, frameRate: FrameRate): string {
  const safeTicks = Math.max(0, Math.round(ticks));
  const nominalFps = Math.max(1, Math.round(frameRate.numerator / frameRate.denominator));
  const totalFrames = ticksToFrame(safeTicks, frameRate);

  const frames = totalFrames % nominalFps;
  const totalSeconds = Math.floor(totalFrames / nominalFps);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(frames)}`;
}

/**
 * Format compact ruler/clip duration (e.g., 00:05.00 or 01:24:12).
 */
export function formatShortDuration(ticks: Tick): string {
  const totalSec = Math.max(0, ticks / TICKS_PER_SECOND);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = Math.floor(totalSec % 60);
  const centis = Math.floor((totalSec - Math.floor(totalSec)) * 100);
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}.${pad(centis)}`;
}

export function formatRulerTick(ticks: Tick, showFrames: boolean, frameRate: FrameRate): string {
  if (showFrames) {
    return formatTimecode(ticks, frameRate);
  }
  const totalSec = Math.max(0, Math.round(ticks / TICKS_PER_SECOND));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}
