import type { IAnimationEngine } from '../../types/engines';
import { TICKS_PER_SECOND, type Tick } from '../../types/time';
import type {
  KeyframeInterpolation,
  KeyframePoint,
  KeyframeTrack,
  MotionAnimationConfig,
  PanZoomConfig,
  PanZoomPresetId,
  TimelineItem,
  TransitionCurve,
} from '../../types/timeline';
import { createId } from '../../utils/id';

/**
 * Solves a 1D cubic Bézier curve (P0=0, P1=cp1, P2=cp2, P3=1) for t using Newton-Raphson.
 */
export function evaluateCubicBezier(
  x: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const clampedX = Math.max(0, Math.min(1, x));
  if (clampedX <= 0) return 0;
  if (clampedX >= 1) return 1;

  const sampleX = (t: number) =>
    ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t;
  const sampleDX = (t: number) =>
    (3 * (1 - 3 * x2 + 3 * x1) * t + 2 * (3 * x2 - 6 * x1)) * t + 3 * x1;
  const sampleY = (t: number) =>
    ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t;

  let t = clampedX;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(t) - clampedX;
    if (Math.abs(err) < 1e-5) break;
    const dx = sampleDX(t);
    if (Math.abs(dx) < 1e-5) break;
    t -= err / dx;
  }
  t = Math.max(0, Math.min(1, t));
  return sampleY(t);
}

export function evaluateTransitionCurve(t: number, curve: TransitionCurve = 'ease-in-out'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (curve) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'smooth':
      return x * x * x * (x * (x * 6 - 15) + 10);
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) {
        const u = x - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (x < 2.5 / d1) {
        const u = x - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = x - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
    case 'elastic': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'back': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    default:
      return x;
  }
}

export function interpolateSegment(
  t: number,
  interpolation: KeyframeInterpolation,
  bezier?: readonly [number, number, number, number]
): number {
  const x = Math.max(0, Math.min(1, t));
  switch (interpolation) {
    case 'linear':
      return x;
    case 'ease-in':
      return evaluateTransitionCurve(x, 'ease-in');
    case 'ease-out':
      return evaluateTransitionCurve(x, 'ease-out');
    case 'ease-in-out':
      return evaluateTransitionCurve(x, 'ease-in-out');
    case 'smooth':
      return evaluateTransitionCurve(x, 'smooth');
    case 'bounce':
      return evaluateTransitionCurve(x, 'bounce');
    case 'elastic':
      return evaluateTransitionCurve(x, 'elastic');
    case 'back':
      return evaluateTransitionCurve(x, 'back');
    case 'bezier': {
      const [x1, y1, x2, y2] = bezier ?? [0.42, 0, 0.58, 1];
      return evaluateCubicBezier(x, x1, y1, x2, y2);
    }
    default:
      return x;
  }
}

/**
 * Keyframe animation evaluator supporting linear, ease-in, ease-out, and cubic Bézier curves.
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
        const rawT = (localTimeTicks - a.timeTicks) / span;
        const eased = interpolateSegment(rawT, a.interpolation, a.bezier);
        return a.value + (b.value - a.value) * eased;
      }
    }

    return fallback;
  }
}

export const sharedAnimationEngine = new AnimationEngine();

export interface EvaluatedMotionDelta {
  readonly opacityMul: number;
  readonly dx: number;
  readonly dy: number;
  readonly scaleMul: number;
  readonly rotDeg: number;
  readonly blurPx: number;
}

function directionVector(dir: MotionAnimationConfig['direction']): [number, number] {
  switch (dir) {
    case 'left':
      return [-1, 0];
    case 'right':
      return [1, 0];
    case 'up':
      return [0, -1];
    case 'down':
      return [0, 1];
    default:
      return [0, 0];
  }
}

/**
 * Evaluates additive In / Out / Loop motion presets without overwriting manual keyframes.
 */
