import type { ChartTimelineItem } from '../../types/timeline';
import { TICKS_PER_SECOND, type Tick } from '../../types/time';
import { evaluateTransitionCurve, sharedAnimationEngine } from '../animation/AnimationEngine';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getChartProgress(item: ChartTimelineItem, localTicks: Tick): number {
  if (item.animateMode === 'none') {
    return sharedAnimationEngine.evaluateProperty(item, 'chart.progress', localTicks, 1);
  }
  const hasManual = item.animations.some((t) => t.property === 'chart.progress' && t.keyframes.length > 0);
  if (hasManual) {
    return Math.max(0, Math.min(1.5, sharedAnimationEngine.evaluateProperty(item, 'chart.progress', localTicks, 1)));
  }
  const dur = Math.max(0.15, item.animateDurationSec || 1.2);
  const raw = Math.max(0, Math.min(1, localTicks / TICKS_PER_SECOND / dur));
  return evaluateTransitionCurve(raw, 'smooth');
}

function formatValue(item: ChartTimelineItem, val: number): string {
  const rounded = Number.isInteger(val) || Math.abs(val) >= 100 ? Math.round(val).toString() : val.toFixed(1);
  return `${item.valuePrefix ?? ''}${rounded}${item.valueSuffix ?? ''}`;
}

/**
 * Renders any of the 10 animated chart types onto a Canvas2D centered at (0,0).
 */
