import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { createId } from '../../core/utils/id';
import {
  exportPresetsToJson,
  getAllEffectPresets,
  importPresetsFromJson,
  loadCustomEffectPresets,
  saveCustomEffectPresets,
  type EffectChainPreset,
} from '../../engines/effects/EffectPresets';
import { getCatalogItem } from '../../engines/effects/EffectsEngine';
import type { ClipMask, EffectInstance } from '../../types/timeline';

interface EffectsStackSectionProps {
  title?: string;
  effects: ReadonlyArray<EffectInstance>;
  masks?: ReadonlyArray<ClipMask>;
  onChangeEffects: (next: ReadonlyArray<EffectInstance>) => void;
  onAssignMaskEffect?: (maskId: string, targetEffectId: string | 'clip') => void;
  bypassed?: boolean;
  onToggleBypass?: () => void;
}

export function EffectsStackSection({
  title = 'Pila de efectos',
  effects,
  masks,
  onChangeEffects,
  onAssignMaskEffect,
  bypassed = false,
  onToggleBypass,
}: EffectsStackSectionProps) {
  const [presets, setPresets] = useState<EffectChainPreset[]>(() => getAllEffectPresets());
  const [presetName, setPresetName] = useState('');

  const moveEffect = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= effects.length) return;
    const copy = [...effects];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    onChangeEffects(copy);
  };

  const duplicateEffect = (fx: EffectInstance) => {
    onChangeEffects([
      ...effects,
      { ...fx, id: createId('fx'), parameters: { ...fx.parameters } },
    ]);
  };

  const removeEffect = (fxId: string) => {
    onChangeEffects(effects.filter((e) => e.id !== fxId));
  };

  const toggleEffect = (fxId: string) => {
    onChangeEffects(
      effects.map((e) => (e.id === fxId ? { ...e, enabled: !e.enabled } : e))
    );
  };

  const updateParam = (fxId: string, key: string, val: number | string | boolean) => {
    onChangeEffects(
      effects.map((e) =>
        e.id === fxId ? { ...e, parameters: { ...e.parameters, [key]: val } } : e
      )
    );
  };

  const handleSavePreset = () => {
    if (effects.length === 0) return;
    const custom = loadCustomEffectPresets();
    const newPreset: EffectChainPreset = {
      id: createId('preset'),
      name: presetName.trim() || `Cadena (${effects.length} fx)`,
      category: 'Personalizado',
      description: `${effects.length} efectos combinados`,
      builtin: false,
      effects: effects.map((e) => ({
        effectId: e.effectId,
        enabled: e.enabled,
        parameters: { ...e.parameters },
      })),
    };
    const nextCustom = [newPreset, ...custom];
    saveCustomEffectPresets(nextCustom);
    setPresets(getAllEffectPresets());
    setPresetName('');
  };

  const handleApplyPreset = (preset: EffectChainPreset) => {
    const created: EffectInstance[] = preset.effects.map((e) => ({
      id: createId('fx'),
      effectId: e.effectId,
      enabled: e.enabled,
      parameters: { ...e.parameters },
    }));
    onChangeEffects([...effects, ...created]);
  };

  const handleExportPresets = () => {
    const custom = loadCustomEffectPresets();
    const json = exportPresetsToJson(custom.length > 0 ? custom : presets);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'breathecut_presets.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPresets = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const imported = importPresetsFromJson(text);
    if (imported.length > 0) {
      const custom = loadCustomEffectPresets();
      saveCustomEffectPresets([...imported, ...custom]);
      setPresets(getAllEffectPresets());
    }
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[var(--bc-text-primary)]">{title}</span>
        {onToggleBypass && (
          <button
            type="button"
            onClick={onToggleBypass}
            className={`h-6 px-2 rounded border text-[10.5px] font-medium flex items-center gap-1 ${
              bypassed
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-[var(--bc-border)] bg-[var(--bc-bg-input)] text-[var(--bc-text-muted)]'
            }`}
            title="Alternar comparativa Original vs Con Efectos (A/B)"
          >
            {bypassed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            <span>{bypassed ? 'Original (Bypass)' : 'Comparar A/B'}</span>
          </button>
        )}
      </div>

      {/* Preset Quick Bar */}
      <div className="flex items-center gap-1.5">
        <select
          defaultValue=""
          onChange={(e) => {
            const p = presets.find((x) => x.id === e.target.value);
            if (p) handleApplyPreset(p);
            e.target.value = '';
          }}
          className="flex-1 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
        >
          <option value="">+ Aplicar cadena preset...</option>
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.effects.length} fx)
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleExportPresets}
          title="Exportar presets JSON"
          className="w-7 h-7 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)] flex items-center justify-center"
        >
          <Download className="w-3 h-3" />
        </button>
        <label
          title="Importar presets JSON"
          className="w-7 h-7 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)] flex items-center justify-center cursor-pointer"
        >
          <Upload className="w-3 h-3" />
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleImportPresets(e.target.files?.[0])}
          />
        </label>
      </div>

      {/* Active Effects List */}
      {effects.length === 0 ? (
        <div className="p-3 rounded-lg border border-dashed border-[var(--bc-border)] text-[11px] text-[var(--bc-text-muted)] text-center">
          Sin efectos aplicados en esta pila. Añádelos desde el panel izquierdo o aplica un preset.
        </div>
      ) : (
        <div className="space-y-2">
          {effects.map((fx, idx) => {
            const meta = getCatalogItem(fx.effectId);
            return (
              <div
                key={fx.id}
                className="p-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] space-y-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fx.enabled}
                      onChange={() => toggleEffect(fx.id)}
                    />
                    <span className="font-medium truncate text-[var(--bc-text-primary)]">
                      {meta?.name ?? fx.effectId}
                    </span>
                  </label>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveEffect(idx, -1)}
                      className="w-6 h-6 rounded hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
                      aria-label="Subir efecto"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveEffect(idx, 1)}
                      className="w-6 h-6 rounded hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
                      aria-label="Bajar efecto"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateEffect(fx)}
                      className="w-6 h-6 rounded hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
                      aria-label="Duplicar efecto"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeEffect(fx.id)}
                      className="w-6 h-6 rounded hover:bg-[var(--bc-bg-hover)] text-rose-400 flex items-center justify-center"
                      aria-label="Eliminar efecto"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Effect-scoped mask assignment if clip has masks */}
                {masks && masks.length > 0 && onAssignMaskEffect && (
                  <select
                    value={masks.find((m) => m.targetEffectId === fx.id)?.id ?? ''}
                    onChange={(e) => {
                      const prevLinked = masks.find((m) => m.targetEffectId === fx.id);
                      if (prevLinked) onAssignMaskEffect(prevLinked.id, 'clip');
                      if (e.target.value) onAssignMaskEffect(e.target.value, fx.id);
                    }}
                    className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10.5px]"
                  >
                    <option value="">Sin máscara aislada (efecto completo)</option>
                    {masks.map((m) => (
                      <option key={m.id} value={m.id}>
                        Limitar a máscara: {m.name}
                      </option>
                    ))}
                  </select>
                )}

                {/* Parameters */}
                {meta && meta.params.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-[var(--bc-border-subtle)]">
                    {meta.params.map((p) => {
                      const raw = fx.parameters[p.key] ?? p.defaultValue;
                      if (p.type === 'range') {
                        const num = Number(raw);
                        return (
                          <label key={p.key} className="block space-y-0.5 text-[10.5px]">
                            <div className="flex justify-between text-[var(--bc-text-muted)] tabular-nums">
                              <span>{p.label}</span>
                              <span>
                                {num.toFixed((p.step ?? 1) < 1 ? 2 : 0)}
                                {p.unit ?? ''}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={p.min ?? 0}
                              max={p.max ?? 1}
                              step={p.step ?? 0.05}
                              value={num}
                              onChange={(e) => updateParam(fx.id, p.key, Number(e.target.value))}
                              className="w-full accent-[var(--bc-accent)]"
                            />
                          </label>
                        );
                      }
                      if (p.type === 'boolean') {
                        return (
                          <label key={p.key} className="flex items-center justify-between text-[10.5px] cursor-pointer">
                            <span className="text-[var(--bc-text-muted)]">{p.label}</span>
                            <input
                              type="checkbox"
                              checked={Boolean(raw)}
                              onChange={(e) => updateParam(fx.id, p.key, e.target.checked)}
                            />
                          </label>
                        );
                      }
                      if (p.type === 'color') {
                        return (
                          <label key={p.key} className="flex items-center justify-between text-[10.5px]">
                            <span className="text-[var(--bc-text-muted)]">{p.label}</span>
                            <input
                              type="color"
                              value={String(raw)}
                              onChange={(e) => updateParam(fx.id, p.key, e.target.value)}
                              className="w-7 h-5 rounded bg-transparent cursor-pointer"
                            />
                          </label>
                        );
                      }
                      if (p.type === 'select' && p.options) {
                        return (
                          <label key={p.key} className="block space-y-0.5 text-[10.5px]">
                            <span className="text-[var(--bc-text-muted)]">{p.label}</span>
                            <select
                              value={String(raw)}
                              onChange={(e) => updateParam(fx.id, p.key, e.target.value)}
                              className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                            >
                              {p.options.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          </label>
                        );
                      }
                      return (
                        <label key={p.key} className="block space-y-0.5 text-[10.5px]">
                          <span className="text-[var(--bc-text-muted)]">{p.label}</span>
                          <input
                            type="text"
                            value={String(raw)}
                            onChange={(e) => updateParam(fx.id, p.key, e.target.value)}
                            className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                          />
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Nombre nuevo preset..."
              className="flex-1 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              className="h-7 px-2.5 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)] text-[11px] font-medium flex items-center gap-1"
            >
              <Save className="w-3 h-3" />
              <span>Guardar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