export function evaluateMotionAnimations(
  item: TimelineItem,
  localTimeTicks: Tick,
  canvasWidth: number,
  canvasHeight: number
): EvaluatedMotionDelta {
  let opacityMul = 1;
  let dx = 0;
  let dy = 0;
  let scaleMul = 1;
  let rotDeg = 0;
  let blurPx = 0;

  const anims = item.motionAnimations;
  if (!anims) return { opacityMul, dx, dy, scaleMul, rotDeg, blurPx };

  const localSec = localTimeTicks / TICKS_PER_SECOND;
  const durSec = item.durationTicks / TICKS_PER_SECOND;
  const refDist = Math.min(canvasWidth, canvasHeight) * 0.25;

  const applyOne = (cfg: MotionAnimationConfig, progress: number, isOut: boolean) => {
    const p = evaluateTransitionCurve(Math.max(0, Math.min(1, progress)), cfg.curve);
    const inv = 1 - p;
    const intensity = Math.max(0, cfg.intensity ?? 1);
    const [vx, vy] = directionVector(cfg.direction);
    const sign = isOut ? -1 : 1;

    switch (cfg.preset) {
      case 'fade':
        opacityMul *= p;
        break;
      case 'zoom-in':
        scaleMul *= Math.max(0.05, 1 - inv * 0.45 * intensity);
        opacityMul *= Math.min(1, p * 1.2);
        break;
      case 'zoom-out':
        scaleMul *= 1 + inv * 0.55 * intensity;
        opacityMul *= Math.min(1, p * 1.2);
        break;
      case 'slide':
        dx += (vx !== 0 ? vx : 1) * inv * refDist * 1.6 * intensity * sign;
        dy += vy * inv * refDist * 1.6 * intensity * sign;
        opacityMul *= Math.min(1, p * 1.25);
        break;
      case 'scale':
      case 'scale-in':
        scaleMul *= Math.max(0.05, p);
        opacityMul *= Math.min(1, p * 1.4);
        break;
      case 'elastic': {
        const el = evaluateTransitionCurve(Math.max(0, Math.min(1, progress)), 'elastic');
        scaleMul *= Math.max(0.1, el);
        opacityMul *= Math.min(1, p * 2.2);
        break;
      }
      case 'swing':
        rotDeg += Math.sin(progress * Math.PI * 3) * inv * 24 * intensity;
        opacityMul *= Math.min(1, p * 1.4);
        break;
      case 'shake':
        dx += Math.sin(progress * Math.PI * 10) * inv * 26 * intensity;
        break;
      case 'orbit':
        dx += Math.cos(p * Math.PI * 2) * inv * 60 * intensity;
        dy += Math.sin(p * Math.PI * 2) * inv * 60 * intensity;
        opacityMul *= Math.min(1, p * 1.3);
        break;
      case 'rotate':
        rotDeg += inv * 35 * intensity * sign;
        opacityMul *= Math.min(1, p * 1.15);
        break;
      case 'bounce': {
        const b = evaluateTransitionCurve(Math.max(0, Math.min(1, progress)), 'bounce');
        scaleMul *= Math.max(0.1, 0.5 + 0.5 * b);
        dy += (1 - b) * 70 * intensity;
        opacityMul *= Math.min(1, p * 1.6);
        break;
      }
      case 'blur-reveal':
        blurPx += inv * 24 * intensity;
        opacityMul *= p;
        break;
      case 'pop':
        scaleMul *= Math.max(0.05, p < 0.7 ? (p / 0.7) * (1 + 0.14 * intensity) : 1 + (1 - p) / 0.3 * 0.14 * intensity);
        opacityMul *= Math.min(1, p * 2.5);
        break;
      default:
        break;
    }
  };

  if (anims.in?.enabled && anims.in.preset !== 'none' && anims.in.durationSec > 0) {
    const start = Math.max(0, anims.in.delaySec);
    if (localSec < start) {
      applyOne(anims.in, anims.in.reverse ? 1 : 0, false);
    } else if (localSec < start + anims.in.durationSec) {
      const rawP = (localSec - start) / anims.in.durationSec;
      const repeats = Math.max(1, anims.in.repeatCount ?? 1);
      const cycleP = (rawP * repeats) % 1 || (rawP >= 1 ? 1 : 0);
      applyOne(anims.in, anims.in.reverse ? 1 - cycleP : cycleP, false);
    }
  }

  if (anims.out?.enabled && anims.out.preset !== 'none' && anims.out.durationSec > 0) {
    const endStart = Math.max(0, durSec - anims.out.durationSec - Math.max(0, anims.out.delaySec));
    const endFinish = endStart + anims.out.durationSec;
    if (localSec >= endFinish) {
      applyOne(anims.out, anims.out.reverse ? 1 : 0, true);
    } else if (localSec > endStart) {
      const rawOut = 1 - (localSec - endStart) / anims.out.durationSec;
      applyOne(anims.out, anims.out.reverse ? 1 - rawOut : rawOut, true);
    }
  }

  if (anims.loop?.enabled && anims.loop.preset !== 'none') {
    const period = Math.max(0.2, anims.loop.durationSec || 2);
    const phase = ((localSec - (anims.loop.delaySec || 0)) / period) * Math.PI * 2;
    const amp = Math.max(0, anims.loop.intensity ?? 1);
    if (anims.loop.preset === 'pulse') {
      scaleMul *= 1 + Math.sin(phase) * 0.06 * amp;
    } else if (anims.loop.preset === 'float') {
      dy += Math.sin(phase) * 14 * amp;
    } else if (anims.loop.preset === 'rotate') {
      rotDeg += Math.sin(phase) * 6 * amp;
    } else if (anims.loop.preset === 'swing') {
      rotDeg += Math.sin(phase) * 14 * amp;
    } else if (anims.loop.preset === 'shake') {
      dx += Math.sin(phase * 4) * 8 * amp;
    } else if (anims.loop.preset === 'orbit') {
      dx += Math.cos(phase) * 28 * amp;
      dy += Math.sin(phase) * 20 * amp;
    } else if (anims.loop.preset === 'fade') {
      opacityMul *= 0.65 + 0.35 * ((Math.sin(phase) + 1) * 0.5);
    }
  }

  return { opacityMul, dx, dy, scaleMul, rotDeg, blurPx };
}

