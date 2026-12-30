import { useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  calculateBudget,
  createZeroRates,
  formatCurrency,
} from '../core/budget/calculator';
import { useEditorStore } from '../stores/editorStore';
import type {
  BudgetManualAdjustment,
  BudgetProfile,
  BudgetRateConfig,
  ComplexityLevel,
  CurrencyCode,
} from '../types/budget';
import { createId } from '../utils/id';

const PROFILES_KEY = 'breathecut:budget:profiles:v1';

const CURRENCIES: ReadonlyArray<CurrencyCode> = ['USD', 'EUR', 'MXN', 'ARS', 'COP', 'CLP', 'PEN'];

const COMPLEXITY_LABELS: Record<ComplexityLevel, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  complex: 'Compleja',
};

function loadProfiles(): BudgetProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BudgetProfile[]) : [];
  } catch {
    return [];
  }
}

function saveProfiles(profiles: ReadonlyArray<BudgetProfile>): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors
  }
}

function RateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-[12px]">
      <span className="text-[var(--bc-text-secondary)] truncate">{label}</span>
      <input
        type="number"
        min={0}
        step={0.5}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-24 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right text-[12px] tabular-nums focus:border-[var(--bc-accent)] focus:outline-none"
      />
    </label>
  );
}

export function BudgetModal() {
  const open = useEditorStore((s) => s.budgetModalOpen);
  const setOpen = useEditorStore((s) => s.setBudgetModalOpen);
  const project = useEditorStore((s) => s.project);
  const notify = useEditorStore((s) => s.notify);

  const [profiles, setProfiles] = useState<BudgetProfile[]>(() => loadProfiles());
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [newProfileName, setNewProfileName] = useState('');
  const [rates, setRates] = useState<BudgetRateConfig>(() => createZeroRates());
  const [adjustments, setAdjustments] = useState<BudgetManualAdjustment[]>([]);
  const [adjLabel, setAdjLabel] = useState('');
  const [adjAmount, setAdjAmount] = useState(0);

  const result = useMemo(
    () => calculateBudget(project, rates, adjustments),
    [project, rates, adjustments]
  );

  if (!open) return null;

  const updateRate = <K extends keyof BudgetRateConfig>(key: K, val: BudgetRateConfig[K]) => {
    setRates((prev) => ({ ...prev, [key]: val }));
  };

  const handleSaveProfile = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) {
      notify('info', 'Nombre requerido', 'Escribe un nombre para guardar este perfil de precios.');
      return;
    }
    const profile: BudgetProfile = {
      id: createId('bprof'),
      name: trimmed,
      rates,
      updatedAt: new Date().toISOString(),
    };
    const next = [profile, ...profiles];
    setProfiles(next);
    saveProfiles(next);
    setSelectedProfileId(profile.id);
    setNewProfileName('');
    notify('info', 'Perfil guardado', `Se guardó el perfil de precios "${trimmed}".`);
  };

  const handleLoadProfile = (id: string) => {
    setSelectedProfileId(id);
    const match = profiles.find((p) => p.id === id);
    if (match) setRates(match.rates);
  };

  const handleDeleteProfile = (id: string) => {
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    saveProfiles(next);
    if (selectedProfileId === id) setSelectedProfileId('');
  };

  const handleAddAdjustment = () => {
    if (!adjLabel.trim() || adjAmount === 0) return;
    setAdjustments((prev) => [
      ...prev,
      { id: createId('adj'), label: adjLabel.trim(), amount: adjAmount },
    ]);
    setAdjLabel('');
    setAdjAmount(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-modal-title"
    >
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] shadow-2xl overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--bc-border)]">
          <div>
            <h2 id="budget-modal-title" className="font-display text-[15px] font-semibold">
              Calculadora de presupuestos
            </h2>
            <p className="text-[11.5px] text-[var(--bc-text-muted)]">
              Análisis en vivo de «{project.metadata.name}» · Configura tus propias tarifas sin valores inventados
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--bc-border)]">
          {/* Left: Rates & profiles */}
          <div className="lg:col-span-5 p-5 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[12px] font-semibold">Perfiles de precios</h3>
                <button
                  type="button"
                  onClick={() => setRates(createZeroRates())}
                  className="flex items-center gap-1 text-[11px] text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Poner en cero</span>
                </button>
              </div>
              {profiles.length > 0 && (
                <div className="flex gap-1.5">
                  <select
                    value={selectedProfileId}
                    onChange={(e) => handleLoadProfile(e.target.value)}
                    className="flex-1 h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
                  >
                    <option value="">Seleccionar perfil…</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.rates.currency})
                      </option>
                    ))}
                  </select>
                  {selectedProfileId && (
                    <button
                      type="button"
                      onClick={() => handleDeleteProfile(selectedProfileId)}
                      title="Eliminar perfil"
                      className="h-8 w-8 flex items-center justify-center rounded border border-[var(--bc-border)] text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="Guardar tarifa como…"
                  className="flex-1 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
                />
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="h-8 px-3 rounded text-[12px] font-medium border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] whitespace-nowrap"
                >
                  Guardar
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[var(--bc-border)]">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold">Tarifas configurables</span>
                <select
                  value={rates.currency}
                  onChange={(e) => updateRate('currency', e.target.value as CurrencyCode)}
                  className="h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <RateInput label="Por minuto de duración" value={rates.ratePerMinute} onChange={(v) => updateRate('ratePerMinute', v)} />
              <RateInput label="Por clip en secuencia" value={rates.ratePerClip} onChange={(v) => updateRate('ratePerClip', v)} />
              <RateInput label="Por pista / capa" value={rates.ratePerTrackOrLayer} onChange={(v) => updateRate('ratePerTrackOrLayer', v)} />
              <RateInput label="Por efecto de color" value={rates.ratePerColorEffect} onChange={(v) => updateRate('ratePerColorEffect', v)} />
              <RateInput label="Por otro efecto" value={rates.ratePerEffect} onChange={(v) => updateRate('ratePerEffect', v)} />
              <RateInput label="Por transición" value={rates.ratePerTransition} onChange={(v) => updateRate('ratePerTransition', v)} />
              <RateInput label="Por elemento gráfico / imagen" value={rates.ratePerGraphicElement} onChange={(v) => updateRate('ratePerGraphicElement', v)} />
              <RateInput label="Por texto / título" value={rates.ratePerTextTitle} onChange={(v) => updateRate('ratePerTextTitle', v)} />
              <RateInput label="Por clip de audio" value={rates.ratePerAudioClip} onChange={(v) => updateRate('ratePerAudioClip', v)} />
            </div>

            <div className="space-y-2 pt-3 border-t border-[var(--bc-border)]">
              <h3 className="text-[12px] font-semibold">Multiplicadores de complejidad</h3>
              <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                {(['low', 'medium', 'high', 'complex'] as const).map((lvl) => (
                  <label key={lvl} className="flex items-center justify-between gap-2">
                    <span className="text-[var(--bc-text-secondary)]">{COMPLEXITY_LABELS[lvl]}</span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.05}
                      value={rates.complexityMultipliers[lvl]}
                      onChange={(e) =>
                        updateRate('complexityMultipliers', {
                          ...rates.complexityMultipliers,
                          [lvl]: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-16 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right tabular-nums"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <RateInput label="Descuento (%)" value={rates.discountPercent} onChange={(v) => updateRate('discountPercent', Math.min(100, v))} />
                <RateInput label="Impuesto (%)" value={rates.taxPercent} onChange={(v) => updateRate('taxPercent', v)} />
              </div>
            </div>
          </div>

          {/* Right: Live breakdown & manual adjustments */}
          <div className="lg:col-span-7 p-5 space-y-5 flex flex-col">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
              <div className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                <p className="text-[var(--bc-text-muted)] text-[11px]">Duración</p>
                <p className="font-mono-tabular font-semibold text-[15px] mt-0.5">
                  {result.metrics.durationMinutes.toFixed(2)}m
                </p>
              </div>
              <div className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                <p className="text-[var(--bc-text-muted)] text-[11px]">Clips / Pistas</p>
                <p className="font-mono-tabular font-semibold text-[15px] mt-0.5">
                  {result.metrics.totalClips} / {result.metrics.trackCount}
                </p>
              </div>
              <div className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                <p className="text-[var(--bc-text-muted)] text-[11px]">Efectos / Trans.</p>
                <p className="font-mono-tabular font-semibold text-[15px] mt-0.5">
                  {result.metrics.totalEffects} / {result.metrics.totalTransitions}
                </p>
              </div>
              <div className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
                <p className="text-[var(--bc-text-muted)] text-[11px]">Complejidad</p>
                <p className="font-semibold text-[15px] mt-0.5">
                  {COMPLEXITY_LABELS[result.metrics.complexityLevel]} ({result.complexityMultiplier}×)
                </p>
              </div>
            </div>

            <div className="border border-[var(--bc-border)] rounded-md overflow-hidden">
              <table className="w-full text-[12px]">
                <thead className="bg-[var(--bc-bg-elevated)] text-[var(--bc-text-secondary)]">
                  <tr>
                    <th className="text-left font-medium px-3 py-2">Concepto</th>
                    <th className="text-right font-medium px-3 py-2">Cant.</th>
                    <th className="text-right font-medium px-3 py-2">Tarifa</th>
                    <th className="text-right font-medium px-3 py-2">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--bc-border-subtle)]">
                  {result.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="px-3 py-2">
                        <div className="font-medium">{line.label}</div>
                        <div className="text-[11px] text-[var(--bc-text-muted)]">{line.detail}</div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono-tabular">{line.quantityLabel}</td>
                      <td className="px-3 py-2 text-right font-mono-tabular text-[var(--bc-text-secondary)]">
                        {formatCurrency(line.unitRate, rates.currency)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono-tabular font-medium">
                        {formatCurrency(line.subtotal, rates.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Manual adjustments */}
            <div className="space-y-2">
              <h3 className="text-[12px] font-semibold">Ajustes manuales</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={adjLabel}
                  onChange={(e) => setAdjLabel(e.target.value)}
                  placeholder="Ej. Urgencia, licencias, revisiones…"
                  className="flex-1 min-w-[180px] h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
                />
                <input
                  type="number"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(Number(e.target.value) || 0)}
                  placeholder="Importe"
                  className="w-28 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right text-[12px] tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddAdjustment}
                  className="flex items-center gap-1 h-8 px-3 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[12px] font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>
              {adjustments.map((adj) => (
                <div
                  key={adj.id}
                  className="flex items-center justify-between text-[12px] px-3 py-1.5 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border-subtle)]"
                >
                  <span>{adj.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular">
                      {formatCurrency(adj.amount, rates.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAdjustments((prev) => prev.filter((a) => a.id !== adj.id))}
                      className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-auto pt-4 border-t border-[var(--bc-border)] space-y-1.5 text-[12.5px]">
              <div className="flex justify-between text-[var(--bc-text-secondary)]">
                <span>Subtotal base</span>
                <span className="font-mono-tabular">{formatCurrency(result.baseSubtotal, rates.currency)}</span>
              </div>
              <div className="flex justify-between text-[var(--bc-text-secondary)]">
                <span>Recargo por complejidad ({result.complexityMultiplier}×)</span>
                <span className="font-mono-tabular">{formatCurrency(result.complexitySurcharge, rates.currency)}</span>
              </div>
              {result.manualAdjustmentsTotal !== 0 && (
                <div className="flex justify-between text-[var(--bc-text-secondary)]">
                  <span>Ajustes manuales</span>
                  <span className="font-mono-tabular">{formatCurrency(result.manualAdjustmentsTotal, rates.currency)}</span>
                </div>
              )}
              {result.discountAmount > 0 && (
                <div className="flex justify-between text-[var(--bc-text-secondary)]">
                  <span>Descuento ({rates.discountPercent}%)</span>
                  <span className="font-mono-tabular">-{formatCurrency(result.discountAmount, rates.currency)}</span>
                </div>
              )}
              {result.taxAmount > 0 && (
                <div className="flex justify-between text-[var(--bc-text-secondary)]">
                  <span>Impuestos ({rates.taxPercent}%)</span>
                  <span className="font-mono-tabular">{formatCurrency(result.taxAmount, rates.currency)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-[var(--bc-border)] text-[16px] font-display font-semibold">
                <span>Total estimado</span>
                <span className="font-mono-tabular" style={{ color: 'var(--bc-accent)' }}>
                  {formatCurrency(result.total, rates.currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
