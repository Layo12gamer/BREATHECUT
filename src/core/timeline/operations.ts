import type { MediaReference } from '../../types/media';
import type { FrameRate, Tick } from '../../types/time';
import { TICKS_PER_SECOND } from '../../types/time';
import type {
  AudioTimelineItem,
  ImageTimelineItem,
  TextTimelineItem,
  TimelineItem,
  TimelineState,
  TimelineTrack,
  TrackKind,
  VideoTimelineItem,
} from '../../types/timeline';
import { createId } from '../../utils/id';
import { frameToTicks, snapTicksToFrame } from './timebase';

const DEFAULT_IMAGE_DURATION_TICKS = 5 * TICKS_PER_SECOND;
const DEFAULT_UNKNOWN_DURATION_TICKS = 5 * TICKS_PER_SECOND;
const MIN_CLIP_FRAMES = 1;

export function createTrack(tracks: ReadonlyArray<TimelineTrack>, kind: TrackKind, customName?: string): TimelineTrack {
  const sameKindCount = tracks.filter((t) => t.kind === kind).length;
  const prefix = kind === 'video' ? 'V' : kind === 'audio' ? 'A' : 'L';
  return {
    id: createId('trk'),
    name: customName ?? `${prefix}${sameKindCount + 1}`,
    kind,
    order: tracks.length,
    heightPx: kind === 'audio' ? 52 : kind === 'layer' ? 46 : 64,
    muted: false,
    hidden: false,
    locked: false,
  };
}

export function findCompatibleTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  mediaType: MediaReference['type']
): TimelineTrack | null {
  if (mediaType === 'audio') {
    return tracks.find((t) => t.kind === 'audio' && !t.locked) ?? null;
  }
  if (mediaType === 'image') {
    return (
      tracks.find((t) => t.kind === 'layer' && !t.locked) ??
      tracks.find((t) => t.kind === 'video' && !t.locked) ??
      null
    );
  }
  return tracks.find((t) => t.kind === 'video' && !t.locked) ?? null;
}

export function createClipFromMedia(params: {
  media: MediaReference;
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
}): VideoTimelineItem | AudioTimelineItem | ImageTimelineItem {
  const { media, trackId, layerOrder, frameRate } = params;
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, frameRate));
  const rawDuration =
    media.type === 'image'
      ? DEFAULT_IMAGE_DURATION_TICKS
      : media.durationTicks && media.durationTicks > 0
        ? media.durationTicks
        : DEFAULT_UNKNOWN_DURATION_TICKS;
  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const durationTicks = Math.max(minDuration, snapTicksToFrame(rawDuration, frameRate));

  const base = {
    id: createId('clip'),
    trackId,
    name: media.displayName,
    sourceMediaId: media.id,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotationDeg: 0,
      anchorX: 0.5,
      anchorY: 0.5,
    },
    opacity: 1,
    layerOrder,
    audio: {
      gainDb: 0,
      pan: 0,
      muted: false,
    },
    effects: [],
    transitions: [],
    animations: [],
  };

  if (media.type === 'audio') {
    return { ...base, type: 'audio' };
  }
  if (media.type === 'image') {
    return { ...base, type: 'image' };
  }
  return { ...base, type: 'video' };
}

export function createTextLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  textContent?: string;
}): TextTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = 4 * TICKS_PER_SECOND;
  return {
    id: createId('clip'),
    type: 'text',
    trackId: params.trackId,
    name: 'Text Layer',
    sourceMediaId: null,
    startTicks,
    sourceInTicks: 0,
    sourceOutTicks: durationTicks,
    durationTicks,
    enabled: true,
    locked: false,
    transform: {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotationDeg: 0,
      anchorX: 0.5,
      anchorY: 0.5,
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    textContent: params.textContent ?? 'Title',
    fontFamily: 'Manrope',
    fontSizePx: 72,
    fillColor: '#FFFFFF',
  };
}

export function isTrackCompatibleWithItem(trackKind: TrackKind, itemType: TimelineItem['type']): boolean {
  if (itemType === 'audio') return trackKind === 'audio';
  if (itemType === 'video') return trackKind === 'video' || trackKind === 'layer';
  return trackKind === 'layer' || trackKind === 'video';
}

export function moveTimelineItem(
  timeline: TimelineState,
  itemId: string,
  targetTrackId: string,
  rawStartTicks: Tick,
  frameRate: FrameRate
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  const track = timeline.tracks.find((t) => t.id === targetTrackId);
  if (!item || !track || item.locked || track.locked) return timeline;
  if (!isTrackCompatibleWithItem(track.kind, item.type)) return timeline;

  const nextStart = timeline.snappingEnabled
    ? Math.max(0, snapTicksToFrame(rawStartTicks, frameRate))
    : Math.max(0, Math.round(rawStartTicks));

  return {
    ...timeline,
    items: timeline.items.map((entry) =>
      entry.id === itemId ? { ...entry, trackId: targetTrackId, startTicks: nextStart } : entry
    ),
  };
}

