import type { IPreviewEngine, PreviewBackendKind, PreviewRenderStatus } from '../../types/engines';
import type { MediaReference } from '../../types/media';
import type { BreatheCutProject } from '../../types/project';
import type { Tick } from '../../types/time';
import type { ShapeTimelineItem, TextTimelineItem, TimelineItem } from '../../types/timeline';

function computeContainFit(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): { width: number; height: number } {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { width: dstW, height: dstH };
  }
  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;
  if (srcAspect > dstAspect) {
    return { width: dstW, height: dstW / srcAspect };
  }
  return { width: dstH * srcAspect, height: dstH };
}

function buildCssFilter(item: TimelineItem): string {
  const filters: string[] = [];
  for (const fx of item.effects) {
    if (!fx.enabled) continue;
    switch (fx.effectId) {
      case 'brightness':
        filters.push(`brightness(${Number(fx.parameters.amount ?? 1)})`);
        break;
      case 'contrast':
        filters.push(`contrast(${Number(fx.parameters.amount ?? 1)})`);
        break;
      case 'saturation':
        filters.push(`saturate(${Number(fx.parameters.amount ?? 1)})`);
        break;
      case 'grayscale':
        filters.push(`grayscale(${Number(fx.parameters.amount ?? 1)})`);
        break;
      case 'sepia':
        filters.push(`sepia(${Number(fx.parameters.amount ?? 1)})`);
        break;
      case 'invert':
        filters.push(`invert(${Number(fx.parameters.amount ?? 1)})`);
        break;
      case 'temperature':
        filters.push(`hue-rotate(${Number(fx.parameters.shift ?? 0)}deg)`);
        break;
      case 'blur':
        filters.push(`blur(${Math.max(0, Number(fx.parameters.radius ?? 0))}px)`);
        break;
    }
  }
  return filters.length > 0 ? filters.join(' ') : 'none';
}

