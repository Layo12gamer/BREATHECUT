/**
 * Exact integer rational timebase model.
 * Prevents floating-point drift across NTSC (23.976, 29.97, 59.94)
 * and standard integer frame rates (24, 25, 30, 50, 60, 120).
 */

/** High-resolution integer ticks per second (LCM-friendly for 24/25/30/48/50/60/90/120 & audio sample alignment). */
export const TICKS_PER_SECOND = 240_000;

/** Integer tick position or duration in timeline timebase units. */
export type Tick = number;

/** Rational frame rate represented as exact integer numerator / denominator. */
export interface FrameRate {
  readonly numerator: number;
  readonly denominator: number;
  readonly label: string;
}

/** Integer frame index inside a specific FrameRate. */
export type FrameIndex = number;

export interface Resolution {
  readonly width: number;
  readonly height: number;
}
