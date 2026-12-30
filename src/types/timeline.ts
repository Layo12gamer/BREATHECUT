import type { Tick } from './time';

/**
 * Extended hybrid timeline track types supporting track-based media editing,
 * visual layers, shapes, text, and nested compositions.
 */
export type TrackKind = 'video' | 'audio' | 'image' | 'text' | 'shape' | 'layer' | 'composition';

export interface TimelineTrack {
  readonly id: string;
  readonly name: string;
  readonly kind: TrackKind;
  readonly order: number;
  readonly heightPx: number;
  readonly muted: boolean;
  readonly hidden: boolean;
  readonly locked: boolean;
  /** Optional custom identifying color hex for track header & clips. */
  readonly color?: string;
  /** Audio track volume (0..2, 1.0 = 0 dB). */
  readonly volume?: number;
  /** Optional hierarchical parent track ID (sublayer / related track). */
  readonly parentTrackId?: string | null;
  /** Optional collapsible group ID. */
  readonly groupId?: string | null;
  /** Audio category label for organizational grouping (e.g., Voz, Música, SFX). */
  readonly category?: string;
  /** Collapse state for parent tracks with sublayers. */
  readonly collapsed?: boolean;
}

export type TimelineItemType =
  | 'video'
  | 'audio'
  | 'image'
  | 'text'
  | 'shape'
  | 'overlay'
  | 'composition';

export type ShapeKind = 'rectangle' | 'ellipse' | 'line' | 'rounded-rect';

export interface ClipTransform {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly rotationDeg: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly flipH?: boolean;
  readonly flipV?: boolean;
}

export interface ClipAudioSettings {
  readonly gainDb: number;
  readonly pan: number;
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
  readonly parameters?: Record<string, number | string | boolean>;
}

export interface KeyframePoint {
  readonly id: string;
  readonly timeTicks: Tick;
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
  readonly sourceMediaId: string | null;
  readonly startTicks: Tick;
  readonly sourceInTicks: Tick;
  readonly sourceOutTicks: Tick;
  readonly durationTicks: Tick;
  readonly enabled: boolean;
  readonly locked: boolean;
  readonly transform: ClipTransform;
  readonly opacity: number;
  readonly layerOrder: number;
  readonly audio: ClipAudioSettings;
  readonly effects: ReadonlyArray<EffectInstance>;
  readonly transitions: ReadonlyArray<TransitionRef>;
  readonly animations: ReadonlyArray<KeyframeTrack>;
  /** Optional section grouping ID. */
  readonly sectionId?: string | null;
  /** Optional custom clip color override. */
  readonly color?: string;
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
  readonly backgroundColor?: string;
  readonly align?: 'left' | 'center' | 'right';
}

export interface ShapeTimelineItem extends TimelineItemBase {
  readonly type: 'shape';
  readonly shapeKind: ShapeKind;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly strokeWidthPx: number;
  readonly cornerRadiusPx: number;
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
  | ShapeTimelineItem
  | OverlayTimelineItem
  | CompositionTimelineItem;

/**
 * Named timeline section (grouping) that can be independently duplicated
 * with all member clips, relative timing, effects, transitions, and properties.
 */
export interface TimelineSection {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly startTicks: Tick;
  readonly endTicks: Tick;
  readonly clipIds: ReadonlyArray<string>;
}

export interface TimelineState {
  readonly id: string;
  readonly name: string;
  readonly tracks: ReadonlyArray<TimelineTrack>;
  readonly items: ReadonlyArray<TimelineItem>;
  readonly sections?: ReadonlyArray<TimelineSection>;
  readonly zoomPixelsPerSecond: number;
  readonly snappingEnabled: boolean;
}
