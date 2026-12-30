import { Activity, Plus, Trash2 } from 'lucide-react';
import { sampleAudioParamAtTime } from '../../engines/audio/AudioAnalyzer';
import { ticksToSeconds } from '../../core/timeline/timebase';
import { useEditorStore } from '../../stores/editorStore';
import type {
  AudioReactiveBinding,
  AudioReactiveCurve,
  AudioReactiveParam,
  AudioReactiveTarget,
  TimelineItem,
} from '../../types/timeline';

const PARAM_OPTIONS: ReadonlyArray<{ id: AudioReactiveParam; label: string }> = [
  { id: 'bass', label: 'Graves (Bass)' },
  { id: 'mid', label: 'Medios (Mid)' },
  { id: 'treble', label: 'Agudos (Treble)' },
  { id: 'volume', label: 'Volumen RMS' },
  { id: 'energy', label: 'Energía espectral' },
  { id: 'transient', label: 'Transitorios (Ataques)' },
  { id: 'beatPulse', label: 'Pulso de Beat' },
];

const TARGET_OPTIONS: ReadonlyArray<{ id: AudioReactiveTarget; label: string }> = [
  { id: 'scale', label: 'Escala' },
  { id: 'y', label: 'Posición vertical (Y)' },
  { id: 'x', label: 'Posición horizontal (X)' },
  { id: 'rotation', label: 'Rotación (°)' },
  { id: 'opacity', label: 'Opacidad' },
  { id: 'blur', label: 'Desenfoque' },
  { id: 'brightness', label: 'Brillo' },
  { id: 'hueShift', label: 'Cambio de matiz' },
  { id: 'stretchSkew', label: 'Inclinación / Stretch' },
];