function computeTransitionState(item: TimelineItem, playheadTicks: Tick): {
  opacityMul: number;
  offsetXFactor: number;
  scaleMul: number;
  fadeOverlayColor: string | null;
  fadeOverlayAlpha: number;
} {
  let opacityMul = 1;
  let offsetXFactor = 0;
  let scaleMul = 1;
  let fadeOverlayColor: string | null = null;
  let fadeOverlayAlpha = 0;

  const localTicks = playheadTicks - item.startTicks;
  const remainingTicks = item.durationTicks - localTicks;

  for (const tr of item.transitions) {
    if (tr.durationTicks <= 0) continue;
    const dur = Math.min(tr.durationTicks, item.durationTicks);
    let progress = 1; // 1 = fully visible

    if (tr.placement === 'in' && localTicks < dur) {
      progress = Math.max(0, Math.min(1, localTicks / dur));
    } else if (tr.placement === 'out' && remainingTicks < dur) {
      progress = Math.max(0, Math.min(1, remainingTicks / dur));
    } else {
      continue;
    }

    const eased = progress * progress * (3 - 2 * progress);

    switch (tr.transitionId) {
      case 'cross-dissolve':
        opacityMul *= eased;
        break;
      case 'fade-black':
        fadeOverlayColor = '#000000';
        fadeOverlayAlpha = Math.max(fadeOverlayAlpha, 1 - eased);
        break;
      case 'fade-white':
        fadeOverlayColor = '#FFFFFF';
        fadeOverlayAlpha = Math.max(fadeOverlayAlpha, 1 - eased);
        break;
      case 'slide-left':
        offsetXFactor += tr.placement === 'in' ? 1 - eased : -(1 - eased);
        opacityMul *= Math.min(1, eased * 1.15);
        break;
      case 'zoom-in':
        scaleMul *= 0.8 + 0.2 * eased;
        opacityMul *= eased;
        break;
    }
  }

  return { opacityMul, offsetXFactor, scaleMul, fadeOverlayColor, fadeOverlayAlpha };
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

/**
 * Real hybrid composition preview engine.
 * Renders decoded video frames, images, shapes, text layers, color/blur filters,
 * masks, flips, vignettes, live transitions, and offline-media diagnostics.
 */
export class PreviewEngine implements IPreviewEngine {
  public backend: PreviewBackendKind = 'none';
  private canvas: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;

  public readonly webCodecsAvailable: boolean =
    typeof window !== 'undefined' && 'VideoDecoder' in window && 'AudioDecoder' in window;

  attachCanvas(canvas: HTMLCanvasElement): void {
    this.detachCanvas();
    this.canvas = canvas;
    const ctx2d = canvas.getContext('2d', { alpha: false });
    if (ctx2d) {
      this.ctx2d = ctx2d;
      this.backend = 'canvas2d';
    } else {
      this.backend = 'none';
    }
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

  private drawTextLayer(ctx: CanvasRenderingContext2D, item: TextTimelineItem): void {
    const fontSize = Math.max(12, item.fontSizePx);
    ctx.font = `600 ${fontSize}px "${item.fontFamily}", sans-serif`;
    const align = item.align ?? 'center';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';

    const lines = (item.textContent || 'Texto').split('\n');
    const lineHeight = fontSize * 1.2;
    const totalH = lines.length * lineHeight;

    if (item.backgroundColor && item.backgroundColor.trim().length > 0) {
      const maxWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const padX = fontSize * 0.45;
      const padY = fontSize * 0.25;
      const rectX =
        align === 'left'
          ? -padX
          : align === 'right'
            ? -maxWidth - padX
            : -maxWidth / 2 - padX;
      ctx.fillStyle = item.backgroundColor;
      drawRoundedRectPath(ctx, rectX, -totalH / 2 - padY, maxWidth + padX * 2, totalH + padY * 2, 10);
      ctx.fill();
    }

    ctx.fillStyle = item.fillColor || '#FFFFFF';
    lines.forEach((line, idx) => {
      const y = -totalH / 2 + lineHeight * (idx + 0.5);
      ctx.fillText(line, 0, y);
    });
  }

  private drawShapeLayer(ctx: CanvasRenderingContext2D, item: ShapeTimelineItem): void {
    const w = Math.max(4, item.widthPx);
    const h = Math.max(4, item.heightPx);
    ctx.fillStyle = item.fillColor || '#3B82F6';

    if (item.shapeKind === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (item.strokeWidthPx > 0) {
        ctx.strokeStyle = item.strokeColor || '#FFFFFF';
        ctx.lineWidth = item.strokeWidthPx;
        ctx.stroke();
      }
      return;
    }

    if (item.shapeKind === 'line') {
      ctx.fillRect(-w / 2, -h / 2, w, h);
      return;
    }

    drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, item.shapeKind === 'rounded-rect' ? item.cornerRadiusPx : 0);
    ctx.fill();
    if (item.strokeWidthPx > 0) {
      ctx.strokeStyle = item.strokeColor || '#FFFFFF';
      ctx.lineWidth = item.strokeWidthPx;
      ctx.stroke();
    }
  }

  renderFrame(params: {
    project: BreatheCutProject;
    playheadTicks: Tick;
    activeItems: ReadonlyArray<TimelineItem>;
    mediaMap: ReadonlyMap<string, MediaReference>;
    mediaElements: ReadonlyMap<string, HTMLVideoElement | HTMLImageElement>;
    isPlaying: boolean;
  }): PreviewRenderStatus {
    const { project, playheadTicks, activeItems, mediaMap, mediaElements } = params;
    const width = project.settings.resolution.width;
    const height = project.settings.resolution.height;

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
    ctx.save();
    ctx.filter = 'none';
    ctx.fillStyle = project.settings.backgroundColor || '#000000';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const visualItems = activeItems.filter((i) => i.type !== 'audio');
    let missingCount = 0;

    for (const item of visualItems) {
      const transition = computeTransitionState(item, playheadTicks);
      const flipH =
        Boolean(item.transform.flipH) ||
        item.effects.some((fx) => fx.enabled && fx.effectId === 'flip-h');
      const flipV =
        Boolean(item.transform.flipV) ||
        item.effects.some((fx) => fx.enabled && fx.effectId === 'flip-v');

      const circleMask = item.effects.find((fx) => fx.enabled && fx.effectId === 'circle-mask');
      const roundedMask = item.effects.find((fx) => fx.enabled && fx.effectId === 'rounded-mask');
      const vignette = item.effects.find((fx) => fx.enabled && fx.effectId === 'vignette');

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, item.opacity * transition.opacityMul));
      ctx.translate(
        width / 2 + item.transform.x + transition.offsetXFactor * width * 0.45,
        height / 2 + item.transform.y
      );
      ctx.rotate((item.transform.rotationDeg * Math.PI) / 180);
      ctx.scale(
        item.transform.scaleX * transition.scaleMul * (flipH ? -1 : 1),
        item.transform.scaleY * transition.scaleMul * (flipV ? -1 : 1)
      );

      // Apply clipping mask when active
      let fitW = width;
      let fitH = height;
      if (item.sourceMediaId) {
        const el = mediaElements.get(item.sourceMediaId);
        if (el instanceof HTMLVideoElement && el.videoWidth > 0 && el.videoHeight > 0) {
          const fit = computeContainFit(el.videoWidth, el.videoHeight, width, height);
          fitW = fit.width;
          fitH = fit.height;
        } else if (el instanceof HTMLImageElement && el.naturalWidth > 0 && el.naturalHeight > 0) {
          const fit = computeContainFit(el.naturalWidth, el.naturalHeight, width, height);
          fitW = fit.width;
          fitH = fit.height;
        }
      }

      if (circleMask) {
        const sizeFactor = Math.max(0.15, Math.min(1, Number(circleMask.parameters.size ?? 0.8)));
        const r = Math.min(fitW, fitH) * 0.5 * sizeFactor;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
      } else if (roundedMask) {
        const radius = Math.max(0, Number(roundedMask.parameters.radius ?? 48));
        drawRoundedRectPath(ctx, -fitW / 2, -fitH / 2, fitW, fitH, radius);
        ctx.clip();
      }

      ctx.filter = buildCssFilter(item);

      if (item.type === 'text') {
        this.drawTextLayer(ctx, item);
      } else if (item.type === 'shape') {
        this.drawShapeLayer(ctx, item);
      } else if (item.sourceMediaId) {
        const media = mediaMap.get(item.sourceMediaId);
        if (!media || media.availability === 'missing' || media.availability === 'unsupported') {
          missingCount += 1;
          ctx.filter = 'none';
          this.drawMissingCard(ctx, media?.displayName ?? item.name, width, height);
        } else {
          const el = mediaElements.get(media.id);
          if (el instanceof HTMLVideoElement && el.readyState >= 2) {
            ctx.drawImage(el, -fitW / 2, -fitH / 2, fitW, fitH);
          } else if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
            ctx.drawImage(el, -fitW / 2, -fitH / 2, fitW, fitH);
          }
        }
      }

      if (vignette) {
        ctx.filter = 'none';
        const strength = Math.max(0, Math.min(1, Number(vignette.parameters.strength ?? 0.55)));
        const outerR = Math.hypot(fitW, fitH) * 0.55;
        const grad = ctx.createRadialGradient(0, 0, outerR * 0.35, 0, 0, outerR);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${(strength * 0.85).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(-fitW / 2, -fitH / 2, fitW, fitH);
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
    this.backend = 'none';
  }

  dispose(): void {
    this.detachCanvas();
  }
}
