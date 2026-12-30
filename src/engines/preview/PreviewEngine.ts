import {
  renderProjectBackgroundToCanvas,
  resolveProjectBackground,
} from '../../core/project/backgrounds';
import { getActiveItemsAtTick } from '../../core/timeline/operations';
import { TICKS_PER_SECOND, ticksToSeconds } from '../../core/timeline/timebase';
import type { IPreviewEngine, PreviewBackendKind, PreviewRenderStatus } from '../../types/engines';
import type { MediaReference } from '../../types/media';
import type { BreatheCutProject } from '../../types/project';
import type { Tick } from '../../types/time';
import type {
  AdjustmentTimelineItem,
  BackgroundTimelineItem,
  CameraTimelineItem,
  CaptionTimelineItem,
  ClipMask,
  CompositionTimelineItem,
  CornerPinOffsets,
  CreditsConfig,
  EffectInstance,
  ParticleTimelineItem,
  ShapeKind,
  ShapeTimelineItem,
  TextTimelineItem,
  TimelineItem,
  TimelineState,
  VisualizerTimelineItem,
} from '../../types/timeline';
import {
  evaluateClipTransform,
  evaluateCornerPin,
  evaluateMaskProps,
  evaluateShapeProps,
  evaluateTransitionCurve,
  sharedAnimationEngine,
} from '../animation/AnimationEngine';
import {
  evaluateAudioReactiveDelta,
  sampleAudioParamAtTime,
  sampleSpectrumBandsAtTime,
  type AudioAnalysisData,
} from '../audio/AudioAnalyzer';
import { drawChartLayer } from '../charts/ChartEngine';
import { FILTER_PRESETS } from '../effects/EffectsEngine';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '000000', 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const LOADED_CUSTOM_FONTS = new Set<string>();

export function ensureCustomFontLoaded(fontName?: string, dataUrl?: string): void {
  if (!fontName || !dataUrl || typeof FontFace === 'undefined') return;
  const key = `${fontName}::${dataUrl.slice(0, 40)}`;
  if (LOADED_CUSTOM_FONTS.has(key)) return;
  LOADED_CUSTOM_FONTS.add(key);
  try {
    const face = new FontFace(fontName, `url(${dataUrl})`);
    void face.load().then((loaded) => {
      document.fonts.add(loaded);
    }).catch(() => {});
  } catch {
    // ignore invalid font face
  }
}

function computeFit(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  mode: 'contain' | 'cover' | 'original' = 'contain'
): { width: number; height: number } {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { width: dstW, height: dstH };
  }
  if (mode === 'original') {
    return { width: srcW, height: srcH };
  }
  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;
  if (mode === 'cover') {
    return srcAspect > dstAspect
      ? { width: dstH * srcAspect, height: dstH }
      : { width: dstW, height: dstW / srcAspect };
  }
  return srcAspect > dstAspect
    ? { width: dstW, height: dstW / srcAspect }
    : { width: dstH * srcAspect, height: dstH };
}

function createTempCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function buildCssFilterForEffects(
  effects: ReadonlyArray<EffectInstance>,
  item: TimelineItem | null,
  localTicks: Tick,
  extraBlurPx = 0,
  extraBrightnessMul = 1,
  extraHueDeg = 0
): { css: string; tintOverlays: Array<{ color: string; alpha: number }> } {
  const filters: string[] = [];
  const tintOverlays: Array<{ color: string; alpha: number }> = [];

  for (const fx of effects) {
    if (!fx.enabled) continue;
    const param = (key: string, fallback: number) =>
      item
        ? sharedAnimationEngine.evaluateProperty(
            item,
            `effect.${fx.id}.${key}`,
            localTicks,
            Number(fx.parameters[key] ?? fallback)
          )
        : Number(fx.parameters[key] ?? fallback);

    switch (fx.effectId) {
      case 'brightness':
        filters.push(`brightness(${param('amount', 1).toFixed(3)})`);
        break;
      case 'contrast':
        filters.push(`contrast(${param('amount', 1).toFixed(3)})`);
        break;
      case 'saturation':
        filters.push(`saturate(${param('amount', 1).toFixed(3)})`);
        break;
      case 'exposure': {
        const ev = param('ev', 0);
        filters.push(`brightness(${Math.pow(2, ev).toFixed(3)})`);
        break;
      }
      case 'gamma': {
        const g = Math.max(0.25, param('gamma', 1));
        filters.push(`brightness(${(1 + (g - 1) * 0.35).toFixed(3)})`);
        filters.push(`contrast(${(1 + (1 - g) * 0.25).toFixed(3)})`);
        break;
      }
      case 'grayscale':
        filters.push(`grayscale(${Math.max(0, Math.min(1, param('amount', 1))).toFixed(3)})`);
        break;
      case 'sepia':
        filters.push(`sepia(${Math.max(0, Math.min(1, param('amount', 1))).toFixed(3)})`);
        break;
      case 'invert':
        filters.push(`invert(${Math.max(0, Math.min(1, param('amount', 1))).toFixed(3)})`);
        break;
      case 'temperature': {
        const shift = param('shift', 0);
        const warmth = Number(fx.parameters.warmth ?? 0);
        if (Math.abs(shift) > 0.1) filters.push(`hue-rotate(${shift.toFixed(1)}deg)`);
        if (warmth > 0.02) tintOverlays.push({ color: '#FF9A3C', alpha: warmth * 0.24 });
        else if (warmth < -0.02) tintOverlays.push({ color: '#38BDF8', alpha: Math.abs(warmth) * 0.24 });
        break;
      }
      case 'color-balance': {
        const tintAmt = Number(fx.parameters.tintAmount ?? 0);
        const tintColor = String(fx.parameters.tintColor ?? '#38BDF8');
        if (tintAmt > 0.005) tintOverlays.push({ color: tintColor, alpha: tintAmt });
        const red = Number(fx.parameters.red ?? 0);
        const blue = Number(fx.parameters.blue ?? 0);
        const green = Number(fx.parameters.green ?? 0);
        if (red > 0.02) tintOverlays.push({ color: '#EF4444', alpha: red * 0.35 });
        if (blue > 0.02) tintOverlays.push({ color: '#3B82F6', alpha: blue * 0.35 });
        if (green > 0.02) tintOverlays.push({ color: '#22C55E', alpha: green * 0.35 });
        break;
      }
      case 'shadows-highlights': {
        const sh = param('shadows', 0);
        const hi = param('highlights', 0);
        if (Math.abs(sh) > 0.01) filters.push(`brightness(${(1 + sh * 0.25).toFixed(3)})`);
        if (Math.abs(hi) > 0.01) filters.push(`contrast(${(1 + hi * 0.3).toFixed(3)})`);
        break;
      }
      case 'blur':
        filters.push(`blur(${Math.max(0, param('radius', 0)).toFixed(2)}px)`);
        break;
      case 'sharpen': {
        const amt = Math.max(0, Math.min(2, param('amount', 0.45)));
        filters.push(`contrast(${(1 + amt * 0.35).toFixed(3)})`);
        break;
      }
      case 'filter-preset': {
        const presetId = String(fx.parameters.preset ?? 'cinematic');
        const intensity = Math.max(0, Math.min(1, param('intensity', 0.85)));
        const preset = FILTER_PRESETS.find((p) => p.id === presetId);
        if (preset && intensity > 0.01) {
          const scaledCss = preset.css.replace(
            /(brightness|contrast|saturate|grayscale|sepia|hue-rotate)\(([-0-9.]+)(deg)?\)/g,
            (_m, fn: string, valStr: string, unit?: string) => {
              const val = Number(valStr);
              if (fn === 'grayscale' || fn === 'sepia' || fn === 'hue-rotate') {
                return `${fn}(${(val * intensity).toFixed(3)}${unit ?? ''})`;
              }
              return `${fn}(${(1 + (val - 1) * intensity).toFixed(3)})`;
            }
          );
          filters.push(scaledCss);
          if (preset.tintColor && preset.tintAlpha) {
            tintOverlays.push({ color: preset.tintColor, alpha: preset.tintAlpha * intensity });
          }
        }
        break;
      }
    }
  }

  if (Math.abs(extraBrightnessMul - 1) > 0.01) {
    filters.push(`brightness(${extraBrightnessMul.toFixed(3)})`);
  }
  if (Math.abs(extraHueDeg) > 0.5) {
    filters.push(`hue-rotate(${extraHueDeg.toFixed(1)}deg)`);
  }
  if (extraBlurPx > 0.2) {
    filters.push(`blur(${extraBlurPx.toFixed(2)}px)`);
  }

  return { css: filters.length > 0 ? filters.join(' ') : 'none', tintOverlays };
}

interface TransitionEval {
  opacityMul: number;
  offsetXFactor: number;
  offsetYFactor: number;
  scaleMul: number;
  rotDeg: number;
  blurPx: number;
  fadeOverlayColor: string | null;
  fadeOverlayAlpha: number;
  clipMode:
    | 'none'
    | 'iris'
    | 'wipe-linear'
    | 'diamond'
    | 'cinema-bars'
    | 'clock'
    | 'blinds'
    | 'curtain'
    | 'pixel-dissolve'
    | 'ink'
    | 'type-sweep';
  clipProgress: number;
  clipDirection: 'left' | 'right' | 'up' | 'down' | 'center';
  originX: number;
  originY: number;
  elementCount: number;
  accentColor: string;
  particleProgress: number; // >0 when active particle-burst
  flareProgress: number; // >0 when active flare-wipe
  rgbSplitPx: number;
}

