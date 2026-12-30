import type { MediaReference } from '../../types/media';
import type { FrameRate, Tick } from '../../types/time';
import { TICKS_PER_SECOND } from '../../types/time';
import type {
  AudioTimelineItem,
  EffectInstance,
  ImageTimelineItem,
  ShapeKind,
  ShapeTimelineItem,
  TextTimelineItem,
  TimelineItem,
  TimelineSection,
  TimelineState,
  TimelineTrack,
  TrackKind,
  TransitionRef,
  VideoTimelineItem,
} from '../../types/timeline';
import { createId } from '../../utils/id';
import { DEFAULT_TRACK_COLOR } from '../project/defaults';
import { frameToTicks, snapTicksToFrame } from './timebase';

const DEFAULT_IMAGE_DURATION_TICKS = 5 * TICKS_PER_SECOND;
const DEFAULT_UNKNOWN_DURATION_TICKS = 5 * TICKS_PER_SECOND;
const MIN_CLIP_FRAMES = 1;

const TRACK_PREFIX: Record<TrackKind, string> = {
  video: 'V',
  audio: 'A',
  image: 'IMG',
  text: 'T',
  shape: 'F',
  layer: 'L',
  composition: 'C',
};

export function createTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  kind: TrackKind,
  options?: { customName?: string; color?: string; parentTrackId?: string | null; category?: string }
): TimelineTrack {
  const sameKindCount = tracks.filter((t) => t.kind === kind).length;
  return {
    id: createId('trk'),
    name: options?.customName ?? `${TRACK_PREFIX[kind]}${sameKindCount + 1}`,
    kind,
    order: tracks.length,
    heightPx: kind === 'audio' ? 56 : kind === 'text' || kind === 'shape' ? 46 : 62,
    muted: false,
    hidden: false,
    locked: false,
    color: options?.color ?? DEFAULT_TRACK_COLOR[kind],
    volume: 1,
    parentTrackId: options?.parentTrackId ?? null,
    category: kind === 'audio' ? (options?.category ?? 'General') : undefined,
    collapsed: false,
  };
}

export function reorderTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  trackId: string,
  direction: 'up' | 'down'
): TimelineTrack[] {
  const sorted = [...tracks].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((t) => t.id === trackId);
  if (idx < 0) return sorted;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return sorted;
  const copy = [...sorted];
  [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
  return copy.map((t, order) => ({ ...t, order }));
}

export function findCompatibleTrack(
  tracks: ReadonlyArray<TimelineTrack>,
  mediaType: MediaReference['type']
): TimelineTrack | null {
  const sorted = [...tracks].sort((a, b) => a.order - b.order);
  if (mediaType === 'audio') {
    return sorted.find((t) => t.kind === 'audio' && !t.locked) ?? null;
  }
  if (mediaType === 'image') {
    return (
      sorted.find((t) => t.kind === 'image' && !t.locked) ??
      sorted.find((t) => t.kind === 'layer' && !t.locked) ??
      sorted.find((t) => t.kind === 'video' && !t.locked) ??
      null
    );
  }
  return (
    sorted.find((t) => t.kind === 'video' && !t.locked) ??
    sorted.find((t) => t.kind === 'composition' && !t.locked) ??
    null
  );
}

export function createClipFromMedia(params: {
  media: MediaReference;
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  defaultImageDurationSec?: number;
}): VideoTimelineItem | AudioTimelineItem | ImageTimelineItem {
  const { media, trackId, layerOrder, frameRate, defaultImageDurationSec } = params;
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, frameRate));
  const imgDuration = defaultImageDurationSec
    ? Math.round(defaultImageDurationSec * TICKS_PER_SECOND)
    : DEFAULT_IMAGE_DURATION_TICKS;
  const rawDuration =
    media.type === 'image'
      ? imgDuration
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
      flipH: false,
      flipV: false,
    },
    opacity: 1,
    layerOrder,
    audio: { gainDb: 0, pan: 0, muted: false },
    effects: [],
    transitions: [],
    animations: [],
  };

  if (media.type === 'audio') return { ...base, type: 'audio' };
  if (media.type === 'image') return { ...base, type: 'image' };
  return { ...base, type: 'video' };
}

export function createTextLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  textContent?: string;
  durationSec?: number;
}): TextTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.round((params.durationSec ?? 4) * TICKS_PER_SECOND);
  return {
    id: createId('clip'),
    type: 'text',
    trackId: params.trackId,
    name: params.textContent?.slice(0, 28) || 'Título',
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
      flipH: false,
      flipV: false,
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    textContent: params.textContent ?? 'Nuevo título',
    fontFamily: 'Manrope',
    fontSizePx: 84,
    fillColor: '#FFFFFF',
    backgroundColor: '',
    align: 'center',
  };
}

