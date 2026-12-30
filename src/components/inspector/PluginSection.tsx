import { useState } from 'react';
import { Eye, EyeOff, PackagePlus, Save, Trash2 } from 'lucide-react';
import {
  BUILT_IN_PLUGINS,
  deleteCustomPlugin,
  getCompatiblePlugins,
  loadCustomPlugins,
  saveCustomPlugin,
  type SavedCustomPlugin,
} from '../../engines/plugins/PluginEngine';
import { useEditorStore } from '../../stores/editorStore';
import type { TimelineItem } from '../../types/timeline';
import { createId } from '../../utils/id';

export function PluginSection({ clip }: { clip: TimelineItem }) {
  const applyPluginToClip = useEditorStore((s) => s.applyPluginToClip);
  const updatePluginParameter = useEditorStore((s) => s.updatePluginParameter);
  const togglePluginEnabled = useEditorStore((s) => s.togglePluginEnabled);
  const removePluginFromClip = useEditorStore((s) => s.removePluginFromClip);
  const updateClip = useEditorStore((s) => s.updateClip);
  const notify = useEditorStore((s) => s.notify);

  const [selectedPluginId, setSelectedPluginId] = useState('');
  const [customPlugins, setCustomPlugins] = useState<SavedCustomPlugin[]>(() => loadCustomPlugins());
  const [newName, setNewName] = useState('');

  const compatible = getCompatiblePlugins(clip.type);
  const activePlugins = clip.plugins ?? [];

  const handleSaveAsPlugin = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const saved = saveCustomPlugin({
      id: createId('cplg'),
      name: trimmed,
      description: `Paquete reutilizable creado desde "${clip.name}".`,
      compatibleTypes: [clip.type],
      snapshotEffects: clip.effects.map((fx) => ({ ...fx, parameters: { ...fx.parameters } })),
      snapshotMotion: clip.motionAnimations,
    });
    setCustomPlugins(saved);
    setNewName('');
    notify('info', 'Complemento guardado', `"${trimmed}" está disponible para reutilizar.`);
  };

  return (
    <div className="space-y-2.5 text-[11px]">
      <div className="flex gap-1.5">
        <select
          value={selectedPluginId}
          onChange={(e) => setSelectedPluginId(e.target.value)}
          className="flex-1 min-w-0 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
        >
          <option value="">Elegir complemento compatible…</option>
          {compatible.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.category})
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selectedPluginId}
          onClick={() => {
            if (selectedPluginId) {
              applyPluginToClip(clip.id, selectedPluginId);
              setSelectedPluginId('');
            }
          }}
          className="h-7 px-2.5 rounded disabled:opacity-40 flex items-center gap-1"
          style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
        >
          <PackagePlus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Applied plugins */}
      {activePlugins.map((pl) => {
        const def = BUILT_IN_PLUGINS.find((d) => d.id === pl.pluginId);
        return (
          <div
            key={pl.id}
            className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium truncate">{pl.name}</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePluginEnabled(clip.id, pl.id)}
                  className="text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                >
                  {pl.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => removePluginFromClip(clip.id, pl.id)}
                  className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {def?.params.map((param) => (
              <label key={param.key} className="block space-y-0.5 text-[10.5px] text-[var(--bc-text-muted)]">
                <div className="flex justify-between">
                  <span>{param.label}</span>
                  <span className="tabular-nums">{String(pl.parameters[param.key] ?? param.defaultValue)}</span>
                </div>
                {param.type === 'color' ? (
                  <input
                    type="color"
                    value={String(pl.parameters[param.key] ?? param.defaultValue)}
                    onChange={(e) => updatePluginParameter(clip.id, pl.id, param.key, e.target.value)}
                    className="w-full h-6 rounded border border-[var(--bc-border)]"
                  />
                ) : (
                  <input
                    type="range"
                    min={param.min}
                    max={param.max}
                    step={param.step}
                    value={Number(pl.parameters[param.key] ?? param.defaultValue)}
                    onChange={(e) => updatePluginParameter(clip.id, pl.id, param.key, Number(e.target.value))}
                    className="w-full bc-slider"
                  />
                )}
              </label>
            ))}
          </div>
        );
      })}

      {/* Save current clip setup as custom reusable plugin */}
      <div className="pt-2 border-t border-[var(--bc-border-subtle)] space-y-1.5">
        <span className="text-[10.5px] text-[var(--bc-text-muted)]">Guardar configuración como complemento</span>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre del paquete…"
            className="flex-1 min-w-0 h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
          />
          <button
            type="button"
            disabled={!newName.trim()}
            onClick={handleSaveAsPlugin}
            className="h-6 px-2 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] disabled:opacity-40 flex items-center gap-1"
          >
            <Save className="w-3 h-3" />
          </button>
        </div>
        {customPlugins.filter((p) => p.compatibleTypes.includes(clip.type)).map((cp) => (
          <div
            key={cp.id}
            className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--bc-border-subtle)] bg-[var(--bc-bg-input)]"
          >
            <button
              type="button"
              onClick={() =>
                updateClip(
                  clip.id,
                  {
                    effects: [...clip.effects, ...cp.snapshotEffects.map((fx) => ({ ...fx, id: createId('fx') }))],
                    motionAnimations: cp.snapshotMotion ?? clip.motionAnimations,
                  },
                  `Aplicar ${cp.name}`
                )
              }
              className="text-left truncate hover:underline"
            >
              {cp.name}
            </button>
            <button
              type="button"
              onClick={() => setCustomPlugins(deleteCustomPlugin(cp.id))}
              className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
