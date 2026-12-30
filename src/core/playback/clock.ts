import type { FrameRate, Tick } from '../../types/time';
import { TICKS_PER_SECOND } from '../../types/time';
import { snapTicksToFrame } from '../timeline/timebase';

/**
 * Playback clock controller synchronized to exact integer Ticks.
 * Uses performance.now() delta accumulation without accumulating frame drift.
 */
export class PlaybackClock {
  private rafId: number | null = null;
  private startPerfMs = 0;
  private startTicks: Tick = 0;
  private running = false;

  start(params: {
    initialTicks: Tick;
    maxTicks: Tick;
    frameRate: FrameRate;
    onTick: (nextTicks: Tick) => void;
    onEnd: () => void;
  }): void {
    this.stop();
    const { initialTicks, maxTicks, frameRate, onTick, onEnd } = params;
    this.startPerfMs = performance.now();
    this.startTicks = initialTicks;
    this.running = true;

    const step = (nowMs: number) => {
      if (!this.running) return;
      const elapsedSeconds = Math.max(0, (nowMs - this.startPerfMs) / 1000);
      const exactTicks = this.startTicks + Math.round(elapsedSeconds * TICKS_PER_SECOND);
      if (exactTicks >= maxTicks) {
        onTick(snapTicksToFrame(maxTicks, frameRate));
        this.running = false;
        this.rafId = null;
        onEnd();
        return;
      }
      onTick(exactTicks);
      this.rafId = requestAnimationFrame(step);
    };

    this.rafId = requestAnimationFrame(step);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }
}
