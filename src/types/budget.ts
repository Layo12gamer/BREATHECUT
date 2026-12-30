export type CurrencyCode = 'USD' | 'EUR' | 'MXN' | 'ARS' | 'COP' | 'CLP' | 'PEN';

export interface ComplexityMultiplier {
  readonly low: number;
  readonly medium: number;
  readonly high: number;
  readonly complex: number;
}

export interface BudgetRateConfig {
  readonly currency: CurrencyCode;
  readonly ratePerMinute: number;
  readonly ratePerClip: number;
  readonly ratePerTrackOrLayer: number;
  readonly ratePerEffect: number;
  readonly ratePerColorEffect: number;
  readonly ratePerTransition: number;
  readonly ratePerGraphicElement: number; // images + shapes
  readonly ratePerTextTitle: number;
  readonly ratePerAudioClip: number;
  readonly complexityMultipliers: ComplexityMultiplier;
  readonly taxPercent: number;
  readonly discountPercent: number;
}

export interface BudgetManualAdjustment {
  readonly id: string;
  readonly label: string;
  readonly amount: number; // positive adds cost, negative subtracts
}

export interface BudgetProfile {
  readonly id: string;
  readonly name: string;
  readonly rates: BudgetRateConfig;
  readonly updatedAt: string;
}

export type ComplexityLevel = 'low' | 'medium' | 'high' | 'complex';

export interface BudgetMetrics {
  readonly durationSeconds: number;
  readonly durationMinutes: number;
  readonly totalClips: number;
  readonly videoClips: number;
  readonly audioClips: number;
  readonly imageClips: number;
  readonly shapeClips: number;
  readonly textClips: number;
  readonly trackCount: number;
  readonly totalEffects: number;
  readonly colorEffects: number;
  readonly otherEffects: number;
  readonly totalTransitions: number;
  readonly complexityScore: number;
  readonly complexityLevel: ComplexityLevel;
}

export interface BudgetBreakdownLine {
  readonly id: string;
  readonly label: string;
  readonly quantityLabel: string;
  readonly unitRate: number;
  readonly subtotal: number;
  readonly detail: string;
}

export interface BudgetCalculationResult {
  readonly metrics: BudgetMetrics;
  readonly lines: ReadonlyArray<BudgetBreakdownLine>;
  readonly baseSubtotal: number;
  readonly complexityMultiplier: number;
  readonly complexitySurcharge: number;
  readonly manualAdjustmentsTotal: number;
  readonly discountAmount: number;
  readonly taxAmount: number;
  readonly total: number;
}