function computeTransitionState(item: TimelineItem, playheadTicks: Tick): TransitionEval {
  const result: TransitionEval = {
    opacityMul: 1,
    offsetXFactor: 0,
    offsetYFactor: 0,
    scaleMul: 1,
    rotDeg: 0,
    blurPx: 0,
    fadeOverlayColor: null,
    fadeOverlayAlpha: 0,
    clipMode: 'none',
    clipProgress: 1,
    clipDirection: 'left',
    originX: 0.5,
    originY: 0.5,
    elementCount: 10,
    accentColor: '#38BDF8',
    particleProgress: 0,
    flareProgress: 0,
    rgbSplitPx: 0,
  };

  const localTicks = playheadTicks - item.startTicks;
  const remainingTicks = item.durationTicks - localTicks;

  for (const tr of item.transitions) {
    if (tr.durationTicks <= 0) continue;
    const dur = Math.min(tr.durationTicks, item.durationTicks);
    const speed = Math.max(0.25, Math.min(3, tr.speed ?? 1));
    let raw = 1;
    if (tr.placement === 'in' && localTicks < dur) {
      raw = Math.max(0, Math.min(1, (localTicks / dur) * speed));
    } else if (tr.placement === 'out' && remainingTicks < dur) {
      raw = Math.max(0, Math.min(1, (remainingTicks / dur) * speed));
    } else {
      continue;
    }

    const startPt = tr.startPoint ?? 0;
    const endPt = tr.endPoint ?? 1;
    const remapped = startPt + (endPt - startPt) * raw;
    const eased = evaluateTransitionCurve(remapped, tr.curve ?? 'ease-in-out');
    const intensity = tr.intensity ?? 1;
    const dir = tr.direction ?? 'left';
    const customColor = tr.color ?? String(tr.parameters?.color ?? '#38BDF8');
    const customCount = Number(tr.elementCount ?? tr.parameters?.elementCount ?? 12);
    const customBlur = Number(tr.blurPx ?? tr.parameters?.blurPx ?? 18);
    const customRot = Number(tr.rotationDeg ?? tr.parameters?.rotationDeg ?? 90);
    const customScale = Number(tr.scale ?? tr.parameters?.scale ?? 1);
    const customDist = Number(tr.distortion ?? tr.parameters?.distortion ?? 1);

    result.originX = tr.originX ?? Number(tr.parameters?.originX ?? 0.5);
    result.originY = tr.originY ?? Number(tr.parameters?.originY ?? 0.5);
    result.elementCount = customCount;
    result.accentColor = customColor;

    switch (tr.transitionId) {
      case 'cross-dissolve':
        result.opacityMul *= eased * (tr.opacity ?? 1);
        break;
      case 'fade-black':
        result.fadeOverlayColor = tr.color ?? String(tr.parameters?.color ?? '#000000');
        result.fadeOverlayAlpha = Math.max(result.fadeOverlayAlpha, 1 - eased);
        break;
      case 'fade-white':
        result.fadeOverlayColor = tr.color ?? String(tr.parameters?.color ?? '#FFFFFF');
        result.fadeOverlayAlpha = Math.max(result.fadeOverlayAlpha, 1 - eased);
        break;
      case 'flash-cut':
        result.fadeOverlayColor = tr.color ?? String(tr.parameters?.color ?? '#FFFFFF');
        result.fadeOverlayAlpha = Math.max(result.fadeOverlayAlpha, Math.pow(1 - eased, 1.4) * 0.95 * intensity);
        result.scaleMul *= 1 + (1 - eased) * 0.08 * intensity;
        break;
      case 'blur-dissolve':
        result.opacityMul *= eased;
        result.blurPx += (1 - eased) * customBlur * intensity;
        break;
      case 'slide-left':
      case 'push-slide': {
        const sign = tr.placement === 'in' ? 1 - eased : -(1 - eased);
        if (dir === 'right') result.offsetXFactor -= sign * intensity * 1.3;
        else if (dir === 'up') result.offsetYFactor += sign * intensity * 1.3;
        else if (dir === 'down') result.offsetYFactor -= sign * intensity * 1.3;
        else result.offsetXFactor += sign * intensity * 1.3;
        if (tr.transitionId === 'slide-left') result.opacityMul *= Math.min(1, eased * 1.15);
        else result.blurPx += Math.sin(raw * Math.PI) * customBlur * 0.85;
        break;
      }
      case 'zoom-in':
        result.scaleMul *= Math.max(0.05, 1 - (1 - eased) * 0.45 * customScale * intensity);
        result.opacityMul *= eased;
        break;
      case 'zoom-out':
        result.scaleMul *= 1 + (1 - eased) * 0.65 * customScale * intensity;
        result.opacityMul *= eased;
        break;
      case 'spiral-zoom':
        result.scaleMul *= Math.max(0.08, 0.25 + 0.75 * eased);
        result.rotDeg += (1 - eased) * customRot * intensity * (tr.placement === 'in' ? -1 : 1);
        result.opacityMul *= eased;
        break;
      case 'spin-in':
        result.rotDeg += (1 - eased) * customRot * intensity * (tr.placement === 'in' ? -1 : 1);
        result.scaleMul *= Math.max(0.1, 0.4 + 0.6 * eased);
        result.opacityMul *= eased;
        break;
      case 'bounce-drop': {
        const b = evaluateTransitionCurve(remapped, 'bounce');
        result.offsetYFactor += (1 - b) * -0.8 * intensity;
        result.scaleMul *= Math.max(0.4, 0.7 + 0.3 * b);
        result.opacityMul *= Math.min(1, eased * 1.8);
        break;
      }
      case 'ripple-warp':
        result.offsetXFactor += Math.sin(raw * Math.PI * 6) * (1 - eased) * 0.05 * customDist * intensity;
        result.scaleMul *= 1 + Math.cos(raw * Math.PI * 4) * (1 - eased) * 0.08 * customDist;
        result.opacityMul *= Math.min(1, eased * 1.4);
        break;
      case 'rgb-split-cut':
        result.rgbSplitPx = Math.max(result.rgbSplitPx, (1 - eased) * 18 * customDist * intensity);
        result.opacityMul *= Math.min(1, eased * 1.4);
        break;
      case 'iris-circle':
        result.clipMode = 'iris';
        result.clipProgress = eased;
        break;
      case 'ink-reveal':
        result.clipMode = 'ink';
        result.clipProgress = eased;
        break;
      case 'wipe-linear':
        result.clipMode = 'wipe-linear';
        result.clipProgress = eased;
        result.clipDirection = dir;
        break;
      case 'diamond-wipe':
        result.clipMode = 'diamond';
        result.clipProgress = eased;
        break;
      case 'cinema-bars':
        result.clipMode = 'cinema-bars';
        result.clipProgress = eased;
        break;
      case 'clock-wipe':
        result.clipMode = 'clock';
        result.clipProgress = eased;
        break;
      case 'blinds':
        result.clipMode = 'blinds';
        result.clipProgress = eased;
        break;
      case 'split-curtain':
        result.clipMode = 'curtain';
        result.clipProgress = eased;
        break;
      case 'type-sweep':
        result.clipMode = 'type-sweep';
        result.clipProgress = eased;
        break;
      case 'pixel-dissolve':
        result.clipMode = 'pixel-dissolve';
        result.clipProgress = eased;
        result.opacityMul *= Math.min(1, eased * 1.25);
        break;
      case 'particle-burst':
        result.particleProgress = 1 - eased;
        result.opacityMul *= Math.min(1, eased * 1.35);
        break;
      case 'flare-wipe':
        result.flareProgress = raw;
        result.opacityMul *= Math.min(1, eased * 1.2);
        break;
      case 'glitch-cut': {
        const jitter = Math.sin(raw * 48) * (1 - eased) * 0.08 * intensity;
        result.offsetXFactor += jitter;
        result.rgbSplitPx = Math.max(result.rgbSplitPx, (1 - eased) * 12 * intensity);
        result.opacityMul *= eased > 0.15 ? 1 : eased * 5;
        break;
      }
    }
  }

  return result;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function sampleShapeVertices(kind: ShapeKind, w: number, h: number, sides = 6, cornerRadius = 0): Array<[number, number]> {
  const samples = 24;
  const pts: Array<[number, number]> = [];
  if (kind === 'ellipse') {
    for (let i = 0; i < samples; i++) {
      const a = -Math.PI / 2 + (i / samples) * Math.PI * 2;
      pts.push([Math.cos(a) * (w / 2), Math.sin(a) * (h / 2)]);
    }
    return pts;
  }
  if (kind === 'triangle') {
    const tri: Array<[number, number]> = [[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    for (let i = 0; i < samples; i++) {
      const seg = Math.floor((i / samples) * 3);
      const frac = ((i / samples) * 3) % 1;
      const p0 = tri[seg];
      const p1 = tri[(seg + 1) % 3];
      pts.push([p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac]);
    }
    return pts;
  }
  if (kind === 'star') {
    const verts = Math.max(3, Math.round(sides)) * 2;
    for (let i = 0; i < samples; i++) {
      const k = (i / samples) * verts;
      const idx = Math.floor(k);
      const next = (idx + 1) % verts;
      const f = k - idx;
      const a0 = -Math.PI / 2 + (idx / verts) * Math.PI * 2;
      const a1 = -Math.PI / 2 + (next / verts) * Math.PI * 2;
      const r0 = idx % 2 === 1 ? 0.45 : 1;
      const r1 = next % 2 === 1 ? 0.45 : 1;
      const x0 = Math.cos(a0) * (w / 2) * r0;
      const y0 = Math.sin(a0) * (h / 2) * r0;
      const x1 = Math.cos(a1) * (w / 2) * r1;
      const y1 = Math.sin(a1) * (h / 2) * r1;
      pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
    }
    return pts;
  }
  if (kind === 'polygon') {
    const n = Math.max(3, Math.round(sides));
    for (let i = 0; i < samples; i++) {
      const k = (i / samples) * n;
      const idx = Math.floor(k);
      const next = (idx + 1) % n;
      const f = k - idx;
      const a0 = -Math.PI / 2 + (idx / n) * Math.PI * 2;
      const a1 = -Math.PI / 2 + (next / n) * Math.PI * 2;
      const x0 = Math.cos(a0) * (w / 2);
      const y0 = Math.sin(a0) * (h / 2);
      const x1 = Math.cos(a1) * (w / 2);
      const y1 = Math.sin(a1) * (h / 2);
      pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
    }
    return pts;
  }
  // rectangle / rounded-rect perimeter
  const r = Math.min(cornerRadius, w / 4, h / 4);
  const corners: Array<[number, number]> = [
    [-w / 2 + r, -h / 2],
    [w / 2 - r, -h / 2],
    [w / 2, h / 2 - r],
    [-w / 2 + r, h / 2],
  ];
  for (let i = 0; i < samples; i++) {
    const seg = Math.floor((i / samples) * 4);
    const f = ((i / samples) * 4) % 1;
    const p0 = corners[seg];
    const p1 = corners[(seg + 1) % 4];
    pts.push([p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f]);
  }
  return pts;
}

function drawCornerPinWarped(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  fitW: number,
  fitH: number,
  pin: CornerPinOffsets
): void {
  const hw = fitW / 2;
  const hh = fitH / 2;
  const tl: [number, number] = [-hw + pin.tl[0] * fitW, -hh + pin.tl[1] * fitH];
  const tr: [number, number] = [hw + pin.tr[0] * fitW, -hh + pin.tr[1] * fitH];
  const br: [number, number] = [hw + pin.br[0] * fitW, hh + pin.br[1] * fitH];
  const bl: [number, number] = [-hw + pin.bl[0] * fitW, hh + pin.bl[1] * fitH];

  const bilerp = (u: number, v: number): [number, number] => [
    (1 - u) * (1 - v) * tl[0] + u * (1 - v) * tr[0] + u * v * br[0] + (1 - u) * v * bl[0],
    (1 - u) * (1 - v) * tl[1] + u * (1 - v) * tr[1] + u * v * br[1] + (1 - u) * v * bl[1],
  ];

  const drawTri = (u0: number, v0: number, u1: number, v1: number, u2: number, v2: number) => {
    const [dx0, dy0] = bilerp(u0, v0);
    const [dx1, dy1] = bilerp(u1, v1);
    const [dx2, dy2] = bilerp(u2, v2);
    const sx0 = u0 * srcW, sy0 = v0 * srcH;
    const sx1 = u1 * srcW, sy1 = v1 * srcH;
    const sx2 = u2 * srcW, sy2 = v2 * srcH;

    const denom = sx0 * (sy1 - sy2) - sy0 * (sx1 - sx2) + (sx1 * sy2 - sx2 * sy1);
    if (Math.abs(denom) < 1e-4) return;

    const m11 = (dx0 * (sy1 - sy2) - sy0 * (dx1 - dx2) + (dx1 * sy2 - dx2 * sy1)) / denom;
    const m12 = (dy0 * (sy1 - sy2) - sy0 * (dy1 - dy2) + (dy1 * sy2 - dy2 * sy1)) / denom;
    const m21 = (sx0 * (dx1 - dx2) - dx0 * (sx1 - sx2) + (sx1 * dx2 - sx2 * dx1)) / denom;
    const m22 = (sx0 * (dy1 - dy2) - dy0 * (sx1 - sx2) + (sx1 * dy2 - sx2 * dx1)) / denom;
    const dx = (sx0 * (sy1 * dx2 - sy2 * dx1) - sy0 * (sx1 * dx2 - sx2 * dx1) + dx0 * (sx1 * sy2 - sx2 * sy1)) / denom;
    const dy = (sx0 * (sy1 * dy2 - sy2 * dy1) - sy0 * (sx1 * dy2 - sx2 * dy1) + dy0 * (sx1 * sy2 - sx2 * sy1)) / denom;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(dx0, dy0);
    ctx.lineTo(dx1, dy1);
    ctx.lineTo(dx2, dy2);
    ctx.closePath();
    ctx.clip();
    ctx.transform(m11, m12, m21, m22, dx, dy);
    ctx.drawImage(source, 0, 0, srcW, srcH);
    ctx.restore();
  };

  const subdiv = 6;
  for (let gy = 0; gy < subdiv; gy++) {
    for (let gx = 0; gx < subdiv; gx++) {
      const u0 = gx / subdiv;
      const v0 = gy / subdiv;
      const u1 = (gx + 1) / subdiv;
      const v1 = (gy + 1) / subdiv;
      drawTri(u0, v0, u1, v0, u1, v1);
      drawTri(u0, v0, u1, v1, u0, v1);
    }
  }
}

function applyChromaKeyPixels(workCanvas: HTMLCanvasElement, fx: EffectInstance): void {
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = workCanvas.width;
  const h = workCanvas.height;
  if (w === 0 || h === 0) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const [kr, kg, kb] = hexToRgb(String(fx.parameters.color ?? '#00FF00'));
  const tolerance = Math.max(0.01, Math.min(1, Number(fx.parameters.tolerance ?? 0.28)));
  const smoothness = Math.max(0, Math.min(0.4, Number(fx.parameters.smoothness ?? 0.08)));
  const spill = Math.max(0, Math.min(1, Number(fx.parameters.spill ?? 0.4)));
  const invert = Boolean(fx.parameters.invert);
  const maxDist = 441.67;

  const keyIsGreen = kg >= kr && kg >= kb;
  const keyIsBlue = kb > kr && kb > kg;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    const dist = Math.hypot(r - kr, g - kg, b - kb) / maxDist;

    let alphaMul = 1;
    if (dist <= tolerance) alphaMul = 0;
    else if (smoothness > 0.001 && dist < tolerance + smoothness) {
      alphaMul = (dist - tolerance) / smoothness;
    }
    if (invert) alphaMul = 1 - alphaMul;

    if (spill > 0.01 && alphaMul > 0 && alphaMul < 1) {
      if (keyIsGreen) {
        const avg = (r + b) * 0.5;
        if (g > avg) g = Math.round(g - (g - avg) * spill);
      } else if (keyIsBlue) {
        const avg = (r + g) * 0.5;
        if (b > avg) b = Math.round(b - (b - avg) * spill);
      }
      data[i + 1] = g;
      data[i + 2] = b;
    }
    data[i + 3] = Math.round(data[i + 3] * alphaMul);
  }
  ctx.putImageData(imgData, 0, 0);
}

function buildAlphaSilhouetteOutline(
  sourceCanvas: HTMLCanvasElement,
  color: string,
  thickness: number,
  softness: number,
  opacity: number,
  quality: string,
  position: string
): HTMLCanvasElement {
  const pad = Math.ceil(thickness + softness + 4);
  const out = createTempCanvas(sourceCanvas.width + pad * 2, sourceCanvas.height + pad * 2);
  const ctx = out.getContext('2d');
  if (!ctx) return sourceCanvas;

  const tint = createTempCanvas(sourceCanvas.width, sourceCanvas.height);
  const tctx = tint.getContext('2d');
  if (!tctx) return sourceCanvas;
  tctx.drawImage(sourceCanvas, 0, 0);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, tint.width, tint.height);

  const steps = quality === 'high' ? 16 : quality === 'fast' ? 8 : 12;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  if (softness > 0.2) ctx.filter = `blur(${softness}px)`;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(tint, pad + Math.cos(a) * thickness, pad + Math.sin(a) * thickness);
  }
  ctx.restore();

  if (position === 'inside') {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(sourceCanvas, pad, pad);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.drawImage(sourceCanvas, pad, pad);
  }
  return out;
}