export function drawChartLayer(
  ctx: CanvasRenderingContext2D,
  item: ChartTimelineItem,
  localTicks: Tick
): void {
  const w = Math.max(120, item.widthPx);
  const h = Math.max(80, item.heightPx);
  const progress = getChartProgress(item, localTicks);
  const animP = Math.max(0, Math.min(1, progress));

  ctx.save();
  if (item.animateMode === 'fade') {
    ctx.globalAlpha *= animP;
  } else if (item.animateMode === 'slide') {
    ctx.translate(0, (1 - animP) * 44);
    ctx.globalAlpha *= Math.min(1, animP * 1.2);
  }

  // Card background
  if (item.backgroundColor && item.backgroundColor !== 'transparent') {
    ctx.fillStyle = item.backgroundColor;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const padX = 36;
  let topY = -h / 2 + 28;
  const textCol = item.textColor || '#F8FAFC';
  const fontFam = `"${item.fontFamily || 'Manrope'}", sans-serif`;
  const baseFont = Math.max(12, item.fontSizePx || 20);

  if (item.title) {
    ctx.fillStyle = textCol;
    ctx.font = `700 ${Math.round(baseFont * 1.15)}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(item.title, -w / 2 + padX, topY);
    topY += baseFont * 1.45;
  }
  if (item.subtitle) {
    ctx.fillStyle = 'rgba(248,250,252,0.62)';
    ctx.font = `400 ${Math.round(baseFont * 0.72)}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(item.subtitle, -w / 2 + padX, topY);
    topY += baseFont * 1.05;
  }

  const legendH = item.showLegend && item.data.length > 0 ? 34 : 0;
  const plotLeft = -w / 2 + padX;
  const plotRight = w / 2 - padX;
  const plotTop = topY + 12;
  const plotBottom = h / 2 - 36 - legendH;
  const plotW = Math.max(40, plotRight - plotLeft);
  const plotH = Math.max(40, plotBottom - plotTop);

  const data = item.data.length > 0 ? item.data : [{ id: 'empty', label: 'A', value: 50, color: item.accentColor || '#6D28D9' }];
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.comparisonValue ?? 0))
  );
  const grow = item.animateMode === 'grow' ? progress : 1;

  if (item.chartKind === 'bar' || item.chartKind === 'comparison') {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, plotBottom);
    ctx.lineTo(plotRight, plotBottom);
    ctx.stroke();

    const groupW = plotW / data.length;
    const isCmp = item.chartKind === 'comparison';
    const barW = Math.max(8, Math.min(item.thicknessPx * 2.2, groupW * (isCmp ? 0.34 : 0.56)));

    data.forEach((d, i) => {
      const cx = plotLeft + groupW * (i + 0.5);
      const valH = Math.max(2, (d.value / maxVal) * plotH * grow);
      const bx = isCmp ? cx - barW - 3 : cx - barW / 2;
      ctx.fillStyle = d.color || item.accentColor;
      drawRoundedRect(ctx, bx, plotBottom - valH, barW, valH, Math.min(8, barW / 3));
      ctx.fill();

      if (isCmp) {
        const cmpVal = d.comparisonValue ?? d.value * 0.7;
        const cmpH = Math.max(2, (cmpVal / maxVal) * plotH * grow);
        ctx.fillStyle = 'rgba(148,163,184,0.65)';
        drawRoundedRect(ctx, cx + 3, plotBottom - cmpH, barW, cmpH, Math.min(8, barW / 3));
        ctx.fill();
      }

      if (item.showValues) {
        ctx.fillStyle = textCol;
        ctx.font = `600 ${Math.round(baseFont * 0.72)}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(formatValue(item, d.value * grow), isCmp ? bx + barW / 2 : cx, plotBottom - valH - 6);
      }
      if (item.showLabels) {
        ctx.fillStyle = 'rgba(248,250,252,0.75)';
        ctx.font = `500 ${Math.round(baseFont * 0.7)}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(d.label, cx, plotBottom + 8);
      }
    });
  } else if (item.chartKind === 'line' || item.chartKind === 'area') {
    const pts = data.map((d, i) => {
      const x = data.length === 1 ? plotLeft + plotW / 2 : plotLeft + (i / (data.length - 1)) * plotW;
      const y = plotBottom - (d.value / maxVal) * plotH;
      return { x, y, d };
    });

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 3; g++) {
      const gy = plotTop + (g / 3) * plotH;
      ctx.beginPath();
      ctx.moveTo(plotLeft, gy);
      ctx.lineTo(plotRight, gy);
      ctx.stroke();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotLeft - 6, plotTop - 24, (plotW + 12) * Math.max(0.01, Math.min(1, grow)), plotH + 44);
    ctx.clip();

    if (item.chartKind === 'area' && pts.length > 0) {
      const grad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
      grad.addColorStop(0, `${item.accentColor}99`);
      grad.addColorStop(1, `${item.accentColor}08`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, plotBottom);
      pts.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(pts[pts.length - 1].x, plotBottom);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = item.accentColor || '#6D28D9';
    ctx.lineWidth = Math.max(2, Math.min(12, item.thicknessPx * 0.2));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    pts.forEach((p) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      if (item.showValues) {
        ctx.fillStyle = textCol;
        ctx.font = `600 ${Math.round(baseFont * 0.68)}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(formatValue(item, p.d.value), p.x, p.y - 8);
      }
    });
    ctx.restore();

    if (item.showLabels) {
      pts.forEach((p) => {
        ctx.fillStyle = 'rgba(248,250,252,0.75)';
        ctx.font = `500 ${Math.round(baseFont * 0.68)}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(p.d.label, p.x, plotBottom + 8);
      });
    }
  } else if (item.chartKind === 'pie' || item.chartKind === 'donut') {
    const sum = Math.max(0.001, data.reduce((acc, d) => acc + Math.max(0, d.value), 0));
    const cx = 0;
    const cy = (plotTop + plotBottom) / 2;
    const r = Math.max(24, Math.min(plotW, plotH) * 0.44);
    let ang = -Math.PI / 2;
    const totalSweep = Math.PI * 2 * Math.max(0.01, Math.min(1, grow));

    data.forEach((d) => {
      const slice = (Math.max(0, d.value) / sum) * totalSweep;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, ang, ang + slice);
      ctx.closePath();
      ctx.fillStyle = d.color || item.accentColor;
      ctx.fill();
      ang += slice;
    });

    if (item.chartKind === 'donut') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * Math.max(0.35, Math.min(0.8, 1 - item.thicknessPx / 85)), 0, Math.PI * 2);
      ctx.fillStyle = item.backgroundColor && item.backgroundColor !== 'transparent' ? item.backgroundColor : '#0F101A';
      ctx.fill();
      if (item.showValues) {
        ctx.fillStyle = textCol;
        ctx.font = `700 ${Math.round(baseFont * 1.15)}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(formatValue(item, sum * grow), cx, cy);
      }
    }
  } else if (item.chartKind === 'progress-bar') {
    const pct = Math.max(0, Math.min(100, data[0].value)) * Math.max(0, Math.min(1, grow));
    const barH = Math.max(12, Math.min(48, item.thicknessPx));
    const by = (plotTop + plotBottom) / 2 - barH / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    drawRoundedRect(ctx, plotLeft, by, plotW, barH, barH / 2);
    ctx.fill();
    ctx.fillStyle = data[0].color || item.accentColor;
    drawRoundedRect(ctx, plotLeft, by, Math.max(barH * 0.4, (plotW * pct) / 100), barH, barH / 2);
    ctx.fill();
    if (item.showValues) {
      ctx.fillStyle = textCol;
      ctx.font = `700 ${Math.round(baseFont * 1.0)}px ${fontFam}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(formatValue(item, pct), plotRight, by - 8);
    }
  } else if (item.chartKind === 'progress-ring' || item.chartKind === 'gauge') {
    const pct = Math.max(0, Math.min(100, data[0].value)) * Math.max(0, Math.min(1, grow));
    const cx = 0;
    const isGauge = item.chartKind === 'gauge';
    const cy = isGauge ? plotBottom - 16 : (plotTop + plotBottom) / 2;
    const r = Math.max(24, Math.min(plotW * 0.45, isGauge ? plotH * 0.8 : plotH * 0.44));
    const startA = isGauge ? Math.PI : -Math.PI / 2;
    const fullSweep = isGauge ? Math.PI : Math.PI * 2;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(8, Math.min(44, item.thicknessPx));
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + fullSweep);
    ctx.stroke();

    ctx.strokeStyle = data[0].color || item.accentColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + fullSweep * (pct / 100));
    ctx.stroke();

    if (item.showValues) {
      ctx.fillStyle = textCol;
      ctx.font = `700 ${Math.round(baseFont * 1.75)}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = isGauge ? 'bottom' : 'middle';
      ctx.fillText(formatValue(item, pct), cx, isGauge ? cy - 4 : cy);
    }
  } else if (item.chartKind === 'counter') {
    const target = data[0].value;
    ctx.fillStyle = data[0].color || item.accentColor;
    ctx.font = `800 ${Math.round(baseFont * 2.8)}px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatValue(item, target * grow), 0, (plotTop + plotBottom) / 2);
  }

  // Legend row
  if (item.showLegend && data.length > 0) {
    const ly = h / 2 - 20;
    const itemW = Math.min(130, plotW / data.length);
    const startX = -(itemW * data.length) / 2;
    ctx.font = `500 ${Math.round(baseFont * 0.62)}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    data.forEach((d, i) => {
      const lx = startX + i * itemW;
      ctx.fillStyle = d.color || item.accentColor;
      ctx.beginPath();
      ctx.arc(lx + 6, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(248,250,252,0.85)';
      ctx.fillText(d.label.slice(0, 14), lx + 16, ly);
    });
  }

  ctx.restore();
}
