import type { MediaReference } from './media';
import type { BreatheCutProject } from './project';
import type { Tick } from './time';
import type { TimelineItem } from './timeline';

export type PreviewBackendKind = 'webgl2' | 'canvas2d' | 'none';

export interface PreviewRenderStatus {
  readonly backend: PreviewBackendKind;
  readonly webCodecsAvailable: boolean;
  readonly activeFrameTicks: Tick;
  readonly activeClipCount: number;
  readonly missingClipCount: number;
  readonly message: string | null;
}

export interface IPreviewEngine {
  readonly backend: PreviewBackendKind;
  attachCanvas(canvas: HTMLCanvasElement): void;
  detachCanvas(): void;
  renderFrame(params: {
    project: BreatheCutProject;
    playheadTicks: Tick;
    activeItems: ReadonlyArray<TimelineItem>;
    mediaMap: ReadonlyMap<string, MediaReference>;
    mediaElements: ReadonlyMap<string, HTMLVideoElement | HTMLImageElement>;
    isPlaying: boolean;
  }): PreviewRenderStatus;
  dispose(): void;
}

export interface EffectDefinition {
  readonly id: string;
  readonly name: string;
  readonly category: 'color' | 'blur' | 'stylize' | 'transform' | 'audio';
  readonly implemented: boolean;
}

export interface IEffectsEngine {
  listEffects(): ReadonlyArray<EffectDefinition>;
  isEffectAvailable(effectId: string): boolean;
}

export interface IAnimationEngine {
  evaluateProperty(item: TimelineItem, property: string, localTimeTicks: Tick, fallback: number): number;
}

export interface IAudioEngine {
  setMasterVolume(volume: number): void;
  setMasterMuted(muted: boolean): void;
  getState(): { readonly volume: number; readonly muted: boolean };
  dispose(): void;
}

export interface RenderCapabilities {
  readonly available: boolean;
  readonly exportImplemented: boolean;
  readonly backendName: string;
  readonly reason: string;
}

export interface IRenderEngine {
  getCapabilities(): Promise<RenderCapabilities>;
}
