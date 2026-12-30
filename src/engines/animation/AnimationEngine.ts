import type { IAnimationEngine } from '../../types/engines';
import type { Tick } from '../../types/time';
import type { TimelineItem } from '../../types/timeline';

/**
 * Keyframe animation evaluator foundation.
 * Supports linear interpolation when future UI writes keyframes onto timeline items.
 */
export class AnimationEngine implements IAnimationEngine {
  evaluateProperty(
    item: TimelineItem,
    property: string,
    localTimeTicks: Tick,
    fallback: number
  ): number {
    const track = item.animations.find((t) => t.property === property);
    if (!track || track.keyframes.length === 0) return fallback;

    const sorted = [...track.keyframes].sort((a, b) => a.timeTicks - b.timeTicks);
    if (localTimeTicks <= sorted[0].timeTicks) return sorted[0].value;
    if (localTimeTicks >= sorted[sorted.length - 1].timeTicks) {
      return sorted[sorted.length - 1].value;
    }

    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (localTimeTicks >= a.timeTicks && localTimeTicks <= b.timeTicks) {
        const span = b.timeTicks - a.timeTicks;
        if (span <= 0) return a.value;
        const t = (localTimeTicks - a.timeTicks) / span;
        return a.value + (b.value - a.value) * t;
      }
    }

    return fallback;
  }
}
