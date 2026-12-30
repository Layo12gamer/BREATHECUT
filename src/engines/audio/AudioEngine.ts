import type { IAudioEngine } from '../../types/engines';

/**
 * Audio mixer foundation.
 * Maintains master monitor gain/mute state ready for Web Audio graph integration.
 */
export class AudioEngine implements IAudioEngine {
  private volume = 1;
  private muted = false;

  setMasterVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  setMasterMuted(muted: boolean): void {
    this.muted = muted;
  }

  getState(): { readonly volume: number; readonly muted: boolean } {
    return { volume: this.volume, muted: this.muted };
  }

  dispose(): void {
    // Web Audio graph teardown hook for future audio engine milestones.
  }
}
