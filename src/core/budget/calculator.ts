import type {
  BudgetBreakdownLine,
  BudgetCalculationResult,
  BudgetManualAdjustment,
  BudgetMetrics,
  BudgetRateConfig,
  ComplexityLevel,
} from '../../types/budget';
import type { BreatheCutProject } from '../../types/project';
import { computeTimelineDurationTicks } from '../timeline/operations';
import { ticksToSeconds } from '../timeline/timebase';

const COLOR_EFFECT_IDS = new Set([
  'brightness',
  'contrast',
  'saturation',
  'exposure',
  'temperature',
  'grayscale',
  'sepia',
  'invert',
]);

export function createZeroRates(): BudgetRateConfig {
  return {
    currency: 'USD',
    ratePerMinute: 0,
    ratePerClip: 0,
    ratePerTrackOrLayer: 0,
    ratePerEffect: 0,
    ratePerColorEffect: 0,
    ratePerTransition: 0,
    ratePerGraphicElement: 0,
    ratePerTextTitle: 0,
    ratePerAudioClip: 0,
    complexityMultipliers: {
      low: 1.0,
      medium: 1.15,
      high: 1.35,
      complex: 1.6,
    },
    taxPercent: 0,
    discountPercent: 0,
  };
}

export function analyzeProjectMetrics(project: BreatheCutProject): BudgetMetrics {
  const durationTicks = computeTimelineDurationTicks(project.timeline);
  const durationSeconds = ticksToSeconds(durationTicks);
  const durationMinutes = durationSeconds / 60;

  let videoClips = 0;
  let audioClips = 0;
  let imageClips = 0;
  let shapeClips = 0;
  let textClips = 0;
  let colorEffects = 0;
  let otherEffects = 0;
  let totalTransitions = 0;

  for (const item of project.timeline.items) {
    if (item.type === 'video' || item.type === 'composition') videoClips += 1;
    else if (item.type === 'audio') audioClips += 1;
    else if (item.type === 'image' || item.type === 'background') imageClips += 1;
    else if (item.type === 'shape' || item.type === 'visualizer' || item.type === 'particle' || item.type === 'adjustment' || item.type === 'camera') shapeClips += 1;
    else if (item.type === 'text' || item.type === 'caption') textClips += 1;

    for (const fx of item.effects) {
      if (!fx.enabled) continue;
      if (COLOR_EFFECT_IDS.has(fx.effectId)) colorEffects += 1;
      else otherEffects += 1;
    }

    totalTransitions += item.transitions.length;
  }

  const trackCount = project.timeline.tracks.length;
  const totalEffects = colorEffects + otherEffects;
  const totalClips = project.timeline.items.length;

  // Transparent deterministic complexity score derived strictly from timeline density.
  const complexityScore =
    totalClips * 1.2 +
    trackCount * 2.5 +
    totalEffects * 3.0 +
    totalTransitions * 2.0 +
    (textClips + shapeClips) * 1.5;

  let complexityLevel: ComplexityLevel = 'low';
  if (complexityScore >= 45) complexityLevel = 'complex';
  else if (complexityScore >= 25) complexityLevel = 'high';
  else if (complexityScore >= 10) complexityLevel = 'medium';

  return {
    durationSeconds,
    durationMinutes,
    totalClips,
    videoClips,
    audioClips,
    imageClips,
    shapeClips,
    textClips,
    trackCount,
    totalEffects,
    colorEffects,
    otherEffects,
    totalTransitions,
    complexityScore: Math.round(complexityScore),
    complexityLevel,
  };
}

