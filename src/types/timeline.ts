import type { Tick } from './time';

/**
 * Hybrid timeline track types supporting track-based media editing
 * and flexible visual composition layers.
 */
export type TrackKind = 'video' | 'audio' | 'layer';

export interface TimelineTrack {
  readonly id: string;
  readonly name: string;
  readonly kind: TrackKind;
  readonly order: number;
  readonly heightPx: number;
  readonly muted: boolean;
  readonly hidden: boolean;
  readonly locked: boolean;
}

export type TimelineItemType =
  | 'video'
  | 'audio'
  | 'image'
  | 'text'
  | 'overlay'
  | 'composition';

export interface ClipTransform {
  readonly x: number; // px offset from canvas center
  readonly y: number; // px offset from canvas center
  readonly scaleX: number; // 1.0 = 100%
  readonly scaleY: number; // 1.0 = 100%
  readonly rotationDeg: number;
  readonly anchorX: number; // normalized 0..1
  readonly anchorY: number; // normalized 0..1
}

export interface ClipAudioSettings {
  readonly gainDb: number; // 0 dB default
  readonly pan: number; // -1..1
  readonly muted: boolean;
}

export interface EffectInstance {
  readonly id: string;
  readonly effectId: string;
  readonly enabled: boolean;
  readonly parameters: Record<string, number | string | boolean>;
}

export interface TransitionRef {
  readonly id: string;
  readonly transitionId: string;
  readonly durationTicks: Tick;
  readonly placement: 'in' | 'out';
}

export interface KeyframePoint {
  readonly id: string;
  readonly timeTicks: Tick; // relative to clip start
  readonly value: number;
  readonly interpolation: 'linear' | 'ease-in' | 'ease-out' | 'bezier';
}

export interface KeyframeTrack {
  readonly property: string;
  readonly keyframes: ReadonlyArray<KeyframePoint>;
}

export interface TimelineItemBase {
  readonly id: string;
  readonly type: TimelineItemType;
  readonly trackId: string;
  readonly name: string;
  /** Linked media reference ID (null for procedural items such as text or compositions). */
  readonly sourceMediaId: string | null;
  /** Clip start on timeline in exact integer Ticks. */
  readonly startTicks: Tick;
  /** Source in-point in exact integer Ticks. */
  readonly sourceInTicks: Tick;
  /** Source out-point in exact integer Ticks. */
  readonly sourceOutTicks: Tick;
  /** Visible timeline duration in exact integer Ticks (sourceOutTicks - sourceInTicks for non-retimed clips). */
  readonly durationTicks: Tick;
  readonly enabled: boolean;
  readonly locked: boolean;
  readonly transform: ClipTransform;
  readonly opacity: number; // 0..1
  readonly layerOrder: number;
  readonly audio: ClipAudioSettings;
  readonly effects: ReadonlyArray<EffectInstance>;
  readonly transitions: ReadonlyArray<TransitionRef>;
  readonly animations: ReadonlyArray<KeyframeTrack>;
}

export interface VideoTimelineItem extends TimelineItemBase {
  readonly type: 'video';
  readonly sourceMediaId: string;
}

export interface AudioTimelineItem extends TimelineItemBase {
  readonly type: 'audio';
  readonly sourceMediaId: string;
}

export interface ImageTimelineItem extends TimelineItemBase {
  readonly type: 'image';
  readonly sourceMediaId: string;
}

export interface TextTimelineItem extends TimelineItemBase {
  readonly type: 'text';
  readonly textContent: string;
  readonly fontFamily: string;
  readonly fontSizePx: number;
  readonly fillColor: string;
}

export interface OverlayTimelineItem extends TimelineItemBase {
  readonly type: 'overlay';
}

export interface CompositionTimelineItem extends TimelineItemBase {
  readonly type: 'composition';
  readonly nestedTimelineId: string;
}

export type TimelineItem =
  | VideoTimelineItem
  | AudioTimelineItem
  | ImageTimelineItem
  | TextTimelineItem
  | OverlayTimelineItem
  | CompositionTimelineItem;

export interface TimelineState {
  readonly id: string;
  readonly name: string;
  readonly tracks: ReadonlyArray<TimelineTrack>;
  readonly items: ReadonlyArray<TimelineItem>;
  readonly zoomPixelsPerSecond: number;
  readonly snappingEnabled: boolean;
}