export function trimTimelineItemLeft(
  timeline: TimelineState,
  itemId: string,
  rawNewStartTicks: Tick,
  frameRate: FrameRate
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  if (!item || item.locked) return timeline;

  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const snappedStart = timeline.snappingEnabled
    ? snapTicksToFrame(rawNewStartTicks, frameRate)
    : Math.round(rawNewStartTicks);

  const clipEnd = item.startTicks + item.durationTicks;
  const minAllowedStart = Math.max(0, item.startTicks - item.sourceInTicks);
  const maxAllowedStart = clipEnd - minDuration;
  const clampedStart = Math.max(minAllowedStart, Math.min(maxAllowedStart, snappedStart));
  const delta = clampedStart - item.startTicks;

  if (delta === 0) return timeline;

  return {
    ...timeline,
    items: timeline.items.map((entry) =>
      entry.id === itemId
        ? {
            ...entry,
            startTicks: clampedStart,
            sourceInTicks: entry.type === 'image' || entry.type === 'text' ? 0 : entry.sourceInTicks + delta,
            durationTicks: entry.durationTicks - delta,
          }
        : entry
    ),
  };
}

export function trimTimelineItemRight(
  timeline: TimelineState,
  itemId: string,
  rawNewEndTicks: Tick,
  frameRate: FrameRate,
  sourceMaxDurationTicks: Tick | null
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  if (!item || item.locked) return timeline;

  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const snappedEnd = timeline.snappingEnabled
    ? snapTicksToFrame(rawNewEndTicks, frameRate)
    : Math.round(rawNewEndTicks);

  let maxEnd = Number.MAX_SAFE_INTEGER;
  if (item.type !== 'image' && item.type !== 'text' && sourceMaxDurationTicks !== null && sourceMaxDurationTicks > 0) {
    maxEnd = item.startTicks + (sourceMaxDurationTicks - item.sourceInTicks);
  }

  const clampedEnd = Math.max(item.startTicks + minDuration, Math.min(maxEnd, snappedEnd));
  const nextDuration = clampedEnd - item.startTicks;

  if (nextDuration === item.durationTicks) return timeline;

  return {
    ...timeline,
    items: timeline.items.map((entry) =>
      entry.id === itemId
        ? {
            ...entry,
            durationTicks: nextDuration,
            sourceOutTicks: entry.sourceInTicks + nextDuration,
          }
        : entry
    ),
  };
}

export function splitTimelineItemAtTick(
  timeline: TimelineState,
  itemId: string,
  splitTicks: Tick,
  frameRate: FrameRate
): TimelineState {
  const item = timeline.items.find((i) => i.id === itemId);
  if (!item || item.locked) return timeline;

  const snapped = snapTicksToFrame(splitTicks, frameRate);
  const minDuration = frameToTicks(MIN_CLIP_FRAMES, frameRate);
  const clipEnd = item.startTicks + item.durationTicks;

  if (snapped <= item.startTicks + minDuration || snapped >= clipEnd - minDuration) {
    return timeline;
  }

  const firstDuration = snapped - item.startTicks;
  const secondDuration = clipEnd - snapped;

  const firstHalf: TimelineItem = {
    ...item,
    durationTicks: firstDuration,
    sourceOutTicks: item.sourceInTicks + firstDuration,
  };

  const secondHalf: TimelineItem = {
    ...item,
    id: createId('clip'),
    startTicks: snapped,
    sourceInTicks:
      item.type === 'image' || item.type === 'text' ? 0 : item.sourceInTicks + firstDuration,
    sourceOutTicks:
      item.type === 'image' || item.type === 'text'
        ? secondDuration
        : item.sourceInTicks + firstDuration + secondDuration,
    durationTicks: secondDuration,
  };

  const idx = timeline.items.findIndex((i) => i.id === itemId);
  const nextItems = [...timeline.items];
  nextItems.splice(idx, 1, firstHalf, secondHalf);

  return { ...timeline, items: nextItems };
}

export function computeTimelineDurationTicks(timeline: TimelineState): Tick {
  let maxEnd = 0;
  for (const item of timeline.items) {
    const end = item.startTicks + item.durationTicks;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

/**
 * Returns active enabled items at a given tick ordered from bottom visual layer to top.
 */
export function getActiveItemsAtTick(timeline: TimelineState, tick: Tick): TimelineItem[] {
  const trackMap = new Map(timeline.tracks.map((t) => [t.id, t]));
  return timeline.items
    .filter((item) => {
      if (!item.enabled) return false;
      const track = trackMap.get(item.trackId);
      if (!track || track.hidden) return false;
      return tick >= item.startTicks && tick < item.startTicks + item.durationTicks;
    })
    .sort((a, b) => {
      const ta = trackMap.get(a.trackId);
      const tb = trackMap.get(b.trackId);
      const orderDiff = (tb?.order ?? 0) - (ta?.order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return a.layerOrder - b.layerOrder;
    });
}