export function calculateBudget(
  project: BreatheCutProject,
  rates: BudgetRateConfig,
  manualAdjustments: ReadonlyArray<BudgetManualAdjustment>
): BudgetCalculationResult {
  const metrics = analyzeProjectMetrics(project);
  const roundedMinutes = Number(metrics.durationMinutes.toFixed(2));
  const graphicCount = metrics.imageClips + metrics.shapeClips;

  const lines: BudgetBreakdownLine[] = [
    {
      id: 'duration',
      label: 'Duración del proyecto',
      quantityLabel: `${roundedMinutes} min`,
      unitRate: rates.ratePerMinute,
      subtotal: metrics.durationMinutes * rates.ratePerMinute,
      detail: `${Math.round(metrics.durationSeconds)} s totales en línea de tiempo`,
    },
    {
      id: 'clips',
      label: 'Clips totales',
      quantityLabel: `${metrics.totalClips}`,
      unitRate: rates.ratePerClip,
      subtotal: metrics.totalClips * rates.ratePerClip,
      detail: `${metrics.videoClips} vídeo · ${metrics.audioClips} audio · ${graphicCount} gráficos · ${metrics.textClips} texto`,
    },
    {
      id: 'tracks',
      label: 'Pistas y capas',
      quantityLabel: `${metrics.trackCount}`,
      unitRate: rates.ratePerTrackOrLayer,
      subtotal: metrics.trackCount * rates.ratePerTrackOrLayer,
      detail: 'Pistas activas configuradas en la secuencia',
    },
    {
      id: 'color-fx',
      label: 'Efectos de color y corrección',
      quantityLabel: `${metrics.colorEffects}`,
      unitRate: rates.ratePerColorEffect,
      subtotal: metrics.colorEffects * rates.ratePerColorEffect,
      detail: 'Brillo, contraste, saturación, exposición, temperatura, escala de grises, sepia, invertir',
    },
    {
      id: 'other-fx',
      label: 'Otros efectos aplicados',
      quantityLabel: `${metrics.otherEffects}`,
      unitRate: rates.ratePerEffect,
      subtotal: metrics.otherEffects * rates.ratePerEffect,
      detail: 'Desenfoques, transformaciones, máscaras, distorsiones y audio',
    },
    {
      id: 'transitions',
      label: 'Transiciones',
      quantityLabel: `${metrics.totalTransitions}`,
      unitRate: rates.ratePerTransition,
      subtotal: metrics.totalTransitions * rates.ratePerTransition,
      detail: 'Entradas y salidas aplicadas entre clips',
    },
    {
      id: 'graphics',
      label: 'Elementos gráficos e imágenes',
      quantityLabel: `${graphicCount}`,
      unitRate: rates.ratePerGraphicElement,
      subtotal: graphicCount * rates.ratePerGraphicElement,
      detail: `${metrics.imageClips} imágenes + ${metrics.shapeClips} formas`,
    },
    {
      id: 'text',
      label: 'Textos y títulos',
      quantityLabel: `${metrics.textClips}`,
      unitRate: rates.ratePerTextTitle,
      subtotal: metrics.textClips * rates.ratePerTextTitle,
      detail: 'Capas de texto en línea de tiempo',
    },
    {
      id: 'audio',
      label: 'Trabajo de audio',
      quantityLabel: `${metrics.audioClips}`,
      unitRate: rates.ratePerAudioClip,
      subtotal: metrics.audioClips * rates.ratePerAudioClip,
      detail: 'Clips de audio independientes',
    },
  ];

  const baseSubtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
  const complexityMultiplier = rates.complexityMultipliers[metrics.complexityLevel];
  const complexitySurcharge = baseSubtotal * (complexityMultiplier - 1);
  const manualAdjustmentsTotal = manualAdjustments.reduce((sum, adj) => sum + adj.amount, 0);

  const preDiscount = baseSubtotal + complexitySurcharge + manualAdjustmentsTotal;
  const discountAmount = Math.max(0, preDiscount * (Math.max(0, Math.min(100, rates.discountPercent)) / 100));
  const taxable = Math.max(0, preDiscount - discountAmount);
  const taxAmount = taxable * (Math.max(0, rates.taxPercent) / 100);
  const total = Math.max(0, taxable + taxAmount);

  return {
    metrics,
    lines,
    baseSubtotal,
    complexityMultiplier,
    complexitySurcharge,
    manualAdjustmentsTotal,
    discountAmount,
    taxAmount,
    total,
  };
}

export function formatCurrency(amount: number, currency: BudgetRateConfig['currency']): string {
  try {
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