export const PAN_ZOOM_PRESETS: ReadonlyArray<{
  id: PanZoomPresetId;
  label: string;
  config: Omit<PanZoomConfig, 'enabled' | 'preset'>;
}> = [
  {
    id: 'zoom-in-center',
    label: 'Acercamiento suave',
    config: { startScale: 1, endScale: 1.25, startX: 0, startY: 0, endX: 0, endY: 0, intensity: 1, curve: 'ease-in-out' },
  },
  {
    id: 'zoom-out-center',
    label: 'Alejamiento suave',
    config: { startScale: 1.25, endScale: 1, startX: 0, startY: 0, endX: 0, endY: 0, intensity: 1, curve: 'ease-in-out' },
  },
  {
    id: 'pan-left-right',
    label: 'Paneo izq. → der.',
    config: { startScale: 1.18, endScale: 1.18, startX: -0.07, startY: 0, endX: 0.07, endY: 0, intensity: 1, curve: 'linear' },
  },
  {
    id: 'pan-right-left',
    label: 'Paneo der. → izq.',
    config: { startScale: 1.18, endScale: 1.18, startX: 0.07, startY: 0, endX: -0.07, endY: 0, intensity: 1, curve: 'linear' },
  },
  {
    id: 'pan-top-bottom',
    label: 'Paneo arriba → abajo',
    config: { startScale: 1.18, endScale: 1.18, startX: 0, startY: -0.07, endX: 0, endY: 0.07, intensity: 1, curve: 'ease-in-out' },
  },
  {
    id: 'pan-bottom-top',
    label: 'Paneo abajo → arriba',
    config: { startScale: 1.18, endScale: 1.18, startX: 0, startY: 0.07, endX: 0, endY: -0.07, intensity: 1, curve: 'ease-in-out' },
  },
  {
    id: 'ken-burns-classic',
    label: 'Ken Burns clásico',
    config: { startScale: 1.02, endScale: 1.22, startX: -0.04, startY: -0.02, endX: 0.05, endY: 0.03, intensity: 1, curve: 'ease-in-out' },
  },
];

export function evaluatePanZoom(
  item: TimelineItem,
  localTimeTicks: Tick,
  canvasWidth: number,
  canvasHeight: number
): { dx: number; dy: number; scaleMul: number } {
  const pz = item.panZoom;
  if (!pz || !pz.enabled || pz.preset === 'none' || item.durationTicks <= 0) {
    return { dx: 0, dy: 0, scaleMul: 1 };
  }
  const rawT = Math.max(0, Math.min(1, localTimeTicks / item.durationTicks));
  const p = evaluateTransitionCurve(rawT, pz.curve);
  const k = Math.max(0, pz.intensity ?? 1);
  const scaleMul = 1 + (pz.startScale + (pz.endScale - pz.startScale) * p - 1) * k;
  const dx = (pz.startX + (pz.endX - pz.startX) * p) * canvasWidth * k;
  const dy = (pz.startY + (pz.endY - pz.startY) * p) * canvasHeight * k;
  return { dx, dy, scaleMul: Math.max(0.1, scaleMul) };
}

/** Keyframe CRUD pure helpers (used by EditorStore and Inspector). */
export function hasKeyframes(item: TimelineItem, property: string): boolean {
  const tr = item.animations.find((t) => t.property === property);
  return Boolean(tr && tr.keyframes.length > 0);
}