export function createShapeLayerClip(params: {
  trackId: string;
  startTicks: Tick;
  layerOrder: number;
  frameRate: FrameRate;
  shapeKind: ShapeKind;
  name?: string;
  durationSec?: number;
}): ShapeTimelineItem {
  const startTicks = Math.max(0, snapTicksToFrame(params.startTicks, params.frameRate));
  const durationTicks = Math.round((params.durationSec ?? 4) * TICKS_PER_SECOND);
  return {
    id: createId('clip'),
    type: 'shape',
    trackId: params.trackId,
    name: params.name ?? (params.shapeKind === 'ellipse' ? 'Círculo' : params.shapeKind === 'line' ? 'Línea' : 'Rectángulo'),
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
      flipH: false,
      flipV: false,
    },
    opacity: 1,
    layerOrder: params.layerOrder,
    audio: { gainDb: 0, pan: 0, muted: true },
    effects: [],
    transitions: [],
    animations: [],
    shapeKind: params.shapeKind,
    widthPx: params.shapeKind === 'line' ? 520 : 320,
    heightPx: params.shapeKind === 'line' ? 8 : 200,
    fillColor: '#3B82F6',
    strokeColor: '#FFFFFF',
    strokeWidthPx: 0,
    cornerRadiusPx: params.shapeKind === 'rounded-rect' ? 28 : 0,
  };
}

