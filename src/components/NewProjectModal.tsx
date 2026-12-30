import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_FRAME_RATE,
  FRAME_RATE_PRESETS,
  RESOLUTION_PRESETS,
} from '../core/project/defaults';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';

export function NewProjectModal() {
  const open = useEditorStore((s) => s.newProjectModalOpen);
  const setOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const createProject = useEditorStore((s) => s.createProject);
  const isDirty = useEditorStore((s) => s.isDirty);
  const defaultDir = usePreferencesStore((s) => s.preferences.defaultProjectDirectoryLabel);
  const defaultSampleRate = usePreferencesStore((s) => s.preferences.defaultAudioSampleRate);

  const [name, setName] = useState('Nuevo proyecto');
  const [storageLocation, setStorageLocation] = useState(defaultDir);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [resolutionId, setResolutionId] = useState(RESOLUTION_PRESETS[0].id);
  const [customWidth, setCustomWidth] = useState(1920);
  const [customHeight, setCustomHeight] = useState(1080);
  const [useCustomRes, setUseCustomRes] = useState(false);
  const [frameRateLabel, setFrameRateLabel] = useState(DEFAULT_FRAME_RATE.label);
  const [sampleRate, setSampleRate] = useState<44100 | 48000 | 96000>(defaultSampleRate);

  if (!open) return null;

  const handleAspectChange = (ar: string) => {
    setAspectRatio(ar);
    const preset = ASPECT_RATIO_PRESETS.find((p) => p.id === ar);
    if (preset) {
      setCustomWidth(preset.width);
      setCustomHeight(preset.height);
      const match = RESOLUTION_PRESETS.find(
        (r) => r.resolution.width === preset.width && r.resolution.height === preset.height
      );
      if (match) {
        setResolutionId(match.id);
        setUseCustomRes(false);
      } else {
        setUseCustomRes(true);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const resPreset = RESOLUTION_PRESETS.find((r) => r.id === resolutionId);
    const resolution = useCustomRes
      ? {
          width: Math.max(128, Math.min(7680, Math.round(customWidth) || 1920)),
          height: Math.max(128, Math.min(4320, Math.round(customHeight) || 1080)),
        }
      : (resPreset?.resolution ?? { width: 1920, height: 1080 });
    const fr = FRAME_RATE_PRESETS.find((f) => f.label === frameRateLabel) ?? DEFAULT_FRAME_RATE;

    createProject({
      name: name.trim() || 'Proyecto sin título',
      storageLocation: storageLocation.trim(),
      resolution,
      frameRate: fr,
      aspectRatioLabel: aspectRatio,
      audioSampleRate: sampleRate,
    });
    setName('Nuevo proyecto');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-lg bg-[var(--bc-bg-panel)] border border-[var(--bc-border-strong)] rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--bc-border)]">
          <h2 id="new-project-title" className="font-display text-[15px] font-semibold">
            Crear nuevo proyecto
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {isDirty && (
            <p className="text-[12px] text-[var(--bc-warn-text)] bg-[var(--bc-warn-bg)] border border-[var(--bc-warn-border)] rounded px-3 py-2">
              El proyecto actual tiene cambios sin guardar. Guarda antes si deseas conservarlos.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-[12px] font-medium text-[var(--bc-text-secondary)]">
                Nombre del proyecto
              </span>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mi secuencia"
                className="w-full h-9 px-3 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] focus:border-[var(--bc-accent)] focus:outline-none"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-[12px] font-medium text-[var(--bc-text-secondary)]">
                Ubicación de referencia (opcional)
              </span>
              <input
                type="text"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder="Ej. D:\\Proyectos\\Cliente_01 (al guardar elegirás la ruta exacta .bcut)"
                className="w-full h-9 px-3 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12.5px] focus:border-[var(--bc-accent)] focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="block text-[12px] font-medium text-[var(--bc-text-secondary)]">
              Relación de aspecto
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_RATIO_PRESETS.map((ar) => (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => handleAspectChange(ar.id)}
                  className={`h-8 px-2.5 rounded text-[12px] font-medium border transition-colors ${
                    aspectRatio === ar.id
                      ? 'text-white border-transparent'
                      : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)]'
                  }`}
                  style={aspectRatio === ar.id ? { backgroundColor: 'var(--bc-accent)' } : undefined}
                >
                  {ar.id}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[var(--bc-text-secondary)]">
                Resolución
              </span>
              <button
                type="button"
                onClick={() => setUseCustomRes((v) => !v)}
                className="text-[11.5px] font-medium hover:underline"
                style={{ color: 'var(--bc-accent)' }}
              >
                {useCustomRes ? 'Usar ajuste predefinido' : 'Personalizar'}
              </button>
            </div>
            {useCustomRes ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--bc-text-muted)]">Ancho (px)</span>
                  <input
                    type="number"
                    min={128}
                    max={7680}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value))}
                    className="w-full h-9 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--bc-text-muted)]">Alto (px)</span>
                  <input
                    type="number"
                    min={128}
                    max={4320}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value))}
                    className="w-full h-9 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] tabular-nums"
                  />
                </label>
              </div>
            ) : (
              <select
                value={resolutionId}
                onChange={(e) => {
                  setResolutionId(e.target.value);
                  const preset = RESOLUTION_PRESETS.find((r) => r.id === e.target.value);
                  if (preset) setAspectRatio(preset.aspectRatio);
                }}
                className="w-full h-9 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] focus:border-[var(--bc-accent)] focus:outline-none"
              >
                {RESOLUTION_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="block text-[12px] font-medium text-[var(--bc-text-secondary)]">
                Frecuencia (FPS)
              </span>
              <select
                value={frameRateLabel}
                onChange={(e) => setFrameRateLabel(e.target.value)}
                className="w-full h-9 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] tabular-nums focus:border-[var(--bc-accent)] focus:outline-none"
              >
                {FRAME_RATE_PRESETS.map((fr) => (
                  <option key={fr.label} value={fr.label}>
                    {fr.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="block text-[12px] font-medium text-[var(--bc-text-secondary)]">
                Audio (frecuencia)
              </span>
              <select
                value={sampleRate}
                onChange={(e) => setSampleRate(Number(e.target.value) as 44100 | 48000 | 96000)}
                className="w-full h-9 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-strong)] text-[13px] tabular-nums focus:border-[var(--bc-accent)] focus:outline-none"
              >
                <option value={44100}>44.1 kHz</option>
                <option value={48000}>48 kHz</option>
                <option value={96000}>96 kHz</option>
              </select>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--bc-border)]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-8 px-3.5 rounded text-[12.5px] font-medium text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-8 px-4 rounded text-[12.5px] font-medium text-white"
              style={{ backgroundColor: 'var(--bc-accent)' }}
            >
              Crear proyecto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