export function findKeyframeAt(
  item: TimelineItem,
  property: string,
  localTimeTicks: Tick,
  toleranceTicks = Math.round(TICKS_PER_SECOND * 0.04)
): KeyframePoint | null {
  const tr = item.animations.find((t) => t.property === property);
  if (!tr) return null;
  return tr.keyframes.find((kf) => Math.abs(kf.timeTicks - localTimeTicks) <= toleranceTicks) ?? null;
}

export function upsertKeyframe(
  animations: ReadonlyArray<KeyframeTrack>,
  property: string,
  timeTicks: Tick,
  value: number,
  interpolation: KeyframeInterpolation = 'ease-in-out',
  bezier?: readonly [number, number, number, number],
  toleranceTicks = Math.round(TICKS_PER_SECOND * 0.04)
): KeyframeTrack[] {
  const safeTick = Math.max(0, Math.round(timeTicks));
  const existingIdx = animations.findIndex((t) => t.property === property);
  if (existingIdx < 0) {
    return [
      ...animations,
      {
        property,
        keyframes: [
          {
            id: createId('kf'),
            timeTicks: safeTick,
            value,
            interpolation,
            bezier,
          },
        ],
      },
    ];
  }

  return animations.map((track, idx) => {
    if (idx !== existingIdx) return track;
    const matchIdx = track.keyframes.findIndex(
      (kf) => Math.abs(kf.timeTicks - safeTick) <= toleranceTicks
    );
    const nextKfs =
      matchIdx >= 0
        ? track.keyframes.map((kf, i) =>
            i === matchIdx
              ? { ...kf, value, interpolation, bezier: bezier ?? kf.bezier }
              : kf
          )
        : [
            ...track.keyframes,
            {
              id: createId('kf'),
              timeTicks: safeTick,
              value,
              interpolation,
              bezier,
            },
          ];
    return {
      ...track,
      keyframes: [...nextKfs].sort((a, b) => a.timeTicks - b.timeTicks),
    };
  });
}

export function updateKeyframeById(
  animations: ReadonlyArray<KeyframeTrack>,
  property: string,
  keyframeId: string,
  patch: Partial<Omit<KeyframePoint, 'id'>>
): KeyframeTrack[] {
  return animations.map((track) => {
    if (track.property !== property) return track;
    const next = track.keyframes
      .map((kf) => (kf.id === keyframeId ? { ...kf, ...patch } : kf))
      .sort((a, b) => a.timeTicks - b.timeTicks);
    return { ...track, keyframes: next };
  });
}

export function removeKeyframeById(
  animations: ReadonlyArray<KeyframeTrack>,
  property: string,
  keyframeId: string
): KeyframeTrack[] {
  return animations
    .map((track) =>
      track.property === property
        ? { ...track, keyframes: track.keyframes.filter((kf) => kf.id !== keyframeId) }
        : track
    )
    .filter((track) => track.keyframes.length > 0);
}

export function clearPropertyKeyframes(
  animations: ReadonlyArray<KeyframeTrack>,
  property: string
): KeyframeTrack[] {
  return animations.filter((track) => track.property !== property);
}

export function duplicateKeyframeById(
  animations: ReadonlyArray<KeyframeTrack>,
  property: string,
  keyframeId: string,
  offsetTicks = Math.round(TICKS_PER_SECOND * 0.5)
): KeyframeTrack[] {
  return animations.map((track) => {
    if (track.property !== property) return track;
    const target = track.keyframes.find((kf) => kf.id === keyframeId);
    if (!target) return track;
    const clone: KeyframePoint = {
      ...target,
      id: createId('kf'),
      timeTicks: Math.max(0, target.timeTicks + offsetTicks),
    };
    return {
      ...track,
      keyframes: [...track.keyframes, clone].sort((a, b) => a.timeTicks - b.timeTicks),
    };
  });
}

export function evaluateClipTransform(
  item: TimelineItem,
  localTimeTicks: Tick,
  canvasWidth: number,
  canvasHeight: number
) {
  const anim = sharedAnimationEngine;
  const baseX = anim.evaluateProperty(item, 'transform.x', localTimeTicks, item.transform.x);
  const baseY = anim.evaluateProperty(item, 'transform.y', localTimeTicks, item.transform.y);
  const baseScaleX = anim.evaluateProperty(item, 'transform.scaleX', localTimeTicks, item.transform.scaleX);
  const baseScaleY = anim.evaluateProperty(item, 'transform.scaleY', localTimeTicks, item.transform.scaleY);
  const baseRot = anim.evaluateProperty(item, 'transform.rotationDeg', localTimeTicks, item.transform.rotationDeg);
  const baseOpacity = anim.evaluateProperty(item, 'opacity', localTimeTicks, item.opacity);

  const motion = evaluateMotionAnimations(item, localTimeTicks, canvasWidth, canvasHeight);
  const pz = evaluatePanZoom(item, localTimeTicks, canvasWidth, canvasHeight);

  return {
    x: baseX + motion.dx + pz.dx,
    y: baseY + motion.dy + pz.dy,
    scaleX: baseScaleX * motion.scaleMul * pz.scaleMul,
    scaleY: baseScaleY * motion.scaleMul * pz.scaleMul,
    rotationDeg: baseRot + motion.rotDeg,
    opacity: Math.max(0, Math.min(1, baseOpacity * motion.opacityMul)),
    motionBlurPx: motion.blurPx,
  };
}