export function isTrackCompatibleWithItem(trackKind: TrackKind, itemType: TimelineItem['type']): boolean {
  if (itemType === 'audio') return trackKind === 'audio';
  if (trackKind === 'audio') return false;
  return true;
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

  const isProcedural = item.type === 'image' || item.type === 'text' || item.type === 'shape';
  const clipEnd = item.startTicks + item.durationTicks;
  const minAllowedStart = isProcedural ? 0 : Math.max(0, item.startTicks - item.sourceInTicks);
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
            sourceInTicks: isProcedural ? 0 : entry.sourceInTicks + delta,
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

  const isProcedural = item.type === 'image' || item.type === 'text' || item.type === 'shape';
  let maxEnd = Number.MAX_SAFE_INTEGER;
  if (!isProcedural && sourceMaxDurationTicks !== null && sourceMaxDurationTicks > 0) {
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

  const isProcedural = item.type === 'image' || item.type === 'text' || item.type === 'shape';
  const firstDuration = snapped - item.startTicks;
  const secondDuration = clipEnd - snapped;

  const firstHalf: TimelineItem = {
    ...item,
    durationTicks: firstDuration,
    sourceOutTicks: item.sourceInTicks + firstDuration,
    effects: item.effects.map((e) => ({ ...e, id: e.id })),
    transitions: item.transitions.filter((t) => t.placement === 'in'),
  };

  const secondHalf: TimelineItem = {
    ...item,
    id: createId('clip'),
    startTicks: snapped,
    sourceInTicks: isProcedural ? 0 : item.sourceInTicks + firstDuration,
    sourceOutTicks: isProcedural ? secondDuration : item.sourceInTicks + firstDuration + secondDuration,
    durationTicks: secondDuration,
    effects: item.effects.map((e) => ({ ...e, id: createId('fx'), parameters: { ...e.parameters } })),
    transitions: item.transitions
      .filter((t) => t.placement === 'out')
      .map((t) => ({ ...t, id: createId('tr') })),
  };

  const idx = timeline.items.findIndex((i) => i.id === itemId);
  const nextItems = [...timeline.items];
  nextItems.splice(idx, 1, firstHalf, secondHalf);

  return { ...timeline, items: nextItems };
}

export function cloneTimelineItem(item: TimelineItem, startTicks: Tick, sectionId?: string | null): TimelineItem {
  return {
    ...item,
    id: createId('clip'),
    startTicks,
    sectionId: sectionId ?? null,
    transform: { ...item.transform },
    audio: { ...item.audio },
    effects: item.effects.map((fx) => ({
      ...fx,
      id: createId('fx'),
      parameters: { ...fx.parameters },
    })),
    transitions: item.transitions.map((tr) => ({
      ...tr,
      id: createId('tr'),
      parameters: tr.parameters ? { ...tr.parameters } : undefined,
    })),
    animations: item.animations.map((track) => ({
      ...track,
      keyframes: track.keyframes.map((kf) => ({ ...kf, id: createId('kf') })),
    })),
  };
}

export function duplicateTimelineItems(
  timeline: TimelineState,
  clipIds: ReadonlyArray<string>,
  frameRate: FrameRate
): { timeline: TimelineState; newClipIds: string[] } {
  const originals = timeline.items.filter((i) => clipIds.includes(i.id));
  if (originals.length === 0) return { timeline, newClipIds: [] };

  const minStart = Math.min(...originals.map((i) => i.startTicks));
  const maxEnd = Math.max(...originals.map((i) => i.startTicks + i.durationTicks));
  const span = maxEnd - minStart;

  const clones = originals.map((orig) =>
    cloneTimelineItem(
      orig,
      snapTicksToFrame(orig.startTicks + span, frameRate),
      null
    )
  );

  return {
    timeline: { ...timeline, items: [...timeline.items, ...clones] },
    newClipIds: clones.map((c) => c.id),
  };
}

export function createSectionFromClips(
  timeline: TimelineState,
  clipIds: ReadonlyArray<string>,
  name: string,
  color: string
): { timeline: TimelineState; section: TimelineSection | null } {
  const members = timeline.items.filter((i) => clipIds.includes(i.id));
  if (members.length === 0) return { timeline, section: null };

  const startTicks = Math.min(...members.map((m) => m.startTicks));
  const endTicks = Math.max(...members.map((m) => m.startTicks + m.durationTicks));
  const section: TimelineSection = {
    id: createId('sec'),
    name: name.trim() || 'Sección',
    color,
    startTicks,
    endTicks,
    clipIds: members.map((m) => m.id),
  };

  const memberSet = new Set(section.clipIds);
  const nextItems = timeline.items.map((item) =>
    memberSet.has(item.id) ? { ...item, sectionId: section.id } : item
  );

  return {
    timeline: {
      ...timeline,
      items: nextItems,
      sections: [...(timeline.sections ?? []), section],
    },
    section,
  };
}

/**
 * Independently duplicates a complete section: clones every member clip,
 * relative timing, tracks, effects, transitions, and properties with fresh IDs.
 */
export function duplicateSection(
  timeline: TimelineState,
  sectionId: string,
  frameRate: FrameRate
): { timeline: TimelineState; newSection: TimelineSection | null; newClipIds: string[] } {
  const section = (timeline.sections ?? []).find((s) => s.id === sectionId);
  if (!section) return { timeline, newSection: null, newClipIds: [] };

  const memberSet = new Set(section.clipIds);
  const members = timeline.items.filter((i) => memberSet.has(i.id) || i.sectionId === sectionId);
  if (members.length === 0) return { timeline, newSection: null, newClipIds: [] };

  const minStart = Math.min(...members.map((m) => m.startTicks));
  const maxEnd = Math.max(...members.map((m) => m.startTicks + m.durationTicks));
  const span = Math.max(frameToTicks(1, frameRate), maxEnd - minStart);
  const targetStart = snapTicksToFrame(maxEnd, frameRate);
  const newSectionId = createId('sec');

  const clones = members.map((m) => {
    const relativeOffset = m.startTicks - minStart;
    return cloneTimelineItem(m, targetStart + relativeOffset, newSectionId);
  });

  const newSection: TimelineSection = {
    id: newSectionId,
    name: `${section.name} (Copia)`,
    color: section.color,
    startTicks: targetStart,
    endTicks: targetStart + span,
    clipIds: clones.map((c) => c.id),
  };

  return {
    timeline: {
      ...timeline,
      items: [...timeline.items, ...clones],
      sections: [...(timeline.sections ?? []), newSection],
    },
    newSection,
    newClipIds: clones.map((c) => c.id),
  };
}

export function applyEffectInstance(
  item: TimelineItem,
  effect: EffectInstance
): TimelineItem {
  return {
    ...item,
    effects: [...item.effects, effect],
  };
}

export function applyTransitionInstance(
  item: TimelineItem,
  transition: TransitionRef
): TimelineItem {
  // Replace existing transition at same placement (in or out) to stay deterministic.
  const filtered = item.transitions.filter((t) => t.placement !== transition.placement);
  return {
    ...item,
    transitions: [...filtered, transition],
  };
}

export function computeTimelineDurationTicks(timeline: TimelineState): Tick {
  let maxEnd = 0;
  for (const item of timeline.items) {
    const end = item.startTicks + item.durationTicks;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

export function isTrackEffectivelyHidden(
  track: TimelineTrack,
  trackMap: ReadonlyMap<string, TimelineTrack>
): boolean {
  if (track.hidden) return true;
  if (track.parentTrackId) {
    const parent = trackMap.get(track.parentTrackId);
    if (parent && parent.hidden) return true;
  }
  return false;
}

/**
 * Returns active enabled items at a given tick ordered bottom-to-top for visual composition.
 */
export function getActiveItemsAtTick(timeline: TimelineState, tick: Tick): TimelineItem[] {
  const trackMap = new Map(timeline.tracks.map((t) => [t.id, t]));
  return timeline.items
    .filter((item) => {
      if (!item.enabled) return false;
      const track = trackMap.get(item.trackId);
      if (!track || isTrackEffectivelyHidden(track, trackMap)) return false;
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
