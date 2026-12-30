import type { TimelineItem, TimelineState } from '../../types/timeline';

/**
 * Proportionally adapts visual layer positions, shape/visualizer bounds, and typography
 * when switching a project or composition to a new aspect ratio.
 */
export function adaptTimelineToAspectRatio(
  timeline: TimelineState,
  oldW: number,
  oldH: number,
  newW: number,
  newH: number
): TimelineState {
  if (oldW <= 0 || oldH <= 0 || newW <= 0 || newH <= 0) return timeline;
  const rx = newW / oldW;
  const ry = newH / oldH;
  const scaleAvg = Math.min(rx, ry);

  const adaptedItems: TimelineItem[] = timeline.items.map((item) => {
    const nextTransform = {
      ...item.transform,
      x: Math.round(item.transform.x * rx),
      y: Math.round(item.transform.y * ry),
    };

    if (item.type === 'text') {
      return {
        ...item,
        transform: nextTransform,
        fontSizePx: Math.max(16, Math.round(item.fontSizePx * scaleAvg)),
      };
    }
    if (item.type === 'caption') {
      return {
        ...item,
        transform: nextTransform,
        fontSizePx: Math.max(18, Math.round(item.fontSizePx * scaleAvg)),
      };
    }
    if (item.type === 'shape') {
      return {
        ...item,
        transform: nextTransform,
        widthPx: Math.max(16, Math.round(item.widthPx * rx)),
        heightPx: Math.max(8, Math.round(item.heightPx * ry)),
      };
    }
    if (item.type === 'visualizer') {
      return {
        ...item,
        transform: nextTransform,
        widthPx: Math.max(120, Math.round(item.widthPx * rx)),
        heightPx: Math.max(60, Math.round(item.heightPx * ry)),
      };
    }
    if (item.type === 'chart') {
      return {
        ...item,
        transform: nextTransform,
        widthPx: Math.max(200, Math.round(item.widthPx * rx)),
        heightPx: Math.max(120, Math.round(item.heightPx * ry)),
      };
    }
    return {
      ...item,
      transform: nextTransform,
    };
  });

  return {
    ...timeline,
    items: adaptedItems,
  };
}