export function AudioReactiveSection({ clip }: { clip: TimelineItem }) {
  const project = useEditorStore((s) => s.project);
  const audioAnalyses = useEditorStore((s) => s.audioAnalyses);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const analyzeAudioMedia = useEditorStore((s) => s.analyzeAudioMedia);
  const addAudioReactiveBinding = useEditorStore((s) => s.addAudioReactiveBinding);
  const updateAudioReactiveBinding = useEditorStore((s) => s.updateAudioReactiveBinding);
  const removeAudioReactiveBinding = useEditorStore((s) => s.removeAudioReactiveBinding);
  const updateClip = useEditorStore((s) => s.updateClip);

  const audioSources = project.media.filter((m) => m.type === 'audio' || m.type === 'video');
  const bindings = clip.audioReactive?.bindings ?? [];
  const enabled = clip.audioReactive?.enabled ?? false;

  const ensureAnalyzed = async (mediaId: string) => {
    if (mediaId === 'any') {
      const first = audioSources[0];
      if (first) await analyzeAudioMedia(first.id);
    } else {
      await analyzeAudioMedia(mediaId);
    }
  };

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              const on = e.target.checked;
              updateClip(clip.id, {
                audioReactive: {
                  enabled: on,
                  bindings,
                },
              });
              if (on && audioSources[0]) {
                void analyzeAudioMedia(audioSources[0].id);
              }
            }}
          />
          <span className="font-medium text-[var(--bc-text-primary)]">
            Activar reacción al audio
          </span>
        </label>

        <button
          type="button"
          onClick={() => {
            addAudioReactiveBinding(clip.id);
            if (audioSources[0]) void analyzeAudioMedia(audioSources[0].id);
          }}
          className="h-6 px-2 rounded bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-[11px] font-semibold flex items-center gap-1"
        >
          <Plus className="w-3 h-3" />
          <span>Enlace</span>
        </button>
      </div>

      {bindings.length === 0 ? (
        <p className="text-[11px] text-[var(--bc-text-muted)]">
          Conecta graves, agudos o beats de cualquier pista para animar automáticamente escala, posición, brillo o giro.
        </p>
      ) : (
        <div className="space-y-2">
          {bindings.map((b: AudioReactiveBinding) => {
            const targetId = b.audioMediaId === 'any' ? audioSources[0]?.id : b.audioMediaId;
            const analysis = targetId ? audioAnalyses.get(targetId) : undefined;
            const meterVal = analysis
              ? sampleAudioParamAtTime(analysis, ticksToSeconds(playheadTicks), b.parameter)
              : 0;

            return (
              <div
                key={b.id}
                className="p-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] space-y-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={b.enabled}
                      onChange={(e) =>
                        updateAudioReactiveBinding(clip.id, b.id, { enabled: e.target.checked })
                      }
                    />
                    <Activity className="w-3.5 h-3.5 text-[var(--bc-accent)]" />
                    <span className="font-medium text-[11px]">
                      {PARAM_OPTIONS.find((p) => p.id === b.parameter)?.label} →{' '}
                      {TARGET_OPTIONS.find((t) => t.id === b.target)?.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAudioReactiveBinding(clip.id, b.id)}
                    className="text-rose-400 hover:opacity-80"
                    aria-label="Eliminar enlace"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Live Audio Meter */}
                <div className="h-1.5 rounded-full bg-[var(--bc-bg-input)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--bc-accent)] transition-all duration-75"
                    style={{ width: `${Math.min(100, Math.round(meterVal * 100))}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <select
                    value={b.audioMediaId}
                    onChange={(e) => {
                      updateAudioReactiveBinding(clip.id, b.id, { audioMediaId: e.target.value });
                      void ensureAnalyzed(e.target.value);
                    }}
                    className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] col-span-2"
                  >
                    <option value="any">Cualquier pista activa</option>
                    {audioSources.map((m) => (
                      <option key={m.id} value={m.id}>{m.displayName}</option>
                    ))}
                  </select>

                  <select
                    value={b.parameter}
                    onChange={(e) =>
                      updateAudioReactiveBinding(clip.id, b.id, {
                        parameter: e.target.value as AudioReactiveParam,
                      })
                    }
                    className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    {PARAM_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>

                  <select
                    value={b.target}
                    onChange={(e) =>
                      updateAudioReactiveBinding(clip.id, b.id, {
                        target: e.target.value as AudioReactiveTarget,
                      })
                    }
                    className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    {TARGET_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10.5px] tabular-nums">
                  <label className="space-y-0.5">
                    <span className="text-[var(--bc-text-muted)]">Intensidad ({b.intensity.toFixed(2)})</span>
                    <input
                      type="range"
                      min={-1.5}
                      max={2}
                      step={0.05}
                      value={b.intensity}
                      onChange={(e) =>
                        updateAudioReactiveBinding(clip.id, b.id, { intensity: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--bc-accent)]"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[var(--bc-text-muted)]">Sensibilidad ({b.sensitivity.toFixed(2)})</span>
                    <input
                      type="range"
                      min={0.2}
                      max={3}
                      step={0.05}
                      value={b.sensitivity}
                      onChange={(e) =>
                        updateAudioReactiveBinding(clip.id, b.id, { sensitivity: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--bc-accent)]"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[var(--bc-text-muted)]">Suavizado ({Math.round(b.smoothing * 100)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={0.9}
                      step={0.05}
                      value={b.smoothing}
                      onChange={(e) =>
                        updateAudioReactiveBinding(clip.id, b.id, { smoothing: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--bc-accent)]"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[var(--bc-text-muted)]">Curva</span>
                    <select
                      value={b.curve}
                      onChange={(e) =>
                        updateAudioReactiveBinding(clip.id, b.id, { curve: e.target.value as AudioReactiveCurve })
                      }
                      className="w-full h-6 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    >
                      <option value="linear">Lineal</option>
                      <option value="ease-in">Ease In</option>
                      <option value="ease-out">Ease Out</option>
                      <option value="exponential">Exponencial</option>
                      <option value="threshold">Umbral (Solo golpes)</option>
                    </select>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