function drawVignetteEffect(ctx: CanvasRenderingContext2D, w: number, h: number, fx: EffectInstance): void {
  const style = String(fx.parameters.style ?? 'circular');
  const strength = Math.max(0, Math.min(1, Number(fx.parameters.strength ?? 0.55)));
  const radius = Math.max(0.15, Math.min(1.2, Number(fx.parameters.radius ?? 0.55)));
  const softness = Math.max(0.05, Math.min(1, Number(fx.parameters.softness ?? 0.55)));
  const offX = Number(fx.parameters.offsetX ?? 0) * w;
  const offY = Number(fx.parameters.offsetY ?? 0) * h;
  const color = String(fx.parameters.color ?? '#000000');
  const invert = Boolean(fx.parameters.invert);
  const roundness = Math.max(0, Math.min(1, Number(fx.parameters.roundness ?? 0.8)));

  const effectiveStrength =
    style === 'intense' ? Math.min(1, strength * 1.35) : style === 'soft' ? strength * 0.65 : strength;

  ctx.save();
  ctx.filter = 'none';

  if (style === 'rectangular') {
    const rx = (1 - radius * 0.6) * w * 0.5;
    const ry = (1 - radius * 0.6) * h * 0.5;
    const innerW = Math.max(8, w - rx * 2);
    const innerH = Math.max(8, h - ry * 2);
    ctx.fillStyle = hexToRgba(color, effectiveStrength * 0.8);
    if (invert) {
      drawRoundedRectPath(ctx, offX - innerW / 2, offY - innerH / 2, innerW, innerH, roundness * 80);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      drawRoundedRectPath(ctx, offX - innerW / 2, offY - innerH / 2, innerW, innerH, roundness * 80);
      ctx.fill('evenodd');
    }
    ctx.restore();
    return;
  }

  if (style === 'cinematic') {
    const barH = h * (0.06 + effectiveStrength * 0.08);
    ctx.fillStyle = hexToRgba(color, 0.92);
    ctx.fillRect(-w / 2, -h / 2, w, barH);
    ctx.fillRect(-w / 2, h / 2 - barH, w, barH);
  }

  const maxR = Math.hypot(w, h) * 0.55;
  const innerR = maxR * Math.max(0.05, radius * (1 - softness * 0.55));
  const outerR = maxR * Math.max(innerR / maxR + 0.1, radius + softness * 0.45);
  const grad = ctx.createRadialGradient(offX, offY, innerR, offX, offY, outerR);
  if (invert) {
    grad.addColorStop(0, hexToRgba(color, effectiveStrength * 0.9));
    grad.addColorStop(1, hexToRgba(color, 0));
  } else {
    grad.addColorStop(0, hexToRgba(color, 0));
    grad.addColorStop(1, hexToRgba(color, effectiveStrength * 0.92));
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

const POST_PIXEL_EFFECT_IDS = new Set([
  'chroma-key',
  'vhs-tape',
  'vintage-film',
  'night-vision',
  'digital-glitch',
  'chromatic-aberration',
  'pixelate',
  'posterize',
  'duotone',
  'wave-distortion',
  'mosaic-tiles',
  'directional-blur',
  'radial-zoom-blur',
  'tilt-shift',
  'lens-flare',
  'lens-distortion',
  'light-leak',
  'bloom',
  'film-grain',
  'scanlines',
]);

function applySingleAdvancedEffectToCanvas(
  canvas: HTMLCanvasElement,
  fx: EffectInstance,
  playheadTicks: Tick
): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  if (w < 2 || h < 2) return;
  const sec = ticksToSeconds(playheadTicks);

  switch (fx.effectId) {
    case 'chroma-key':
      applyChromaKeyPixels(canvas, fx);
      break;
    case 'pixelate': {
      const sz = Math.max(2, Math.round(Number(fx.parameters.size ?? 12)));
      const sw = Math.max(1, Math.round(w / sz));
      const sh = Math.max(1, Math.round(h / sz));
      const tmp = createTempCanvas(sw, sh);
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(canvas, 0, 0, sw, sh);
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tmp, 0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
      }
      break;
    }
    case 'mosaic-tiles': {
      const tiles = Math.max(2, Math.min(24, Math.round(Number(fx.parameters.tiles ?? 3))));
      const tileW = w / tiles;
      const tileH = h / tiles;
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (let gy = 0; gy < tiles; gy++) {
        for (let gx = 0; gx < tiles; gx++) {
          ctx.drawImage(snap, gx * tileW, gy * tileH, tileW, tileH);
        }
      }
      break;
    }
    case 'posterize': {
      const levels = Math.max(2, Math.min(24, Math.round(Number(fx.parameters.levels ?? 5))));
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const step = 255 / (levels - 1);
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(Math.round(d[i] / step) * step);
        d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step);
        d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step);
      }
      ctx.putImageData(img, 0, 0);
      break;
    }
    case 'duotone': {
      const [sr, sg, sb] = hexToRgb(String(fx.parameters.shadowColor ?? '#1E1B4B'));
      const [hr, hg, hb] = hexToRgb(String(fx.parameters.highlightColor ?? '#38BDF8'));
      const mix = Math.max(0, Math.min(1, Number(fx.parameters.mix ?? fx.parameters.intensity ?? 0.85)));
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const dr = sr + (hr - sr) * lum;
        const dg = sg + (hg - sg) * lum;
        const db = sb + (hb - sb) * lum;
        d[i] = Math.round(d[i] * (1 - mix) + dr * mix);
        d[i + 1] = Math.round(d[i + 1] * (1 - mix) + dg * mix);
        d[i + 2] = Math.round(d[i + 2] * (1 - mix) + db * mix);
      }
      ctx.putImageData(img, 0, 0);
      break;
    }
    case 'chromatic-aberration': {
      const shiftPx = Math.max(0, Math.min(36, Number(fx.parameters.offsetPx ?? fx.parameters.shiftPx ?? 6)));
      const angRad = (Number(fx.parameters.angle ?? fx.parameters.angleDeg ?? 0) * Math.PI) / 180;
      const dx = Math.cos(angRad) * shiftPx;
      const dy = Math.sin(angRad) * shiftPx;
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.45;
      ctx.drawImage(snap, dx, dy);
      ctx.drawImage(snap, -dx, -dy);
      ctx.restore();
      break;
    }
    case 'digital-glitch': {
      const intensity = Math.max(0.05, Math.min(1, Number(fx.parameters.intensity ?? 0.65)));
      const blockCount = Math.max(3, Math.min(24, Math.round(Number(fx.parameters.blocks ?? 10))));
      const freq = Math.max(1, Number(fx.parameters.speed ?? fx.parameters.frequency ?? 12));
      const timeStep = Math.floor(sec * freq);
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      for (let i = 0; i < blockCount; i++) {
        const s = seededUnit(timeStep * 31 + i * 7.3);
        if (s < 0.28) continue;
        const sy = Math.floor(seededUnit(timeStep * 13 + i * 19.1) * h);
        const sh = Math.max(4, Math.min(h - sy, Math.round(h * 0.08 * (0.4 + seededUnit(i + timeStep)))));
        const offsetX = (seededUnit(timeStep * 41 + i * 5.7) - 0.5) * w * 0.14 * intensity;
        ctx.drawImage(snap, 0, sy, w, sh, offsetX, sy, w, sh);
      }
      break;
    }
    case 'wave-distortion': {
      const amp = Math.max(0, Math.min(40, Number(fx.parameters.amplitude ?? 10)));
      const freq = Math.max(1, Number(fx.parameters.frequency ?? 4));
      const speed = Number(fx.parameters.speed ?? 3);
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const strip = 3;
      for (let y = 0; y < h; y += strip) {
        const dx = Math.sin((y / h) * freq * Math.PI * 2 + sec * speed) * amp;
        ctx.drawImage(snap, 0, y, w, strip, dx, y, w, strip);
      }
      break;
    }
    case 'lens-distortion': {
      const amt = Math.max(-0.6, Math.min(0.6, Number(fx.parameters.amount ?? fx.parameters.k ?? 0.25)));
      if (Math.abs(amt) < 0.01) break;
      const srcImg = ctx.getImageData(0, 0, w, h);
      const dstImg = ctx.createImageData(w, h);
      const s = srcImg.data;
      const d = dstImg.data;
      const hw = w * 0.5;
      const hh = h * 0.5;
      for (let y = 0; y < h; y++) {
        const ny = (y - hh) / hh;
        for (let x = 0; x < w; x++) {
          const nx = (x - hw) / hw;
          const r2 = nx * nx + ny * ny;
          const factor = 1 + amt * r2;
          const sx = Math.round((nx / factor) * hw + hw);
          const sy = Math.round((ny / factor) * hh + hh);
          const di = (y * w + x) * 4;
          if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
            const si = (sy * w + sx) * 4;
            d[di] = s[si];
            d[di + 1] = s[si + 1];
            d[di + 2] = s[si + 2];
            d[di + 3] = s[si + 3];
          }
        }
      }
      ctx.putImageData(dstImg, 0, 0);
      break;
    }
    case 'directional-blur': {
      const dist = Math.max(2, Math.min(48, Number(fx.parameters.distance ?? 16)));
      const angRad = (Number(fx.parameters.angle ?? fx.parameters.angleDeg ?? 0) * Math.PI) / 180;
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      const taps = 6;
      ctx.save();
      ctx.globalAlpha = 1 / taps;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < taps; i++) {
        const k = i / (taps - 1) - 0.5;
        ctx.drawImage(snap, Math.cos(angRad) * dist * k, Math.sin(angRad) * dist * k);
      }
      ctx.restore();
      break;
    }
    case 'radial-zoom-blur': {
      const strength = Math.max(0.02, Math.min(0.45, Number(fx.parameters.strength ?? 0.25)));
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      ctx.save();
      ctx.globalAlpha = 0.22;
      const taps = 5;
      for (let i = 1; i <= taps; i++) {
        const sc = 1 + (i / taps) * strength;
        const dw = w * sc;
        const dh = h * sc;
        ctx.drawImage(snap, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      ctx.restore();
      break;
    }
    case 'tilt-shift': {
      const focusY = Math.max(0.1, Math.min(0.9, Number(fx.parameters.focusY ?? 0.5)));
      const blurPx = Math.max(2, Math.min(24, Number(fx.parameters.blur ?? fx.parameters.blurRadius ?? 10)));
      const band = Math.max(0.1, Math.min(0.6, Number(fx.parameters.bandHeight ?? fx.parameters.bandWidth ?? 0.26)));
      const blurred = createTempCanvas(w, h);
      const bctx = blurred.getContext('2d');
      if (bctx) {
        bctx.filter = `blur(${blurPx}px)`;
        bctx.drawImage(canvas, 0, 0);
        bctx.filter = 'none';
        bctx.globalCompositeOperation = 'destination-out';
        const grad = bctx.createLinearGradient(0, 0, 0, h);
        const topEdge = Math.max(0, focusY - band);
        const botEdge = Math.min(1, focusY + band);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(topEdge, 'rgba(0,0,0,1)');
        grad.addColorStop(botEdge, 'rgba(0,0,0,1)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        bctx.fillStyle = grad;
        bctx.fillRect(0, 0, w, h);
        ctx.drawImage(blurred, 0, 0);
      }
      break;
    }
    case 'bloom': {
      const intensity = Math.max(0.1, Math.min(1.5, Number(fx.parameters.intensity ?? 0.65)));
      const radius = Math.max(4, Math.min(48, Number(fx.parameters.radius ?? 18)));
      const glow = createTempCanvas(w, h);
      const gctx = glow.getContext('2d');
      if (gctx) {
        gctx.filter = `brightness(1.25) blur(${radius}px)`;
        gctx.drawImage(canvas, 0, 0);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.min(0.85, intensity * 0.55);
        ctx.drawImage(glow, 0, 0);
        ctx.restore();
      }
      break;
    }
    case 'lens-flare': {
      const intensity = Math.max(0.1, Math.min(1.5, Number(fx.parameters.intensity ?? 0.7)));
      const fxX = Math.max(0, Math.min(1, Number(fx.parameters.x ?? fx.parameters.posX ?? 0.72))) * w;
      const fxY = Math.max(0, Math.min(1, Number(fx.parameters.y ?? fx.parameters.posY ?? 0.25))) * h;
      const tint = String(fx.parameters.tintColor ?? fx.parameters.color ?? '#38BDF8');
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const coreR = Math.max(w, h) * 0.35;
      const grad = ctx.createRadialGradient(fxX, fxY, 0, fxX, fxY, coreR);
      grad.addColorStop(0, `rgba(255,255,255,${0.9 * Math.min(1, intensity)})`);
      grad.addColorStop(0.2, hexToRgba(tint, 0.55 * Math.min(1, intensity)));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      const streak = ctx.createLinearGradient(0, fxY, w, fxY);
      streak.addColorStop(0, 'rgba(0,0,0,0)');
      streak.addColorStop(0.5, hexToRgba(tint, 0.48 * Math.min(1, intensity)));
      streak.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = streak;
      ctx.fillRect(0, fxY - h * 0.012, w, h * 0.024);
      ctx.restore();
      break;
    }
    case 'light-leak': {
      const intensity = Math.max(0.1, Math.min(1, Number(fx.parameters.intensity ?? 0.55)));
      const c1 = String(fx.parameters.color ?? fx.parameters.colorA ?? '#FB923C');
      const c2 = String(fx.parameters.colorB ?? '#EC4899');
      const sweep = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(sec * 1.4));
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createLinearGradient(0, 0, w * sweep, h);
      g.addColorStop(0, hexToRgba(c1, intensity * 0.72));
      g.addColorStop(0.5, hexToRgba(c2, intensity * 0.38));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }
    case 'scanlines': {
      const spacing = Math.max(2, Math.round(Number(fx.parameters.spacing ?? 5)));
      const opacity = Math.max(0.05, Math.min(0.85, Number(fx.parameters.opacity ?? 0.32)));
      ctx.save();
      ctx.fillStyle = `rgba(0,0,0,${opacity})`;
      for (let y = 0; y < h; y += spacing) ctx.fillRect(0, y, w, Math.max(1, Math.floor(spacing / 2)));
      ctx.restore();
      break;
    }
    case 'film-grain': {
      const amount = Math.max(0.02, Math.min(0.8, Number(fx.parameters.amount ?? 0.22)));
      const count = Math.round(w * h * 0.015 * amount);
      const step = Math.floor(sec * 24);
      ctx.save();
      for (let i = 0; i < count; i++) {
        const gx = seededUnit(step * 17 + i * 3.1) * w;
        const gy = seededUnit(step * 29 + i * 7.7) * h;
        const bright = seededUnit(i + step) > 0.5;
        ctx.fillStyle = bright ? `rgba(255,255,255,${amount * 0.45})` : `rgba(0,0,0,${amount * 0.45})`;
        ctx.fillRect(gx, gy, 2, 2);
      }
      ctx.restore();
      break;
    }
    case 'vhs-tape': {
      const intensity = Math.max(0.1, Math.min(1, Number(fx.parameters.intensity ?? 0.72)));
      const bleed = Math.max(0, Math.min(1, Number(fx.parameters.colorBleed ?? 0.6)));
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.24 * bleed;
      ctx.drawImage(snap, 4 * intensity, 0);
      ctx.drawImage(snap, -4 * intensity, 0);
      ctx.restore();

      const bandY = ((sec * 0.28) % 1) * h;
      const bandH = Math.max(8, h * 0.07);
      const jitterX = (seededUnit(Math.floor(sec * 24)) - 0.5) * 14 * intensity;
      ctx.drawImage(snap, 0, bandY, w, bandH, jitterX, bandY, w, bandH);
      ctx.fillStyle = `rgba(0,0,0,${0.22 * intensity})`;
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);

      if (fx.parameters.showHud !== false && fx.parameters.showDate !== false) {
        const hudText = String(fx.parameters.hudText ?? fx.parameters.dateText ?? 'REC 1998-08-14');
        const fontPx = Math.max(12, Math.round(h * 0.036));
        ctx.save();
        ctx.font = `700 ${fontPx}px "JetBrains Mono", monospace`;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(`● ${hudText}`, w * 0.05, h * 0.08);
        const mins = String(Math.floor(sec / 60)).padStart(2, '0');
        const secs = String(Math.floor(sec % 60)).padStart(2, '0');
        ctx.fillText(`00:${mins}:${secs}`, w * 0.05, h * 0.93);
        ctx.restore();
      }
      break;
    }
    case 'vintage-film': {
      const flicker = Math.max(0, Math.min(1, Number(fx.parameters.flicker ?? 0.45)));
      const scratches = Math.max(0, Math.min(1, Number(fx.parameters.scratches ?? 0.5)));
      const sepiaMix = Math.max(0, Math.min(1, Number(fx.parameters.sepia ?? fx.parameters.sepiaMix ?? 0.6)));
      const pulse = 1 - Math.abs(Math.sin(sec * 23)) * 0.16 * flicker;
      const snap = createTempCanvas(w, h);
      snap.getContext('2d')?.drawImage(canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.filter = `sepia(${sepiaMix.toFixed(2)}) brightness(${pulse.toFixed(2)}) contrast(1.12)`;
      ctx.drawImage(snap, 0, (seededUnit(Math.floor(sec * 18)) - 0.5) * 3 * flicker);
      ctx.restore();
      const scratchCount = Math.round(scratches * 5);
      const step = Math.floor(sec * 12);
      ctx.strokeStyle = `rgba(255,245,220,${0.32 * scratches})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < scratchCount; i++) {
        const sx = seededUnit(step * 11 + i * 9.3) * w;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + (seededUnit(i + step) - 0.5) * 4, h);
        ctx.stroke();
      }
      break;
    }
    case 'night-vision': {
      const gain = Math.max(0.3, Math.min(1.5, Number(fx.parameters.intensity ?? fx.parameters.gain ?? 0.85)));
      const noise = Math.max(0, Math.min(1, Number(fx.parameters.noise ?? 0.35)));
      const [tr, tg, tb] = hexToRgb(String(fx.parameters.tintColor ?? '#22C55E'));
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const step = Math.floor(sec * 24);
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.min(1, ((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255) * (0.9 + gain * 0.55));
        const n = (seededUnit(step + (i >> 2) * 0.13) - 0.5) * noise * 0.3;
        const v = Math.max(0, Math.min(1, lum + n));
        d[i] = Math.round(v * tr);
        d[i + 1] = Math.round(v * tg);
        d[i + 2] = Math.round(v * tb);
      }
      ctx.putImageData(img, 0, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);

      if (fx.parameters.showHud !== false && fx.parameters.showReticle !== false) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(String(fx.parameters.tintColor ?? '#22C55E'), 0.65);
        ctx.lineWidth = 1.5;
        const r = Math.min(w, h) * 0.36;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w / 2 - r * 0.3, h / 2);
        ctx.lineTo(w / 2 + r * 0.3, h / 2);
        ctx.moveTo(w / 2, h / 2 - r * 0.3);
        ctx.lineTo(w / 2, h / 2 + r * 0.3);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
  }
}

export class PreviewEngine implements IPreviewEngine {
  public backend: PreviewBackendKind = 'none';
  private canvas: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private workCanvas: HTMLCanvasElement | null = null;
  private compCache = new Map<string, HTMLCanvasElement>();

  public readonly webCodecsAvailable: boolean =
    typeof window !== 'undefined' && 'VideoDecoder' in window && 'AudioDecoder' in window;

  attachCanvas(canvas: HTMLCanvasElement): void {
    this.detachCanvas();
    this.canvas = canvas;
    const ctx2d = canvas.getContext('2d', { alpha: true });
    if (ctx2d) {
      this.ctx2d = ctx2d;
      this.backend = 'canvas2d';
    } else {
      this.backend = 'none';
    }
  }

  private getWorkCanvas(w: number, h: number): HTMLCanvasElement {
    if (!this.workCanvas) this.workCanvas = document.createElement('canvas');
    const clampedW = Math.max(1, Math.min(1280, Math.round(w)));
    const clampedH = Math.max(1, Math.min(1280, Math.round(h)));
    if (this.workCanvas.width !== clampedW || this.workCanvas.height !== clampedH) {
      this.workCanvas.width = clampedW;
      this.workCanvas.height = clampedH;
    } else {
      this.workCanvas.getContext('2d')?.clearRect(0, 0, clampedW, clampedH);
    }
    return this.workCanvas;
  }

  private drawMissingCard(ctx: CanvasRenderingContext2D, label: string, width: number, height: number): void {
    ctx.fillStyle = '#2B1517';
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.strokeStyle = '#8C3A42';
    ctx.lineWidth = Math.max(2, width * 0.004);
    ctx.strokeRect(-width / 2 + 2, -height / 2 + 2, width - 4, height - 4);
    ctx.fillStyle = '#F5A3AA';
    ctx.font = `600 ${Math.max(18, Math.round(height * 0.055))}px "Manrope", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MEDIA SIN CONEXIÓN', 0, -height * 0.04);
    ctx.fillStyle = '#E5D1D3';
    ctx.font = `400 ${Math.max(13, Math.round(height * 0.032))}px "DM Sans", sans-serif`;
    ctx.fillText(label, 0, height * 0.05);
  }

  private drawBackgroundItem(ctx: CanvasRenderingContext2D, item: BackgroundTimelineItem, width: number, height: number): void {
    const cfg = item.pattern ? { ...item.background, pattern: item.pattern } : item.background;
    ctx.save();
    ctx.translate(-width / 2, -height / 2);
    renderProjectBackgroundToCanvas(ctx, width, height, cfg);
    ctx.restore();
  }

  private drawCreditsSequence(
    ctx: CanvasRenderingContext2D,
    cfg: CreditsConfig,
    localTicks: Tick,
    durationTicks: Tick,
    width: number,
    height: number,
    mediaElements: ReadonlyMap<string, HTMLVideoElement | HTMLImageElement>
  ): void {
    const durSec = Math.max(2, ticksToSeconds(durationTicks));
    const sec = ticksToSeconds(localTicks);
    const progress = Math.max(0, Math.min(1, (sec * cfg.globalSpeed) / durSec));

    if (cfg.backgroundColor && cfg.backgroundColor !== 'transparent') {
      ctx.fillStyle = cfg.backgroundColor;
      ctx.fillRect(-width / 2, -height / 2, width, height);
    }

    const totalBlockHeights = cfg.blocks.map((b) => {
      const cols = Math.max(1, Math.min(4, cfg.layout === 'two-column' ? 2 : b.columns || 1));
      const numGridRows = Math.ceil(b.rows.length / cols);
      const mediaBonus = b.mediaId ? 140 : 0;
      return cfg.titleSizePx * 1.8 + numGridRows * (cfg.rowSizePx * 1.35 + cfg.rowSpacingPx) + mediaBonus + cfg.blockSpacingPx;
    });
    const totalScrollH = totalBlockHeights.reduce((a, b) => a + b, 0);

    ctx.save();
    if (cfg.motion === 'vertical-scroll' || cfg.layout === 'vertical-scroll') {
      const startY = height * 0.52;
      const endY = -height * 0.52 - totalScrollH;
      ctx.translate(0, startY + (endY - startY) * progress);
    } else if (cfg.motion === 'horizontal-scroll' || cfg.layout === 'lateral') {
      const span = width * Math.max(1.4, cfg.blocks.length * 0.85);
      ctx.translate(width * 0.55 - progress * (span + width), -totalScrollH * 0.28);
    } else {
      ctx.translate(0, -Math.min(height * 0.38, totalScrollH * 0.42));
    }

    let cursorY = 0;
    cfg.blocks.forEach((block, bIdx) => {
      const blockCount = Math.max(1, cfg.blocks.length);
      const blockWindowStart = (bIdx / blockCount) * 0.82;
      const localBlockT = Math.max(0, Math.min(1, (sec - bIdx * cfg.blockDelaySec) / 0.8));

      let blockAlpha = 1;
      if (cfg.motion === 'block-appear' || cfg.motion === 'progressive-reveal') {
        blockAlpha = sec >= blockWindowStart * durSec ? Math.min(1, (sec - blockWindowStart * durSec) * 2.2) : 0;
      } else if (cfg.motion === 'fade') {
        const segDur = durSec / blockCount;
        const startS = bIdx * segDur;
        const endS = startS + segDur;
        if (sec < startS || sec > endS) blockAlpha = 0;
        else {
          const edge = Math.min(0.45, segDur * 0.25);
          blockAlpha = Math.min(1, (sec - startS) / edge, (endS - sec) / edge);
        }
      } else if (cfg.motion === 'row-by-row') {
        blockAlpha = localBlockT;
      }

      if (blockAlpha <= 0.01) {
        cursorY += totalBlockHeights[bIdx];
        return;
      }

      ctx.save();
      ctx.globalAlpha *= blockAlpha;
      const blockCenterX =
        cfg.motion === 'horizontal-scroll' || cfg.layout === 'lateral' ? bIdx * (width * 0.72) : 0;
      const yDraw = cfg.motion === 'horizontal-scroll' || cfg.layout === 'lateral' ? 0 : cursorY;

      // Optional media/logo inside credit block
      if (block.mediaId) {
        const mel = mediaElements.get(block.mediaId);
        if (mel) {
          ctx.drawImage(mel, blockCenterX - 64, yDraw, 128, 100);
          cursorY += 118;
        }
      }

      // Decorative accent bar for featured-titles / sections
      if (block.decorativeAccent || cfg.layout === 'featured-titles' || cfg.layout === 'sections') {
        ctx.fillStyle = cfg.accentColor;
        drawRoundedRectPath(ctx, blockCenterX - 70, yDraw + cfg.titleSizePx * 1.15, 140, 4, 2);
        ctx.fill();
      }

      ctx.font = `700 ${cfg.titleSizePx}px "${cfg.fontFamily}", sans-serif`;
      ctx.fillStyle = cfg.titleColor;
      ctx.textAlign = cfg.align;
      ctx.textBaseline = 'top';
      const anchorX =
        cfg.align === 'left' ? -width * 0.38 : cfg.align === 'right' ? width * 0.38 : blockCenterX;
      ctx.fillText(block.title, anchorX, yDraw);

      let rowY = yDraw + cfg.titleSizePx * 1.65;
      const cols = Math.max(1, Math.min(4, cfg.layout === 'two-column' ? 2 : cfg.layout === 'minimal' ? 1 : block.columns || 1));
      const colW = (width * 0.76) / cols;

      block.rows.forEach((row, rIdx) => {
        const colIdx = rIdx % cols;
        const gridRow = Math.floor(rIdx / cols);
        const ry = rowY + gridRow * (cfg.rowSizePx * 1.35 + cfg.rowSpacingPx);
        const rowAlpha =
          cfg.motion === 'row-by-row'
            ? Math.max(0, Math.min(1, (sec - (bIdx * cfg.blockDelaySec + rIdx * 0.25)) * 2.5))
            : 1;
        if (rowAlpha <= 0.01) return;

        ctx.save();
        ctx.globalAlpha *= rowAlpha;
        ctx.font = `500 ${cfg.rowSizePx}px "${cfg.fontFamily}", sans-serif`;
        if (cols === 1) {
          if (row.role) {
            ctx.textAlign = 'right';
            ctx.fillStyle = cfg.roleColor;
            ctx.fillText(row.role, blockCenterX - 18, ry);
            ctx.textAlign = 'left';
            ctx.fillStyle = cfg.nameColor;
            ctx.fillText(row.name, blockCenterX + 18, ry);
          } else {
            ctx.textAlign = cfg.align;
            ctx.fillStyle = cfg.nameColor;
            ctx.fillText(row.name, anchorX, ry);
          }
        } else {
          const cx = blockCenterX - (width * 0.76) / 2 + (colIdx + 0.5) * colW;
          ctx.textAlign = 'center';
          ctx.fillStyle = cfg.roleColor;
          if (row.role) ctx.fillText(`${row.role} — ${row.name}`, cx, ry);
          else {
            ctx.fillStyle = cfg.nameColor;
            ctx.fillText(row.name, cx, ry);
          }
        }
        ctx.restore();
      });

      ctx.restore();
      cursorY += totalBlockHeights[bIdx];
    });
    ctx.restore();
  }

  private drawVisualizerLayer(
    ctx: CanvasRenderingContext2D,
    item: VisualizerTimelineItem,
    playheadTicks: Tick,
    timeline: TimelineState,
    audioAnalyses?: ReadonlyMap<string, AudioAnalysisData>
  ): void {
    const w = Math.max(40, item.widthPx);
    const h = Math.max(30, item.heightPx);
    const count = Math.max(6, Math.min(64, item.barCount));

    let analysis: AudioAnalysisData | undefined;
    let timeSec = ticksToSeconds(playheadTicks);
    if (audioAnalyses) {
      const audioClip = timeline.items.find(
        (c) =>
          (c.type === 'audio' || c.type === 'video') &&
          c.sourceMediaId &&
          !c.audio.muted &&
          playheadTicks >= c.startTicks &&
          playheadTicks <= c.startTicks + c.durationTicks &&
          (!item.audioMediaId || c.sourceMediaId === item.audioMediaId) &&
          audioAnalyses.has(c.sourceMediaId)
      );
      if (audioClip?.sourceMediaId) {
        analysis = audioAnalyses.get(audioClip.sourceMediaId);
        timeSec = ticksToSeconds(
          audioClip.sourceInTicks + (playheadTicks - audioClip.startTicks) * (audioClip.playbackRate ?? 1)
        );
      }
    }

    const bands = analysis
      ? sampleSpectrumBandsAtTime(analysis, timeSec, count).map((v) =>
          Math.max(0.05, Math.min(1, v * item.sensitivity))
        )
      : Array.from({ length: count }, (_, i) =>
          0.14 + 0.1 * Math.abs(Math.sin(timeSec * 3.5 + i * 0.45))
        );

    const grad = ctx.createLinearGradient(-w / 2, h / 2, w / 2, -h / 2);
    grad.addColorStop(0, item.primaryColor);
    grad.addColorStop(1, item.secondaryColor);
    ctx.fillStyle = grad;
    ctx.strokeStyle = grad;

    if (item.visualizerStyle === 'circular') {
      const baseR = Math.min(w, h) * 0.28;
      const maxBar = Math.min(w, h) * 0.22;
      ctx.lineWidth = Math.max(2, (Math.PI * 2 * baseR) / (count * 1.8));
      ctx.lineCap = item.roundCaps ? 'round' : 'butt';
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
        const len = bands[i] * maxBar;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * baseR, Math.sin(ang) * baseR);
        ctx.lineTo(Math.cos(ang) * (baseR + len), Math.sin(ang) * (baseR + len));
        ctx.stroke();
      }
      return;
    }

    if (item.visualizerStyle === 'waveform') {
      ctx.lineWidth = Math.max(2, h * 0.025);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const u = i / Math.max(1, count - 1);
        const x = -w / 2 + u * w;
        const sign = i % 2 === 0 ? 1 : -1;
        const y = sign * bands[i] * (h * 0.45);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      return;
    }

    if (item.visualizerStyle === 'pulse-rings') {
      const energy = bands.reduce((a, b) => a + b, 0) / bands.length;
      for (let r = 0; r < 4; r++) {
        const rad = Math.min(w, h) * (0.14 + r * 0.1 + energy * 0.14);
        ctx.save();
        ctx.globalAlpha *= 1 - r * 0.2;
        ctx.lineWidth = Math.max(2, 6 - r);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (item.visualizerStyle === 'dots-wave') {
      const step = w / count;
      for (let i = 0; i < count; i++) {
        const x = -w / 2 + (i + 0.5) * step;
        const y = (bands[i] - 0.5) * -h * 0.85;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(3, step * 0.34), 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    const step = w / count;
    const bw = Math.max(2, step * 0.68);
    const radius = item.roundCaps ? bw / 2 : 0;
    for (let i = 0; i < count; i++) {
      const bh = Math.max(4, bands[i] * h);
      const x = -w / 2 + i * step + (step - bw) / 2;
      const y = item.visualizerStyle === 'mirror-bars' ? -bh / 2 : h / 2 - bh;
      drawRoundedRectPath(ctx, x, y, bw, bh, radius);
      ctx.fill();
    }
  }

  private drawParticleLayer(
    ctx: CanvasRenderingContext2D,
    item: ParticleTimelineItem,
    localTicks: Tick,
    mediaElements: ReadonlyMap<string, HTMLVideoElement | HTMLImageElement>,
    audioEnergyBoost = 1
  ): void {
    const sec = ticksToSeconds(localTicks);
    const durSec = Math.max(0.5, ticksToSeconds(item.durationTicks));
    const count = Math.max(4, Math.min(260, item.count));
    const baseDirRad = (item.directionDeg * Math.PI) / 180;
    const spreadRad = (item.spreadDeg * Math.PI) / 180;
    const cycleSec = item.preset === 'rain' ? 1.1 : item.preset === 'snow' ? 4.2 : 2.6;
    const burstMode = item.burstMode ?? 'continuous';
    const interval = Math.max(0.3, item.intervalSec ?? 1.2);
    const fxForce = item.forceX ?? 0;
    const fyForce = item.forceY ?? 0;
    const attract = item.attractStrength ?? 0;
    const repel = item.repelStrength ?? 0;
    const orbit = item.orbitalSpeed ?? 0;
    const rotSpd = ((item.rotationSpeedDeg ?? 90) * Math.PI) / 180;
    const opStart = item.opacityStart ?? 1;
    const opEnd = item.opacityEnd ?? 0;
    const customImg =
      item.preset === 'custom' && item.customImageMediaId
        ? mediaElements.get(item.customImageMediaId)
        : undefined;

    for (let i = 0; i < count; i++) {
      const s1 = seededUnit(item.seed * 7 + i * 13.7);
      const s2 = seededUnit(item.seed * 19 + i * 5.3);
      const s3 = seededUnit(item.seed * 31 + i * 17.9);
      const s4 = seededUnit(item.seed * 47 + i * 23.1);

      let life = ((sec / cycleSec + s1) % 1 + 1) % 1;
      if (burstMode === 'explosion') {
        life = Math.min(1, sec / Math.min(durSec, 1.8));
      } else if (burstMode === 'interval') {
        life = (sec % interval) / interval;
      } else if (burstMode === 'reconstruct') {
        life = Math.max(0, 1 - Math.min(1, sec / Math.min(durSec, 2.2)));
      } else if (burstMode === 'disintegrate') {
        life = Math.min(1, sec / durSec + s1 * 0.15);
      }

      let startX = 0;
      let startY = 0;
      if (item.emitterShape === 'line') {
        startX = (s2 - 0.5) * item.emitterWidth;
      } else if (item.emitterShape === 'box') {
        startX = (s2 - 0.5) * item.emitterWidth;
        startY = (s3 - 0.5) * item.emitterHeight;
      } else if (item.emitterShape === 'circle') {
        const a = s2 * Math.PI * 2;
        const r = Math.sqrt(s3) * (item.emitterWidth * 0.5);
        startX = Math.cos(a) * r;
        startY = Math.sin(a) * r;
      }

      const ang = burstMode === 'explosion' || burstMode === 'disintegrate'
        ? s1 * Math.PI * 2
        : baseDirRad + (s4 - 0.5) * spreadRad;
      const spd = item.speed * (0.65 + s2 * 0.7) * audioEnergyBoost;
      const t = life * cycleSec;
      let px = startX + Math.cos(ang) * spd * t + 0.5 * fxForce * t * t;
      let py = startY + Math.sin(ang) * spd * t + 0.5 * (item.gravity + fyForce) * t * t;

      if (burstMode === 'path-follow') {
        const theta = life * Math.PI * 2 + s1 * 2;
        px = Math.cos(theta) * (item.emitterWidth * 0.5) + (s2 - 0.5) * 18;
        py = Math.sin(theta * 2) * (item.emitterHeight * 0.45) + (s3 - 0.5) * 18;
      }

      if (Math.abs(orbit) > 0.05) {
        const oAng = sec * orbit + s1 * Math.PI * 2;
        const cosO = Math.cos(oAng);
        const sinO = Math.sin(oAng);
        const ox = px * cosO - py * sinO;
        const oy = px * sinO + py * cosO;
        px = ox;
        py = oy;
      }

      if (attract > 0.01) {
        const pull = Math.max(0.05, 1 - life * attract * 0.9);
        px *= pull;
        py *= pull;
      } else if (repel > 0.01) {
        const push = 1 + life * repel * 1.4;
        px *= push;
        py *= push;
      }

      const baseSize = item.sizePx * (1 + (s3 - 0.5) * 2 * item.sizeVariation);
      const endSize = item.endSizePx !== undefined ? item.endSizePx : baseSize;
      const size = Math.max(1.5, (baseSize + (endSize - baseSize) * life) * (0.7 + 0.3 * audioEnergyBoost));
      const fadeEnv = opStart + (opEnd - opStart) * life;
      const alpha = Math.max(0, Math.min(1, fadeEnv * (life < 0.08 ? life / 0.08 : 1)));

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(px, py);
      ctx.rotate(sec * rotSpd + s4 * 6.28);
      ctx.fillStyle = i % 2 === 0 ? item.primaryColor : item.secondaryColor;
      ctx.strokeStyle = ctx.fillStyle;

      if (customImg) {
        ctx.drawImage(customImg, -size, -size, size * 2, size * 2);
      } else if (item.preset === 'rain' || item.preset === 'lines') {
        ctx.lineWidth = Math.max(1.4, size * 0.28);
        ctx.beginPath();
        ctx.moveTo(-size * 1.8, 0);
        ctx.lineTo(size * 1.8, 0);
        ctx.stroke();
      } else if (item.preset === 'squares' || item.preset === 'confetti' || item.preset === 'geometric') {
        ctx.fillRect(-size * 0.8, -size * (item.preset === 'confetti' ? 0.45 : 0.8), size * 1.6, size * (item.preset === 'confetti' ? 0.9 : 1.6));
      } else if (item.preset === 'fragments') {
        ctx.beginPath();
        ctx.moveTo(0, -size * 1.1);
        ctx.lineTo(size, size * 0.8);
        ctx.lineTo(-size * 0.9, size * 0.4);
        ctx.closePath();
        ctx.fill();
      } else if (item.preset === 'stars' || item.preset === 'sparkles') {
        const spikes = item.preset === 'stars' ? 5 : 4;
        ctx.beginPath();
        for (let k = 0; k < spikes * 2; k++) {
          const r = k % 2 === 0 ? size * 1.35 : size * 0.5;
          const a = (k / (spikes * 2)) * Math.PI * 2;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else if (item.preset === 'glow-orbs') {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.8);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.35, i % 2 === 0 ? item.primaryColor : item.secondaryColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, size * 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.preset === 'bubbles') {
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (item.preset === 'smoke') {
        ctx.globalAlpha *= 0.26;
        ctx.beginPath();
        ctx.arc(0, 0, size * (1.2 + life * 2.2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawTextLayer(
    ctx: CanvasRenderingContext2D,
    item: TextTimelineItem,
    localTicks: Tick,
    timeline: TimelineState,
    playheadTicks: Tick,
    audioAnalyses?: ReadonlyMap<string, AudioAnalysisData>
  ): void {
    if (item.customFontName && item.customFontDataUrl) {
      ensureCustomFontLoaded(item.customFontName, item.customFontDataUrl);
    }

    let activeText = item.textContent || 'Texto';
    if (item.textCues && item.textCues.length > 0) {
      const cue = item.textCues.find((c) => localTicks >= c.startTicks && localTicks <= c.endTicks);
      if (cue) activeText = cue.text;
    }

    if (item.textTransformCase === 'lowercase') activeText = activeText.toLowerCase();
    else if (item.textTransformCase === 'uppercase') activeText = activeText.toUpperCase();

    const animMode = item.textAnimation?.mode ?? 'none';
    const animSpeed = item.textAnimation?.speed ?? 1;
    const animInt = item.textAnimation?.intensity ?? 1;
    const sec = ticksToSeconds(localTicks);
    const durSec = Math.max(0.4, ticksToSeconds(item.durationTicks));

    let beatHit = 0;
    if (audioAnalyses) {
      const audioClip = timeline.items.find(
        (c) =>
          (c.type === 'audio' || c.type === 'video') &&
          c.sourceMediaId &&
          !c.audio.muted &&
          playheadTicks >= c.startTicks &&
          playheadTicks <= c.startTicks + c.durationTicks &&
          audioAnalyses.has(c.sourceMediaId)
      );
      if (audioClip?.sourceMediaId) {
        const analysis = audioAnalyses.get(audioClip.sourceMediaId);
        const aSec = ticksToSeconds(audioClip.sourceInTicks + (playheadTicks - audioClip.startTicks));
        beatHit = sampleAudioParamAtTime(analysis, aSec, 'beatPulse');
      }
    }

    if (animMode === 'word') {
      const words = activeText.split(/\s+/);
      const shownCount = Math.max(1, Math.min(words.length, Math.ceil(sec * 3.5 * animSpeed + 0.01)));
      activeText = words.slice(0, shownCount).join(' ');
    } else if (animMode === 'char' || animMode === 'typewriter') {
      const chars = [...activeText];
      const shownCount = Math.max(1, Math.min(chars.length, Math.floor(sec * 16 * animSpeed) + 1));
      activeText =
        chars.slice(0, shownCount).join('') +
        (animMode === 'typewriter' && shownCount < chars.length && Math.floor(sec * 3) % 2 === 0 ? '|' : '');
    } else if (animMode === 'beat-step') {
      const words = activeText.split(/\s+/);
      if (words.length > 1) {
        const stepIdx = Math.floor((sec * 2 * animSpeed) % words.length);
        activeText = words[stepIdx];
      }
    }

    const fontSize = Math.max(12, item.fontSizePx);
    const weight = item.fontWeight ?? 600;
    const activeFont = item.customFontName || item.fontFamily;
    ctx.font = `${weight} ${fontSize}px "${activeFont}", sans-serif`;
    const align = item.align ?? 'center';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';

    ctx.save();
    if (animMode === 'flicker') {
      const f = Math.sin(sec * 28 * animSpeed) * 0.5 + 0.5;
      ctx.globalAlpha *= f > 0.2 ? 1 : 0.35;
    } else if (animMode === 'horizontal-shift' || animMode === 'marquee') {
      const dx =
        animMode === 'marquee'
          ? ((sec * 160 * animSpeed) % 700) - 350
          : Math.sin(sec * 3.5 * animSpeed) * 48 * animInt;
      ctx.translate(dx, 0);
    } else if (animMode === 'jitter') {
      const jx = (seededUnit(Math.floor(sec * 24)) - 0.5) * 14 * animInt;
      const jy = (seededUnit(Math.floor(sec * 24) + 77) - 0.5) * 14 * animInt;
      ctx.translate(jx, jy);
    } else if (animMode === 'pulse') {
      const sc = 1 + (0.08 * Math.sin(sec * 5 * animSpeed) + beatHit * 0.14) * animInt;
      ctx.scale(sc, sc);
    }

    if (item.shadowBlurPx && item.shadowBlurPx > 0) {
      ctx.shadowColor = item.shadowColor || 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = item.shadowBlurPx;
      ctx.shadowOffsetY = Math.round(item.shadowBlurPx * 0.2);
    }

    const lines = activeText.split('\n');
    const lineHeight = fontSize * (item.lineHeight ?? 1.2);
    const totalH = lines.length * lineHeight;

    if (item.backgroundColor && item.backgroundColor.trim().length > 0) {
      const maxWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const padX = fontSize * 0.45;
      const padY = fontSize * 0.25;
      const rectX = align === 'left' ? -padX : align === 'right' ? -maxWidth - padX : -maxWidth / 2 - padX;
      ctx.fillStyle = item.backgroundColor;
      drawRoundedRectPath(ctx, rectX, -totalH / 2 - padY, maxWidth + padX * 2, totalH + padY * 2, 10);
      ctx.fill();
    }

    const getFillStyle = (yPos: number): string | CanvasGradient => {
      if (item.gradientEnabled && item.gradientColor) {
        const g = ctx.createLinearGradient(0, yPos - fontSize * 0.6, 0, yPos + fontSize * 0.6);
        g.addColorStop(0, item.fillColor || '#FFFFFF');
        g.addColorStop(1, item.gradientColor);
        return g;
      }
      return item.fillColor || '#FFFFFF';
    };

    const isPerCharAnim =
      animMode === 'bounce-chars' ||
      animMode === 'scale-chars' ||
      animMode === 'rotate-chars' ||
      animMode === 'random-chars' ||
      animMode === 'dispersion' ||
      animMode === 'reconstruction' ||
      animMode === 'fragmentation' ||
      animMode === 'char-sequence' ||
      item.pathMode === 'arc' ||
      item.pathMode === 'wave' ||
      item.pathMode === 'circle';

    const revealFrac = Math.max(0, Math.min(1, (sec * animSpeed) / Math.min(2.4, durSec * 0.75)));

    lines.forEach((line, idx) => {
      const y = -totalH / 2 + lineHeight * (idx + 0.5);

      if (animMode === 'progressive-fill') {
        const lw = Math.max(20, ctx.measureText(line).width);
        const rx = align === 'left' ? 0 : align === 'right' ? -lw : -lw / 2;
        ctx.strokeStyle = item.strokeColor || item.fillColor || '#FFFFFF';
        ctx.lineWidth = Math.max(2, item.strokeWidthPx ?? 2.5);
        ctx.strokeText(line, 0, y);
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, y - fontSize, lw * revealFrac, fontSize * 2);
        ctx.clip();
        ctx.fillStyle = getFillStyle(y);
        ctx.fillText(line, 0, y);
        ctx.restore();
        return;
      }

      if (animMode === 'stroke-reveal' || animMode === 'animated-trace') {
        const dashLen = 600;
        const drawn = dashLen * revealFrac;
        ctx.save();
        ctx.setLineDash([drawn, dashLen]);
        ctx.strokeStyle = item.strokeColor || item.fillColor || '#FFFFFF';
        ctx.lineWidth = Math.max(2.5, item.strokeWidthPx ?? 3);
        ctx.strokeText(line, 0, y);
        ctx.setLineDash([]);
        if (revealFrac > 0.65) {
          ctx.globalAlpha *= (revealFrac - 0.65) / 0.35;
          ctx.fillStyle = getFillStyle(y);
          ctx.fillText(line, 0, y);
        }
        ctx.restore();
        return;
      }

      if (isPerCharAnim) {
        const chars = [...line];
        const charWidths = chars.map((c) => ctx.measureText(c).width + (item.letterSpacingPx ?? 0));
        const lineW = charWidths.reduce((a, b) => a + b, 0);
        let curX = align === 'left' ? 0 : align === 'right' ? -lineW : -lineW / 2;
        const stagger = item.charStaggerSec ?? 0.045;
        const pathAmt = item.pathCurveAmount ?? 0.35;

        ctx.save();
        ctx.textAlign = 'center';
        chars.forEach((ch, cIdx) => {
          const cw = charWidths[cIdx];
          let cx = curX + cw / 2;
          let cy = y;
          let charRot = 0;
          let charScale = 1;
          let charAlpha = 1;
          const u = chars.length > 1 ? cIdx / (chars.length - 1) - 0.5 : 0;

          if (item.pathMode === 'arc') {
            cy += -(1 - 4 * u * u) * fontSize * 1.6 * pathAmt;
            charRot += u * pathAmt * 0.9;
          } else if (item.pathMode === 'wave') {
            cy += Math.sin(u * Math.PI * 2 + sec * 3) * fontSize * 0.65 * pathAmt;
          } else if (item.pathMode === 'circle') {
            const rad = Math.max(fontSize * 1.4, lineW / (Math.PI * 1.6));
            const ang = (cIdx / Math.max(1, chars.length)) * Math.PI * 2 - Math.PI / 2;
            ctx.save();
            ctx.translate(Math.cos(ang) * rad, Math.sin(ang) * rad);
            ctx.rotate(ang + Math.PI / 2);
            if (item.strokeWidthPx && item.strokeWidthPx > 0) {
              ctx.strokeStyle = item.strokeColor || '#000000';
              ctx.lineWidth = item.strokeWidthPx;
              ctx.strokeText(ch, 0, 0);
            }
            ctx.fillStyle = getFillStyle(0);
            ctx.fillText(ch, 0, 0);
            ctx.restore();
            curX += cw;
            return;
          }

          const localCharSec = Math.max(0, sec - cIdx * stagger);
          const p = Math.min(1, localCharSec * 3.5 * animSpeed);
          const angSeed = seededUnit(cIdx * 17 + idx * 5) * Math.PI * 2;
          const distSeed = 110 + seededUnit(cIdx * 31) * 140;

          if (animMode === 'bounce-chars') {
            cy += -Math.abs(Math.sin(localCharSec * 4 * animSpeed)) * fontSize * 0.4 * animInt;
          } else if (animMode === 'scale-chars') {
            charScale = p < 1 ? 0.2 + 0.8 * p : 1 + Math.sin(sec * 4 + cIdx * 0.4) * 0.08;
          } else if (animMode === 'rotate-chars') {
            charRot += (1 - p) * 0.9 * animInt;
          } else if (animMode === 'random-chars') {
            cy += (seededUnit(Math.floor(sec * 6) + cIdx * 3) - 0.5) * fontSize * 0.22 * animInt;
            charRot += (seededUnit(Math.floor(sec * 6) + cIdx * 7) - 0.5) * 0.16 * animInt;
          } else if (animMode === 'dispersion') {
            const dProg = Math.min(1, (sec * animSpeed) / Math.max(0.6, durSec * 0.8));
            cx += Math.cos(angSeed) * distSeed * dProg * animInt;
            cy += Math.sin(angSeed) * distSeed * dProg * animInt;
            charRot += (seededUnit(cIdx + 9) - 0.5) * 2.4 * dProg;
            charAlpha = Math.max(0, 1 - dProg * 0.85);
          } else if (animMode === 'reconstruction') {
            const rInv = Math.max(0, 1 - p);
            cx += Math.cos(angSeed) * distSeed * rInv * animInt;
            cy += Math.sin(angSeed) * distSeed * rInv * animInt;
            charRot += (seededUnit(cIdx + 9) - 0.5) * 2.2 * rInv;
            charAlpha = Math.min(1, p * 1.4);
          } else if (animMode === 'fragmentation') {
            const wave = Math.sin(sec * 3 * animSpeed + cIdx * 0.8);
            cy += wave * fontSize * 0.28 * animInt;
            cx += Math.cos(sec * 2 + cIdx) * 12 * animInt;
            charRot += wave * 0.22 * animInt;
          } else if (animMode === 'char-sequence') {
            const wave = Math.sin(localCharSec * 5 * animSpeed);
            cy += -Math.max(0, wave) * fontSize * 0.35 * animInt;
            charScale = 1 + Math.max(0, wave) * 0.22 * animInt;
          }

          ctx.save();
          ctx.globalAlpha *= charAlpha;
          ctx.translate(cx, cy);
          ctx.rotate(charRot);
          ctx.scale(charScale, charScale);
          if (item.strokeWidthPx && item.strokeWidthPx > 0) {
            ctx.strokeStyle = item.strokeColor || '#000000';
            ctx.lineWidth = item.strokeWidthPx;
            ctx.lineJoin = 'round';
            ctx.strokeText(ch, 0, 0);
          }
          ctx.fillStyle = getFillStyle(0);
          ctx.fillText(ch, 0, 0);
          ctx.restore();
          curX += cw;
        });
        ctx.restore();
      } else {
        if (item.strokeWidthPx && item.strokeWidthPx > 0) {
          ctx.strokeStyle = item.strokeColor || '#000000';
          ctx.lineWidth = item.strokeWidthPx;
          ctx.lineJoin = 'round';
          ctx.strokeText(line, 0, y);
        }
        ctx.fillStyle = getFillStyle(y);
        ctx.fillText(line, 0, y);
      }
    });
    ctx.restore();
  }

  private drawShapeLayer(ctx: CanvasRenderingContext2D, item: ShapeTimelineItem, localTicks: Tick): void {
    const evalS = evaluateShapeProps(item, localTicks);
    const w = evalS?.widthPx ?? Math.max(4, item.widthPx);
    const h = evalS?.heightPx ?? Math.max(4, item.heightPx);
    const cornerRadius = evalS?.cornerRadiusPx ?? item.cornerRadiusPx;
    const strokeW = evalS?.strokeWidthPx ?? item.strokeWidthPx;
    const drawProgress = evalS?.drawProgress ?? item.drawProgress ?? 1;
    const morphAmount = evalS?.morphAmount ?? item.morphAmount ?? 0;

    if (item.gradientEnabled && item.gradientColor) {
      const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      grad.addColorStop(0, item.fillColor || '#3B82F6');
      grad.addColorStop(1, item.gradientColor);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = item.fillColor || '#3B82F6';
    }
    ctx.strokeStyle = item.strokeColor || '#FFFFFF';
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Shape morphing path interpolation when morphTargetKind is set and morphAmount > 0.01
    if (item.morphTargetKind && item.morphTargetKind !== item.shapeKind && morphAmount > 0.01) {
      const ptsA = sampleShapeVertices(item.shapeKind, w, h, item.polygonSides ?? 6, cornerRadius);
      const ptsB = sampleShapeVertices(item.morphTargetKind, w, h, item.polygonSides ?? 6, cornerRadius);
      ctx.beginPath();
      ptsA.forEach(([ax, ay], i) => {
        const [bx, by] = ptsB[i];
        const px = ax + (bx - ax) * morphAmount;
        const py = ay + (by - ay) * morphAmount;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
      return;
    }

    if (item.shapeKind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
      return;
    }

    if (item.shapeKind === 'line') {
      if (drawProgress < 0.999) {
        const curW = w * drawProgress;
        drawRoundedRectPath(ctx, -w / 2, -h / 2, curW, h, Math.min(cornerRadius, h / 2));
      } else {
        drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, Math.min(cornerRadius, h / 2));
      }
      ctx.fill();
      if (strokeW > 0) ctx.stroke();
      return;
    }

    if (item.shapeKind === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(0, -h / 2);
      ctx.lineTo(w / 2, h / 2);
      ctx.lineTo(-w / 2, h / 2);
      ctx.closePath();
      this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
      return;
    }

    if (item.shapeKind === 'polygon' || item.shapeKind === 'star') {
      const sides = Math.max(3, Math.min(16, Math.round(item.polygonSides ?? (item.shapeKind === 'star' ? 5 : 6))));
      const count = item.shapeKind === 'star' ? sides * 2 : sides;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI / 2 + (i / count) * Math.PI * 2;
        const radScale = item.shapeKind === 'star' && i % 2 === 1 ? 0.45 : 1;
        const px = Math.cos(ang) * (w / 2) * radScale;
        const py = Math.sin(ang) * (h / 2) * radScale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
      return;
    }

    if (item.shapeKind === 'arrow') {
      const head = Math.max(16, Math.min(w * 0.65, item.arrowHeadSize ?? 42));
      const shaftH = Math.max(6, h * 0.34);
      ctx.beginPath();
      ctx.moveTo(-w / 2, -shaftH / 2);
      ctx.lineTo(w / 2 - head, -shaftH / 2);
      ctx.lineTo(w / 2 - head, -h / 2);
      ctx.lineTo(w / 2, 0);
      ctx.lineTo(w / 2 - head, h / 2);
      ctx.lineTo(w / 2 - head, shaftH / 2);
      ctx.lineTo(-w / 2, shaftH / 2);
      ctx.closePath();
      this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
      return;
    }

    if (item.shapeKind === 'custom-path' && item.customPoints && item.customPoints.length >= 3) {
      ctx.beginPath();
      item.customPoints.forEach(([nx, ny], idx) => {
        if (idx === 0) ctx.moveTo(nx * w, ny * h);
        else ctx.lineTo(nx * w, ny * h);
      });
      ctx.closePath();
      this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
      return;
    }

    drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, cornerRadius);
    this.finishShapeStrokeAndFill(ctx, w, h, strokeW, drawProgress);
  }

  private finishShapeStrokeAndFill(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    strokeW: number,
    drawProgress: number
  ): void {
    if (drawProgress >= 0.995) {
      ctx.fill();
      if (strokeW > 0) ctx.stroke();
      return;
    }
    const perim = (w + h) * 2.4;
    const dash = Math.max(1, perim * drawProgress);
    ctx.save();
    if (drawProgress > 0.72) {
      ctx.globalAlpha *= (drawProgress - 0.72) / 0.28;
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.setLineDash([dash, perim]);
    ctx.lineWidth = Math.max(2.5, strokeW);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private traceMaskShape(
    ctx: CanvasRenderingContext2D,
    item: TimelineItem,
    mask: ClipMask,
    fitW: number,
    fitH: number,
    localTicks: Tick
  ): { featherPx: number; invert: boolean } {
    const mp = evaluateMaskProps(item, mask, localTicks);
    const mw = Math.max(4, fitW * mp.width + mp.expansionPx * 2);
    const mh = Math.max(4, fitH * mp.height + mp.expansionPx * 2);
    const cx = mp.x * fitW;
    const cy = mp.y * fitH;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((mp.rotationDeg * Math.PI) / 180);
    ctx.beginPath();
    if (mask.kind === 'circle' || mask.kind === 'ellipse') {
      ctx.ellipse(0, 0, mw / 2, mh / 2, 0, 0, Math.PI * 2);
    } else if (mask.kind === 'polygon') {
      const sides = Math.max(3, Math.min(12, Math.round(mask.sides ?? 6)));
      for (let i = 0; i < sides; i++) {
        const a = -Math.PI / 2 + (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * (mw / 2);
        const py = Math.sin(a) * (mh / 2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if ((mask.kind === 'lasso' || mask.kind === 'custom') && mask.points && mask.points.length >= 3) {
      mask.points.forEach(([nx, ny], idx) => {
        const px = nx * fitW;
        const py = ny * fitH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    } else {
      drawRoundedRectPath(ctx, -mw / 2, -mh / 2, mw, mh, mp.cornerRadiusPx);
    }
    ctx.restore();
    return { featherPx: mp.featherPx, invert: mask.invert };
  }

  private drawCaptionLayer(
    ctx: CanvasRenderingContext2D,
    item: CaptionTimelineItem,
    playheadTicks: Tick,
    canvasH: number
  ): void {
    const seg = item.segments.find((s) => playheadTicks >= s.startTicks && playheadTicks <= s.endTicks);
    if (!seg) return;

    const variant = item.styleVariant ?? 'default';
    const fontSize = Math.max(16, item.fontSizePx);
    ctx.font = `700 ${fontSize}px "${item.fontFamily}", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const words =
      seg.words.length > 0
        ? seg.words
        : [{ id: 'w0', text: seg.text, startTicks: seg.startTicks, endTicks: seg.endTicks }];

    if (item.animationPreset === 'typewriter' || variant === 'chars') {
      const segDur = Math.max(1, seg.endTicks - seg.startTicks);
      const frac = Math.max(0.05, Math.min(1, (playheadTicks - seg.startTicks) / segDur));
      const fullText = seg.text;
      const shown = fullText.slice(0, Math.max(1, Math.ceil(fullText.length * frac)));
      const baseY = variant === 'centered' ? 0 : (item.positionYPercent / 100 - 0.5) * canvasH;
      const w = ctx.measureText(shown).width;
      ctx.save();
      if (item.backgroundColor && variant !== 'minimal') {
        ctx.fillStyle = item.backgroundColor;
        drawRoundedRectPath(ctx, -w / 2 - fontSize * 0.4, baseY - fontSize * 0.75, w + fontSize * 0.8, fontSize * 1.5, 10);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      if (item.strokeWidthPx > 0 || variant === 'outline') {
        ctx.strokeStyle = item.strokeColor || '#000000';
        ctx.lineWidth = Math.max(2, item.strokeWidthPx);
        ctx.strokeText(shown, 0, baseY);
      }
      ctx.fillStyle = item.fillColor;
      ctx.fillText(shown, 0, baseY);
      ctx.restore();
      return;
    }

    const spaceW = ctx.measureText(' ').width;
    const widths = words.map((w) => ctx.measureText(w.text).width);
    const totalW = widths.reduce((acc, w) => acc + w, 0) + spaceW * Math.max(0, words.length - 1);
    const baseY = variant === 'centered' ? 0 : (item.positionYPercent / 100 - 0.5) * canvasH;

    if (variant === 'shadow') {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
    } else if (item.backgroundColor && variant !== 'minimal' && variant !== 'outline') {
      const padX = fontSize * 0.45;
      const padY = fontSize * 0.25;
      ctx.fillStyle = item.backgroundColor;
      drawRoundedRectPath(ctx, -totalW / 2 - padX, baseY - fontSize * 0.65 - padY, totalW + padX * 2, fontSize * 1.3 + padY * 2, 10);
      ctx.fill();
    }

    let cursorX = -totalW / 2;
    words.forEach((word, idx) => {
      const isCurrent = playheadTicks >= word.startTicks && playheadTicks <= word.endTicks;
      const color =
        word.highlightColor ??
        ((item.animationPreset === 'karaoke' || item.animationPreset === 'word-scale' || item.animationPreset === 'block') && isCurrent
          ? item.highlightColor
          : word.color ?? item.fillColor);

      const wordProgress = isCurrent
        ? Math.min(1, (playheadTicks - word.startTicks) / Math.max(1, word.endTicks - word.startTicks))
        : 0;
      const scaleW = item.animationPreset === 'word-scale' && isCurrent ? 1.18 : 1;
      const bounceY = item.animationPreset === 'bounce' && isCurrent ? -Math.sin(wordProgress * Math.PI) * fontSize * 0.24 : 0;
      const slideY = item.animationPreset === 'slide' ? (1 - Math.min(1, (playheadTicks - seg.startTicks) / (TICKS_PER_SECOND * 0.2))) * 18 : 0;

      ctx.save();
      ctx.translate(cursorX + widths[idx] / 2, baseY + bounceY + slideY);
      ctx.scale(scaleW, scaleW);
      ctx.textAlign = 'center';

      if (item.animationPreset === 'block' && isCurrent) {
        ctx.fillStyle = item.highlightColor;
        drawRoundedRectPath(ctx, -widths[idx] / 2 - 8, -fontSize * 0.62, widths[idx] + 16, fontSize * 1.24, 8);
        ctx.fill();
      }
      if (item.strokeWidthPx > 0 || variant === 'outline') {
        ctx.strokeStyle = item.strokeColor || '#000000';
        ctx.lineWidth = variant === 'outline' ? Math.max(4, item.strokeWidthPx) : item.strokeWidthPx;
        ctx.lineJoin = 'round';
        ctx.strokeText(word.text, 0, 0);
      }
      ctx.fillStyle = item.animationPreset === 'block' && isCurrent ? '#0F172A' : color;
      ctx.fillText(word.text, 0, 0);
      ctx.restore();
      cursorX += widths[idx] + spaceW;
    });

    if (variant === 'shadow') ctx.restore();
  }

  private resolveItemEffects(item: TimelineItem): EffectInstance[] {
    const effects = [...item.effects];
    if (item.nodeGraph?.enabled && item.nodeGraph.nodes.length > 0) {
      const nodeMap = new Map(item.nodeGraph.nodes.map((n) => [n.id, n]));
      const outMap = new Map<string, string[]>();
      const inDeg = new Map<string, number>();
      for (const n of item.nodeGraph.nodes) inDeg.set(n.id, 0);
      for (const e of item.nodeGraph.edges) {
        const list = outMap.get(e.fromNodeId) ?? [];
        list.push(e.toNodeId);
        outMap.set(e.fromNodeId, list);
        inDeg.set(e.toNodeId, (inDeg.get(e.toNodeId) ?? 0) + 1);
      }
      const q = item.nodeGraph.nodes.filter((n) => (inDeg.get(n.id) ?? 0) === 0).map((n) => n.id);
      const ordered: string[] = [];
      while (q.length > 0) {
        const id = q.shift()!;
        ordered.push(id);
        for (const nxt of outMap.get(id) ?? []) {
          inDeg.set(nxt, (inDeg.get(nxt) ?? 1) - 1);
          if ((inDeg.get(nxt) ?? 0) === 0) q.push(nxt);
        }
      }
      for (const nid of ordered) {
        const n = nodeMap.get(nid);
        if (!n || !n.enabled) continue;
        if (n.kind === 'color-grade') {
          effects.push({ id: `${n.id}-b`, effectId: 'brightness', enabled: true, parameters: { amount: Number(n.parameters.brightness ?? 1) } });
          effects.push({ id: `${n.id}-c`, effectId: 'contrast', enabled: true, parameters: { amount: Number(n.parameters.contrast ?? 1) } });
          effects.push({ id: `${n.id}-s`, effectId: 'saturation', enabled: true, parameters: { amount: Number(n.parameters.saturate ?? 1) } });
        } else if (n.kind === 'blur') {
          effects.push({ id: `${n.id}-bl`, effectId: 'blur', enabled: true, parameters: { radius: Number(n.parameters.radius ?? 8) } });
        } else if (n.kind === 'distortion') {
          effects.push({ id: `${n.id}-wd`, effectId: 'wave-distortion', enabled: true, parameters: { amplitude: Number(n.parameters.amplitude ?? 12), frequency: 4, speed: 4 } });
        } else if (n.kind === 'vhs') {
          effects.push({ id: `${n.id}-vh`, effectId: 'vhs-tape', enabled: true, parameters: { intensity: Number(n.parameters.intensity ?? 0.7), colorBleed: 0.65, showHud: Boolean(n.parameters.showHud ?? true) } });
        }
      }
    }
    return effects;
  }

  private applyEffectStackWithMasks(
    targetCanvas: HTMLCanvasElement,
    effects: ReadonlyArray<EffectInstance>,
    item: TimelineItem | null,
    localTicks: Tick,
    playheadTicks: Tick
  ): void {
    const activeMasks = item ? (item.masks ?? []).filter((m) => m.enabled) : [];
    const postEffects = effects.filter((fx) => fx.enabled && POST_PIXEL_EFFECT_IDS.has(fx.effectId));

    for (const fx of postEffects) {
      const scopedMasks = activeMasks.filter((m) => m.targetEffectId === fx.id);
      if (scopedMasks.length > 0 && item) {
        const fxCanvas = createTempCanvas(targetCanvas.width, targetCanvas.height);
        fxCanvas.getContext('2d')?.drawImage(targetCanvas, 0, 0);
        applySingleAdvancedEffectToCanvas(fxCanvas, fx, playheadTicks);

        const mCanvas = createTempCanvas(targetCanvas.width, targetCanvas.height);
        const mctx = mCanvas.getContext('2d');
        if (mctx) {
          for (const mask of scopedMasks) {
            mctx.save();
            mctx.translate(targetCanvas.width / 2, targetCanvas.height / 2);
            const { featherPx, invert } = this.traceMaskShape(mctx, item, mask, targetCanvas.width, targetCanvas.height, localTicks);
            mctx.filter = featherPx > 0.5 ? `blur(${featherPx.toFixed(1)}px)` : 'none';
            mctx.fillStyle = '#FFFFFF';
            if (invert) {
              mctx.rect(-targetCanvas.width, -targetCanvas.height, targetCanvas.width * 2, targetCanvas.height * 2);
              mctx.fill('evenodd');
            } else {
              mctx.fill();
            }
            mctx.restore();
          }
          const fctx = fxCanvas.getContext('2d');
          if (fctx) {
            fctx.globalCompositeOperation = 'destination-in';
            fctx.drawImage(mCanvas, 0, 0);
          }
        }
        targetCanvas.getContext('2d')?.drawImage(fxCanvas, 0, 0);
      } else {
        applySingleAdvancedEffectToCanvas(targetCanvas, fx, playheadTicks);
      }
    }
  }

  captureCurrentFrameDataUrl(maxWidth = 480): string | null {
    if (!this.canvas || this.canvas.width === 0 || this.canvas.height === 0) return null;
    const scale = Math.min(1, maxWidth / this.canvas.width);
    const thumb = createTempCanvas(this.canvas.width * scale, this.canvas.height * scale);
    const tctx = thumb.getContext('2d');
    if (!tctx) return null;
    tctx.drawImage(this.canvas, 0, 0, thumb.width, thumb.height);
    return thumb.toDataURL('image/jpeg', 0.85);
  }

  clearCompositionCache(): void {
    this.compCache.clear();
  }

  renderFrame(params: {
    project: BreatheCutProject;
    playheadTicks: Tick;
    activeItems: ReadonlyArray<TimelineItem>;
    mediaMap: ReadonlyMap<string, MediaReference>;
    mediaElements: ReadonlyMap<string, HTMLVideoElement | HTMLImageElement>;
    isPlaying: boolean;
    audioAnalyses?: ReadonlyMap<string, AudioAnalysisData>;
    globalEffectsBypass?: boolean;
    activeTimeline?: TimelineState;
    qualityScale?: number; // 1 = full export quality, 0.75 / 0.5 adaptive preview
    depth?: number;
  }): PreviewRenderStatus {
    const {
      project,
      playheadTicks,
      activeItems,
      mediaMap,
      mediaElements,
      audioAnalyses,
      globalEffectsBypass = false,
      activeTimeline = project.timeline,
      qualityScale = 1,
      depth = 0,
    } = params;
    const qScale = Math.max(0.4, Math.min(1, qualityScale));
    const width = Math.max(16, Math.round(project.settings.resolution.width * qScale));
    const height = Math.max(16, Math.round(project.settings.resolution.height * qScale));

    if (!this.canvas || !this.ctx2d) {
      return {
        backend: 'none',
        webCodecsAvailable: this.webCodecsAvailable,
        activeFrameTicks: playheadTicks,
        activeClipCount: 0,
        missingClipCount: 0,
        message: 'Visor no inicializado.',
      };
    }

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    const ctx = this.ctx2d;
    const resolvedBg = resolveProjectBackground(project.settings);
    renderProjectBackgroundToCanvas(ctx, width, height, resolvedBg);

    const visualItems = activeItems.filter((i) => i.type !== 'audio');
    let missingCount = 0;

    const camItem = visualItems.find((i): i is CameraTimelineItem => i.type === 'camera');
    let camZoom = 1;
    let camPanX = 0;
    let camPanY = 0;
    let camRotDeg = 0;
    let camDofBlur = 0;
    if (camItem) {
      const camLocal = Math.max(0, playheadTicks - camItem.startTicks);
      const sec = ticksToSeconds(playheadTicks);
      camZoom = Math.max(0.2, sharedAnimationEngine.evaluateProperty(camItem, 'camera.zoom', camLocal, camItem.zoom));
      camPanX = sharedAnimationEngine.evaluateProperty(camItem, 'camera.panX', camLocal, camItem.panX) * qScale;
      camPanY = sharedAnimationEngine.evaluateProperty(camItem, 'camera.panY', camLocal, camItem.panY) * qScale;
      camRotDeg = sharedAnimationEngine.evaluateProperty(camItem, 'camera.rotationDeg', camLocal, camItem.rotationDeg);
      camDofBlur = Math.max(0, sharedAnimationEngine.evaluateProperty(camItem, 'camera.dofBlurPx', camLocal, camItem.dofBlurPx)) * qScale;
      if (camItem.shakePreset !== 'none' && camItem.shakeIntensity > 0) {
        const freq = Math.max(1, camItem.shakeFrequency);
        const amp = camItem.shakeIntensity * (camItem.shakePreset === 'earthquake' ? 28 : camItem.shakePreset === 'impact' ? 22 : 10) * qScale;
        camPanX += Math.sin(sec * freq * 3.1) * amp;
        camPanY += Math.cos(sec * freq * 2.7) * amp;
        camRotDeg += Math.sin(sec * freq * 2.1) * camItem.shakeIntensity * 1.4;
      }
    }

    for (const item of visualItems) {
      if (item.type === 'camera') continue;
      const localTicks = Math.max(0, playheadTicks - item.startTicks);

      if (item.type === 'adjustment') {
        const adj = item as AdjustmentTimelineItem;
        const adjEffects = this.resolveItemEffects(adj);
        const adjCanvas = createTempCanvas(width, height);
        const actx = adjCanvas.getContext('2d');
        if (actx) {
          const { css, tintOverlays } = buildCssFilterForEffects(adjEffects, adj, localTicks);
          actx.filter = css;
          actx.drawImage(this.canvas, 0, 0);
          actx.filter = 'none';
          if (tintOverlays.length > 0) {
            for (const tint of tintOverlays) {
              actx.fillStyle = hexToRgba(tint.color, tint.alpha);
              actx.fillRect(0, 0, width, height);
            }
          }
          const vig = adjEffects.find((f) => f.enabled && f.effectId === 'vignette');
          if (vig) {
            actx.save();
            actx.translate(width / 2, height / 2);
            drawVignetteEffect(actx, width, height, vig);
            actx.restore();
          }
          this.applyEffectStackWithMasks(adjCanvas, adjEffects, adj, localTicks, playheadTicks);

          const clipMasks = (adj.masks ?? []).filter((m) => m.enabled && (!m.targetEffectId || m.targetEffectId === 'clip'));
          if (clipMasks.length > 0) {
            const mCanvas = createTempCanvas(width, height);
            const mctx = mCanvas.getContext('2d');
            if (mctx) {
              for (const mask of clipMasks) {
                mctx.save();
                mctx.translate(width / 2, height / 2);
                const { featherPx, invert } = this.traceMaskShape(mctx, adj, mask, width, height, localTicks);
                mctx.filter = featherPx > 0.5 ? `blur(${featherPx.toFixed(1)}px)` : 'none';
                mctx.fillStyle = '#FFFFFF';
                if (invert) {
                  mctx.rect(-width, -height, width * 2, height * 2);
                  mctx.fill('evenodd');
                } else mctx.fill();
                mctx.restore();
              }
              actx.globalCompositeOperation = 'destination-in';
              actx.drawImage(mCanvas, 0, 0);
            }
          }

          ctx.save();
          ctx.globalCompositeOperation = adj.blendMode ?? 'source-over';
          ctx.globalAlpha = Math.max(0, Math.min(1, sharedAnimationEngine.evaluateProperty(adj, 'opacity', localTicks, adj.opacity)));
          ctx.drawImage(adjCanvas, 0, 0);
          ctx.restore();
        }
        continue;
      }

      const evalT = evaluateClipTransform(item, localTicks, width, height);
      const reactive = audioAnalyses
        ? evaluateAudioReactiveDelta(item, playheadTicks, activeTimeline, audioAnalyses)
        : null;
      const transition = computeTransitionState(item, playheadTicks);
      const itemEffects = this.resolveItemEffects(item);

      const objShakeFx = itemEffects.find((fx) => fx.enabled && fx.effectId === 'camera-shake');
      let shakeDx = 0;
      let shakeDy = 0;
      let shakeRot = 0;
      if (objShakeFx) {
        const sSec = ticksToSeconds(playheadTicks);
        const sInt = Number(objShakeFx.parameters.intensity ?? 0.5);
        const sFreq = Number(objShakeFx.parameters.speed ?? 12);
        shakeDx = Math.sin(sSec * sFreq * 2.1) * 18 * sInt * qScale;
        shakeDy = Math.cos(sSec * sFreq * 1.7) * 14 * sInt * qScale;
        shakeRot = Math.sin(sSec * sFreq * 1.3) * 2.8 * sInt;
      }

      const flipH = Boolean(item.transform.flipH) || itemEffects.some((fx) => fx.enabled && fx.effectId === 'flip-h');
      const flipV = Boolean(item.transform.flipV) || itemEffects.some((fx) => fx.enabled && fx.effectId === 'flip-v');

      const circleMask = itemEffects.find((fx) => fx.enabled && fx.effectId === 'circle-mask');
      const roundedMask = itemEffects.find((fx) => fx.enabled && fx.effectId === 'rounded-mask');
      const vignette = itemEffects.find((fx) => fx.enabled && fx.effectId === 'vignette');
      const outlineFx = itemEffects.find((fx) => fx.enabled && fx.effectId === 'outline');
      const shadowFx = itemEffects.find((fx) => fx.enabled && fx.effectId === 'drop-shadow');
      const glowFx = itemEffects.find((fx) => fx.enabled && fx.effectId === 'glow');
      const chromaKey = itemEffects.find((fx) => fx.enabled && fx.effectId === 'chroma-key');

      ctx.save();
      if (camItem && item.type !== 'background') {
        ctx.translate(width / 2 - camPanX, height / 2 - camPanY);
        ctx.rotate((camRotDeg * Math.PI) / 180);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-width / 2, -height / 2);
      }

      ctx.globalCompositeOperation = item.blendMode ?? 'source-over';
      ctx.globalAlpha = Math.max(0, Math.min(1, evalT.opacity * (reactive?.opacityMul ?? 1) * transition.opacityMul));

      ctx.translate(
        width / 2 + evalT.x * qScale + (reactive?.dx ?? 0) * qScale + shakeDx + transition.offsetXFactor * width * 0.45,
        height / 2 + evalT.y * qScale + (reactive?.dy ?? 0) * qScale + shakeDy + transition.offsetYFactor * height * 0.45
      );
      ctx.rotate(((evalT.rotationDeg + (reactive?.rotDeg ?? 0) + shakeRot + transition.rotDeg) * Math.PI) / 180);
      if (reactive && Math.abs(reactive.skewX) > 0.002) {
        ctx.transform(1, 0, reactive.skewX, 1, 0, 0);
      }
      ctx.scale(
        evalT.scaleX * (reactive?.scaleMul ?? 1) * transition.scaleMul * (flipH ? -1 : 1) * (item.type === 'text' || item.type === 'shape' || item.type === 'chart' || item.type === 'visualizer' || item.type === 'particle' || item.type === 'caption' ? qScale : 1),
        evalT.scaleY * (reactive?.scaleMul ?? 1) * transition.scaleMul * (flipV ? -1 : 1) * (item.type === 'text' || item.type === 'shape' || item.type === 'chart' || item.type === 'visualizer' || item.type === 'particle' || item.type === 'caption' ? qScale : 1)
      );

      let srcEl: CanvasImageSource | null = null;
      let srcW = width;
      let srcH = height;
      let fitW = width;
      let fitH = height;
      let isMissing = false;
      let missingLabel = item.name;

      if (item.type === 'composition' && !(item as CompositionTimelineItem).creditsConfig && depth < 4) {
        const compItem = item as CompositionTimelineItem;
        const nested = project.compositions?.find((c) => c.id === compItem.nestedTimelineId);
        if (nested) {
          const nw = Math.max(16, Math.round(nested.width * qScale));
          const nh = Math.max(16, Math.round(nested.height * qScale));
          const cacheKey = `${nested.id}:${localTicks}:${nw}x${nh}`;
          let compCanvas = !params.isPlaying ? this.compCache.get(cacheKey) : undefined;
          if (!compCanvas) {
            compCanvas = createTempCanvas(nw, nh);
            const subEngine = new PreviewEngine();
            subEngine.attachCanvas(compCanvas);
            subEngine.renderFrame({
              project: {
                ...project,
                settings: { ...project.settings, resolution: { width: nested.width, height: nested.height }, globalEffectsEnabled: false },
                timeline: nested.timeline,
              },
              playheadTicks: localTicks,
              activeItems: getActiveItemsAtTick(nested.timeline, localTicks),
              mediaMap,
              mediaElements,
              isPlaying: params.isPlaying,
              audioAnalyses,
              globalEffectsBypass: true,
              activeTimeline: nested.timeline,
              qualityScale: qScale,
              depth: depth + 1,
            });
            subEngine.dispose();
            if (!params.isPlaying) {
              if (this.compCache.size >= 24) {
                const oldest = this.compCache.keys().next().value;
                if (oldest) this.compCache.delete(oldest);
              }
              this.compCache.set(cacheKey, compCanvas);
            }
          }
          srcEl = compCanvas;
          srcW = nw;
          srcH = nh;
          const fit = computeFit(srcW, srcH, width, height, item.transform.fitMode);
          fitW = fit.width;
          fitH = fit.height;
        }
      } else if (item.sourceMediaId) {
        const media = mediaMap.get(item.sourceMediaId);
        if (!media || media.availability === 'missing' || media.availability === 'unsupported') {
          isMissing = true;
          missingLabel = media?.displayName ?? item.name;
          missingCount += 1;
        } else {
          const el = mediaElements.get(media.id);
          if (el instanceof HTMLVideoElement && el.readyState >= 2) {
            srcEl = el;
            srcW = el.videoWidth;
            srcH = el.videoHeight;
            const fit = computeFit(srcW, srcH, width, height, item.transform.fitMode);
            fitW = fit.width;
            fitH = fit.height;
          } else if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
            srcEl = el;
            srcW = el.naturalWidth;
            srcH = el.naturalHeight;
            const fit = computeFit(srcW, srcH, width, height, item.transform.fitMode);
            fitW = fit.width;
            fitH = fit.height;
          }
        }
      } else if (item.type === 'shape' || item.type === 'chart' || item.type === 'visualizer') {
        const mul = reactive?.shapeSizeMul ?? 1;
        fitW = item.widthPx * mul;
        fitH = item.heightPx * mul;
      }

      // Transition clipping masks
      if (transition.clipMode === 'iris') {
        const ox = (transition.originX - 0.5) * fitW;
        const oy = (transition.originY - 0.5) * fitH;
        const r = Math.hypot(fitW, fitH) * 0.6 * transition.clipProgress;
        ctx.beginPath();
        ctx.arc(ox, oy, Math.max(0.5, r), 0, Math.PI * 2);
        ctx.clip();
      } else if (transition.clipMode === 'ink') {
        const lobes = Math.max(4, transition.elementCount);
        const baseR = Math.hypot(fitW, fitH) * 0.65 * transition.clipProgress;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const r = baseR * (0.85 + 0.2 * Math.sin(a * lobes + transition.clipProgress * 4));
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.clip();
      } else if (transition.clipMode === 'wipe-linear') {
        const p = transition.clipProgress;
        ctx.beginPath();
        if (transition.clipDirection === 'right') ctx.rect(fitW / 2 - fitW * p, -fitH / 2, fitW * p, fitH);
        else if (transition.clipDirection === 'up') ctx.rect(-fitW / 2, fitH / 2 - fitH * p, fitW, fitH * p);
        else if (transition.clipDirection === 'down') ctx.rect(-fitW / 2, -fitH / 2, fitW, fitH * p);
        else ctx.rect(-fitW / 2, -fitH / 2, fitW * p, fitH);
        ctx.clip();
      } else if (transition.clipMode === 'diamond') {
        const s = Math.max(0.01, transition.clipProgress);
        ctx.beginPath();
        ctx.moveTo(0, -fitH * 0.8 * s);
        ctx.lineTo(fitW * 0.8 * s, 0);
        ctx.lineTo(0, fitH * 0.8 * s);
        ctx.lineTo(-fitW * 0.8 * s, 0);
        ctx.closePath();
        ctx.clip();
      } else if (transition.clipMode === 'cinema-bars') {
        const barH = fitH * 0.5 * (1 - transition.clipProgress);
        ctx.beginPath();
        ctx.rect(-fitW / 2, -fitH / 2 + barH, fitW, Math.max(0, fitH - barH * 2));
        ctx.clip();
      } else if (transition.clipMode === 'clock') {
        const ang = -Math.PI / 2 + transition.clipProgress * Math.PI * 2;
        const r = Math.hypot(fitW, fitH);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, -Math.PI / 2, ang);
        ctx.closePath();
        ctx.clip();
      } else if (transition.clipMode === 'blinds') {
        const bars = Math.max(3, Math.round(transition.elementCount));
        const bh = fitH / bars;
        ctx.beginPath();
        for (let b = 0; b < bars; b++) ctx.rect(-fitW / 2, -fitH / 2 + b * bh, fitW, bh * transition.clipProgress);
        ctx.clip();
      } else if (transition.clipMode === 'curtain') {
        const hw = fitW * 0.5 * transition.clipProgress;
        ctx.beginPath();
        ctx.rect(-hw, -fitH / 2, hw * 2, fitH);
        ctx.clip();
      } else if (transition.clipMode === 'type-sweep') {
        const p = transition.clipProgress;
        ctx.beginPath();
        ctx.rect(-fitW / 2, -fitH / 2, fitW * p, fitH);
        ctx.clip();
      }

      if (circleMask) {
        const r = Math.min(fitW, fitH) * 0.5 * Math.max(0.15, Math.min(1, Number(circleMask.parameters.size ?? 0.8)));
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
      } else if (roundedMask) {
        drawRoundedRectPath(ctx, -fitW / 2, -fitH / 2, fitW, fitH, Math.max(0, Number(roundedMask.parameters.radius ?? 48)));
        ctx.clip();
      }

      if (
        item.transform.crop &&
        (item.transform.crop.mode === 'lasso' || item.transform.crop.mode === 'polygon') &&
        item.transform.crop.lassoPoints &&
        item.transform.crop.lassoPoints.length >= 3
      ) {
        ctx.beginPath();
        if (item.transform.crop.invert) ctx.rect(-fitW / 2, -fitH / 2, fitW, fitH);
        item.transform.crop.lassoPoints.forEach(([nx, ny], idx) => {
          const px = (nx - 0.5) * fitW;
          const py = (ny - 0.5) * fitH;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.clip(item.transform.crop.invert ? 'evenodd' : 'nonzero');
      }

      const clipMasks = (item.masks ?? []).filter((m) => m.enabled && (!m.targetEffectId || m.targetEffectId === 'clip'));
      const needsFeatheredMask = clipMasks.some((m) => m.featherPx > 0.5);
      if (clipMasks.length > 0 && !needsFeatheredMask) {
        for (const mask of clipMasks) {
          this.traceMaskShape(ctx, item, mask, fitW, fitH, localTicks);
          if (mask.invert) {
            ctx.rect(-fitW, -fitH, fitW * 2, fitH * 2);
            ctx.clip('evenodd');
          } else ctx.clip('nonzero');
        }
      }

      if (shadowFx) {
        const so = Math.max(0, Math.min(1, Number(shadowFx.parameters.opacity ?? 0.65) * (reactive?.shadowMul ?? 1)));
        const dist = Number(shadowFx.parameters.distance ?? 16);
        const angRad = (Number(shadowFx.parameters.angle ?? 135) * Math.PI) / 180;
        ctx.shadowColor = hexToRgba(String(shadowFx.parameters.color ?? '#000000'), so);
        ctx.shadowBlur = Math.max(0, Number(shadowFx.parameters.blur ?? 20));
        ctx.shadowOffsetX = Math.cos(angRad) * dist;
        ctx.shadowOffsetY = Math.sin(angRad) * dist;
      }

      const { css, tintOverlays } = buildCssFilterForEffects(
        itemEffects,
        item,
        localTicks,
        (evalT.motionBlurPx + transition.blurPx + (reactive?.blurPx ?? 0)) * qScale + (camItem ? camDofBlur : 0),
        reactive?.brightnessMul ?? 1,
        reactive?.hueShiftDeg ?? 0
      );
      ctx.filter = css;

      const hasPostEffects = itemEffects.some((fx) => fx.enabled && POST_PIXEL_EFFECT_IDS.has(fx.effectId));

      if (item.type === 'composition' && (item as CompositionTimelineItem).creditsConfig) {
        const compCred = item as CompositionTimelineItem;
        this.drawCreditsSequence(
          ctx,
          compCred.creditsConfig!,
          localTicks,
          compCred.durationTicks,
          project.settings.resolution.width,
          project.settings.resolution.height,
          mediaElements
        );
      } else if (item.type === 'background') {
        this.drawBackgroundItem(ctx, item, width, height);
      } else if (item.type === 'visualizer') {
        this.drawVisualizerLayer(ctx, item, playheadTicks, activeTimeline, audioAnalyses);
      } else if (item.type === 'particle') {
        this.drawParticleLayer(ctx, item, localTicks, mediaElements, reactive?.scaleMul ?? 1);
      } else if (item.type === 'text') {
        if (glowFx) {
          const gc = String(glowFx.parameters.color ?? '#38BDF8');
          const gi = Number(glowFx.parameters.intensity ?? 1);
          const gr = Number(glowFx.parameters.radius ?? 22);
          const go = Number(glowFx.parameters.opacity ?? 0.85);
          const layers = Math.max(1, Math.min(3, Math.round(Number(glowFx.parameters.layers ?? 2))));
          for (let l = layers; l >= 1; l--) {
            ctx.save();
            ctx.shadowColor = hexToRgba(gc, go * Math.min(1, gi));
            ctx.shadowBlur = gr * l * 0.7;
            this.drawTextLayer(ctx, item, localTicks, activeTimeline, playheadTicks, audioAnalyses);
            ctx.restore();
          }
        }
        this.drawTextLayer(ctx, item, localTicks, activeTimeline, playheadTicks, audioAnalyses);
      } else if (item.type === 'shape') {
        if (glowFx) {
          ctx.shadowColor = hexToRgba(String(glowFx.parameters.color ?? '#38BDF8'), Number(glowFx.parameters.opacity ?? 0.85));
          ctx.shadowBlur = Number(glowFx.parameters.radius ?? 22);
        }
        const effectiveShape =
          reactive && Math.abs(reactive.outlinePxDelta) > 0.1
            ? { ...item, strokeWidthPx: Math.max(0, item.strokeWidthPx + reactive.outlinePxDelta) }
            : item;
        this.drawShapeLayer(ctx, effectiveShape, localTicks);
      } else if (item.type === 'chart') {
        drawChartLayer(ctx, item, localTicks);
      } else if (item.type === 'caption') {
        this.drawCaptionLayer(ctx, item, playheadTicks, project.settings.resolution.height);
      } else if (isMissing) {
        ctx.filter = 'none';
        this.drawMissingCard(ctx, missingLabel, width, height);
      } else if (srcEl) {
        const crop = item.transform.crop;
        const isPolyCrop = crop?.mode === 'lasso' || crop?.mode === 'polygon';
        const sx = crop && !isPolyCrop ? crop.left * srcW : 0;
        const sy = crop && !isPolyCrop ? crop.top * srcH : 0;
        const sw = crop && !isPolyCrop ? Math.max(1, srcW * (1 - crop.left - crop.right)) : srcW;
        const sh = crop && !isPolyCrop ? Math.max(1, srcH * (1 - crop.top - crop.bottom)) : srcH;
        const dw = crop && !isPolyCrop ? fitW * (1 - crop.left - crop.right) : fitW;
        const dh = crop && !isPolyCrop ? fitH * (1 - crop.top - crop.bottom) : fitH;

        const needsPixelWork =
          Boolean(chromaKey) ||
          hasPostEffects ||
          transition.rgbSplitPx > 0.5 ||
          (outlineFx && String(outlineFx.parameters.mode ?? 'alpha') === 'alpha') ||
          needsFeatheredMask;

        if (needsPixelWork) {
          const scaleRatio = Math.min(1, 720 / Math.max(dw, dh, 1));
          const ww = Math.max(2, Math.round(dw * scaleRatio));
          const wh = Math.max(2, Math.round(dh * scaleRatio));
          const work = this.getWorkCanvas(ww, wh);
          const wctx = work.getContext('2d');
          if (wctx) {
            wctx.drawImage(srcEl, sx, sy, sw, sh, 0, 0, ww, wh);
            if (transition.rgbSplitPx > 0.5) {
              applySingleAdvancedEffectToCanvas(
                work,
                { id: 'tr-rgb', effectId: 'chromatic-aberration', enabled: true, parameters: { offsetPx: transition.rgbSplitPx * scaleRatio } },
                playheadTicks
              );
            }
            this.applyEffectStackWithMasks(work, itemEffects, item, localTicks, playheadTicks);
            if (needsFeatheredMask) {
              for (const mask of clipMasks) {
                const mCanvas = createTempCanvas(ww, wh);
                const mctx = mCanvas.getContext('2d');
                if (mctx) {
                  mctx.save();
                  mctx.translate(ww / 2, wh / 2);
                  const { featherPx, invert } = this.traceMaskShape(mctx, item, mask, ww, wh, localTicks);
                  mctx.filter = featherPx > 0.5 ? `blur(${(featherPx * scaleRatio).toFixed(1)}px)` : 'none';
                  mctx.fillStyle = '#FFFFFF';
                  mctx.fill();
                  mctx.restore();
                  wctx.save();
                  wctx.globalCompositeOperation = invert ? 'destination-out' : 'destination-in';
                  wctx.drawImage(mCanvas, 0, 0);
                  wctx.restore();
                }
              }
            }
            let toDraw: CanvasImageSource = work;
            let drawW = dw;
            let drawH = dh;
            if (outlineFx && String(outlineFx.parameters.mode ?? 'alpha') === 'alpha') {
              const outlined = buildAlphaSilhouetteOutline(
                work,
                String(outlineFx.parameters.color ?? '#FFFFFF'),
                Number(outlineFx.parameters.thickness ?? 6) * scaleRatio,
                Number(outlineFx.parameters.softness ?? 0) * scaleRatio,
                Number(outlineFx.parameters.opacity ?? 1),
                String(outlineFx.parameters.quality ?? 'balanced'),
                String(outlineFx.parameters.position ?? 'outside')
              );
              toDraw = outlined;
              const padPx = (outlined.width - work.width) / 2 / scaleRatio;
              drawW = dw + padPx * 2;
              drawH = dh + padPx * 2;
            }
            if (glowFx) {
              ctx.shadowColor = hexToRgba(String(glowFx.parameters.color ?? '#38BDF8'), Number(glowFx.parameters.opacity ?? 0.85));
              ctx.shadowBlur = Number(glowFx.parameters.radius ?? 22);
            }
            if (item.transform.cornerPinEnabled) {
              drawCornerPinWarped(ctx, toDraw, ww, wh, drawW, drawH, evaluateCornerPin(item, localTicks));
            } else {
              ctx.drawImage(toDraw, -drawW / 2, -drawH / 2, drawW, drawH);
            }
          }
        } else if (item.transform.cornerPinEnabled) {
          drawCornerPinWarped(ctx, srcEl, srcW, srcH, fitW, fitH, evaluateCornerPin(item, localTicks));
        } else {
          if (glowFx) {
            ctx.shadowColor = hexToRgba(String(glowFx.parameters.color ?? '#38BDF8'), Number(glowFx.parameters.opacity ?? 0.85));
            ctx.shadowBlur = Number(glowFx.parameters.radius ?? 22);
          }
          ctx.drawImage(srcEl, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
        }

        if (outlineFx && String(outlineFx.parameters.mode ?? 'alpha') === 'full') {
          ctx.save();
          ctx.filter = 'none';
          ctx.shadowColor = 'transparent';
          const thickness = Number(outlineFx.parameters.thickness ?? 6);
          ctx.globalAlpha *= Number(outlineFx.parameters.opacity ?? 1);
          ctx.strokeStyle = String(outlineFx.parameters.color ?? '#FFFFFF');
          ctx.lineWidth = thickness;
          const pos = String(outlineFx.parameters.position ?? 'outside');
          const inset = pos === 'inside' ? thickness / 2 : pos === 'outside' ? -thickness / 2 : 0;
          ctx.strokeRect(-dw / 2 + inset, -dh / 2 + inset, dw - inset * 2, dh - inset * 2);
          ctx.restore();
        }
      }

      // Active transition overlays (particle-burst, flare-wipe, type-sweep accent bar)
      if (transition.particleProgress > 0.01) {
        const pCount = Math.max(8, Math.min(80, Math.round(transition.elementCount)));
        ctx.save();
        ctx.fillStyle = transition.accentColor;
        for (let p = 0; p < pCount; p++) {
          const ang = seededUnit(p * 11.7) * Math.PI * 2;
          const dist = transition.particleProgress * Math.min(fitW, fitH) * (0.25 + seededUnit(p * 5.3) * 0.45);
          const sz = Math.max(2, (1 - transition.particleProgress) * 14);
          ctx.globalAlpha = 1 - transition.particleProgress;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, sz, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (transition.flareProgress > 0 && transition.flareProgress < 0.99) {
        const fxX = -fitW * 0.6 + transition.flareProgress * fitW * 1.2;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(fxX, 0, 0, fxX, 0, fitW * 0.45);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.25, hexToRgba(transition.accentColor, 0.7));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-fitW / 2, -fitH / 2, fitW, fitH);
        ctx.restore();
      }
      if (transition.clipMode === 'type-sweep' && transition.clipProgress < 0.96) {
        ctx.save();
        ctx.fillStyle = transition.accentColor;
        const barX = -fitW / 2 + fitW * transition.clipProgress - 12;
        ctx.fillRect(barX, -fitH / 2, 16, fitH);
        ctx.restore();
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      if (tintOverlays.length > 0) {
        ctx.save();
        ctx.filter = 'none';
        ctx.globalCompositeOperation = 'source-atop';
        for (const tint of tintOverlays) {
          ctx.fillStyle = hexToRgba(tint.color, tint.alpha);
          ctx.fillRect(-fitW / 2, -fitH / 2, fitW, fitH);
        }
        ctx.restore();
      }

      if (vignette) {
        drawVignetteEffect(ctx, fitW, fitH, vignette);
      }

      ctx.restore();

      if (transition.fadeOverlayColor && transition.fadeOverlayAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, transition.fadeOverlayAlpha));
        ctx.fillStyle = transition.fadeOverlayColor;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }

    const globalEffects = project.settings.globalEffects ?? [];
    if (!globalEffectsBypass && project.settings.globalEffectsEnabled !== false && globalEffects.some((f) => f.enabled)) {
      const { css, tintOverlays } = buildCssFilterForEffects(globalEffects, null, playheadTicks);
      if (css !== 'none' || tintOverlays.length > 0) {
        const snap = createTempCanvas(width, height);
        snap.getContext('2d')?.drawImage(this.canvas, 0, 0);
        ctx.save();
        ctx.filter = css;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(snap, 0, 0);
        ctx.filter = 'none';
        for (const tint of tintOverlays) {
          ctx.fillStyle = hexToRgba(tint.color, tint.alpha);
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();
      }
      const globalVig = globalEffects.find((f) => f.enabled && f.effectId === 'vignette');
      if (globalVig) {
        ctx.save();
        ctx.translate(width / 2, height / 2);
        drawVignetteEffect(ctx, width, height, globalVig);
        ctx.restore();
      }
      this.applyEffectStackWithMasks(this.canvas, globalEffects, null, playheadTicks, playheadTicks);
    }

    return {
      backend: this.backend,
      webCodecsAvailable: this.webCodecsAvailable,
      activeFrameTicks: playheadTicks,
      activeClipCount: visualItems.length,
      missingClipCount: missingCount,
      message:
        missingCount > 0
          ? `${missingCount} clip${missingCount === 1 ? '' : 's'} sin archivo vinculado.`
          : null,
    };
  }

  detachCanvas(): void {
    this.ctx2d = null;
    this.canvas = null;
    this.workCanvas = null;
    this.compCache.clear();
    this.backend = 'none';
  }

  dispose(): void {
    this.detachCanvas();
  }
}
