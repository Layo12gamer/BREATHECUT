import type { Resolution } from '../../types/time';
import type { TimelineItem, TimelineState } from '../../types/timeline';

export type AspectAdaptationStrategy =
  | 'keep-proportions'
  | 'reorganize'
  | 'reposition-text'
  | 'crop-background'
  | 'safe-margins'
  | 'auto-resize';

/**
 * Adapts timeline items cleanly when switching canvas aspect ratios / resolutions.
 */
export function adaptTimelineToAspectRatio(
  timeline: TimelineState,
  oldRes: Resolution,
  newRes: Resolution,
  strategy: AspectAdaptationStrategy = 'reorganize'
): TimelineState {
  if (oldRes.width === newRes.width && oldRes.height === newRes.height) {
    return timeline;
  }

  const rx = newRes.width / Math.max(1, oldRes.width);
  const ry = newRes.height / Math.max(1, oldRes.height);
  const minScale = Math.min(rx, ry);
  const maxScale = Math.max(rx, ry);

  const adaptItem = (item: TimelineItem): TimelineItem => {
    if (item.type === 'audio') return item;

    if (item.type === 'background') {
      return {
        ...item,
        transform: {
          ...item.transform,
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
        },
      };
    }

    if (strategy === 'keep-proportions') {
      return item;
    }

    let nextX = item.transform.x * rx;
    let nextY = item.transform.y * ry;
    let nextScaleX = item.transform.scaleX;
    let nextScaleY = item.transform.scaleY;
    let nextFitMode = item.transform.fitMode;

    if (strategy === 'crop-background' && (item.type === 'image' || item.type === 'video')) {
      nextFitMode = 'cover';
      nextScaleX = item.transform.scaleX;
      nextScaleY = item.transform.scaleY;
    } else if (strategy === 'auto-resize' || strategy === 'reorganize') {
      if (item.type === 'image' || item.type === 'video') {
        const isFullCover = item.transform.fitMode === 'cover';
        const factor = isFullCover ? 1 : Math.max(0.72, Math.min(1.35, minScale / Math.max(0.5, maxScale * 0.85)));
        nextScaleX = Number((item.transform.scaleX * factor).toFixed(3));
        nextScaleY = Number((item.transform.scaleY * factor).toFixed(3));
      } else {
        const scaleFactor = Math.max(0.7, Math.min(1.45, minScale));
        nextScaleX = Number((item.transform.scaleX * scaleFactor).toFixed(3));
        nextScaleY = Number((item.transform.scaleY * scaleFactor).toFixed(3));
      }
    }

    if (strategy === 'safe-margins' || strategy === 'reorganize' || strategy === 'reposition-text') {
      const safeHalfW = newRes.width * 0.36;
      const safeHalfH = newRes.height * 0.36;
      nextX = Math.max(-safeHalfW, Math.min(safeHalfW, nextX));
      nextY = Math.max(-safeHalfH, Math.min(safeHalfH, nextY));
    }

    const basePatched: TimelineItem = {
      ...item,
      transform: {
        ...item.transform,
        x: Math.round(nextX),
        y: Math.round(nextY),
        scaleX: nextScaleX,
        scaleY: nextScaleY,
        fitMode: nextFitMode,
      },
    };

    if (item.type === 'caption' && basePatched.type === 'caption') {
      const isVertical = newRes.height > newRes.width;
      const nextFont = Math.round(Math.max(28, Math.min(76, item.fontSizePx * Math.max(0.78, Math.min(1.2, minScale)))));
      const nextPosY =
        strategy === 'safe-margins' || strategy === 'reposition-text' || strategy === 'reorganize'
          ? isVertical
            ? Math.min(78, Math.max(22, item.positionYPercent))
            : Math.min(86, Math.max(18, item.positionYPercent))
          : item.positionYPercent;
      return {
        ...basePatched,
        fontSizePx: nextFont,
        positionYPercent: nextPosY,
      };
    }

    if (item.type === 'text' && basePatched.type === 'text') {
      const fontScale = strategy === 'reposition-text' ? Math.max(0.75, Math.min(1.25, minScale)) : 1;
      return {
        ...basePatched,
        fontSizePx: Math.round(Math.max(22, item.fontSizePx * fontScale)),
      };
    }

    if (item.type === 'visualizer' && basePatched.type === 'visualizer') {
      return {
        ...basePatched,
        widthPx: Math.round(Math.min(newRes.width * 0.88, Math.max(240, item.widthPx * minScale))),
        heightPx: Math.round(Math.min(newRes.height * 0.72, Math.max(120, item.heightPx * minScale))),
      };
    }

    return basePatched;
  };

  return {
    ...timeline,
    items: timeline.items.map(adaptItem),
  };
}