/** Evaluates animatable Corner Pin corner coordinates at localTimeTicks. */
export function evaluateCornerPin(item: TimelineItem, localTimeTicks: Tick) {
  const pin = item.transform.cornerPin ?? {
    tl: [0, 0] as const,
    tr: [0, 0] as const,
    br: [0, 0] as const,
    bl: [0, 0] as const,
  };
  const a = sharedAnimationEngine;
  return {
    tl: [
      a.evaluateProperty(item, 'cornerPin.tl.x', localTimeTicks, pin.tl[0]),
      a.evaluateProperty(item, 'cornerPin.tl.y', localTimeTicks, pin.tl[1]),
    ] as const,
    tr: [
      a.evaluateProperty(item, 'cornerPin.tr.x', localTimeTicks, pin.tr[0]),
      a.evaluateProperty(item, 'cornerPin.tr.y', localTimeTicks, pin.tr[1]),
    ] as const,
    br: [
      a.evaluateProperty(item, 'cornerPin.br.x', localTimeTicks, pin.br[0]),
      a.evaluateProperty(item, 'cornerPin.br.y', localTimeTicks, pin.br[1]),
    ] as const,
    bl: [
      a.evaluateProperty(item, 'cornerPin.bl.x', localTimeTicks, pin.bl[0]),
      a.evaluateProperty(item, 'cornerPin.bl.y', localTimeTicks, pin.bl[1]),
    ] as const,
  };
}

/** Evaluates keyframed shape geometry (including animated corner radius, drawProgress, and morphAmount). */
export function evaluateShapeProps(item: TimelineItem, localTimeTicks: Tick) {
  if (item.type !== 'shape') return null;
  const a = sharedAnimationEngine;
  return {
    widthPx: Math.max(4, a.evaluateProperty(item, 'shape.widthPx', localTimeTicks, item.widthPx)),
    heightPx: Math.max(4, a.evaluateProperty(item, 'shape.heightPx', localTimeTicks, item.heightPx)),
    cornerRadiusPx: Math.max(0, a.evaluateProperty(item, 'shape.cornerRadiusPx', localTimeTicks, item.cornerRadiusPx)),
    strokeWidthPx: Math.max(0, a.evaluateProperty(item, 'shape.strokeWidthPx', localTimeTicks, item.strokeWidthPx)),
    drawProgress: Math.max(0, Math.min(1, a.evaluateProperty(item, 'shape.drawProgress', localTimeTicks, item.drawProgress ?? 1))),
    morphAmount: Math.max(0, Math.min(1, a.evaluateProperty(item, 'shape.morphAmount', localTimeTicks, item.morphAmount ?? 0))),
  };
}

/** Evaluates keyframed mask parameters. */
export function evaluateMaskProps(
  item: TimelineItem,
  mask: NonNullable<TimelineItem['masks']>[number],
  localTimeTicks: Tick
) {
  const a = sharedAnimationEngine;
  const p = `mask.${mask.id}`;
  return {
    x: a.evaluateProperty(item, `${p}.x`, localTimeTicks, mask.x),
    y: a.evaluateProperty(item, `${p}.y`, localTimeTicks, mask.y),
    width: Math.max(0.05, a.evaluateProperty(item, `${p}.width`, localTimeTicks, mask.width)),
    height: Math.max(0.05, a.evaluateProperty(item, `${p}.height`, localTimeTicks, mask.height)),
    rotationDeg: a.evaluateProperty(item, `${p}.rotationDeg`, localTimeTicks, mask.rotationDeg),
    cornerRadiusPx: Math.max(0, a.evaluateProperty(item, `${p}.cornerRadiusPx`, localTimeTicks, mask.cornerRadiusPx)),
    featherPx: Math.max(0, a.evaluateProperty(item, `${p}.featherPx`, localTimeTicks, mask.featherPx)),
    expansionPx: a.evaluateProperty(item, `${p}.expansionPx`, localTimeTicks, mask.expansionPx),
  };
}
