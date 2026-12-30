import { useState } from 'react';
import { Clock, Play, Repeat, Sliders, X } from 'lucide-react';
import { computeTimelineDurationTicks } from '../../core/timeline/operations';
import { secondsToTicks, ticksToSeconds } from '../../core/timeline/timebase';
import { useEditorStore } from '../../stores/editorStore';
import type { MotionAnimationConfig, TimelineItem, TransitionCurve } from '../../types/timeline';

export function AnimationSequencerModal() {
  const open = useEditorStore((s) => s.sequencerModalOpen);
  const setOpen = useEditorStore((s) => s.setSequencerModalOpen);
  const timeline = useEditorStore((s) => s.getActiveTimeline());
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const selectClip = useEditorStore((s) => s.selectClip);
  const updateClip = useEditorStore((s) => s.updateClip);
  const togglePlay = useEditorStore((s) => s.togglePlayPause);
  const isPlaying = useEditorStore((s) => s.isPlaying);

  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

  if (!open) return null;

  const animatedItems = timeline.items.filter(
    (item) =>
      item.animations.length > 0 ||
      Boolean(item.motionAnimations?.in?.enabled) ||
      Boolean(item.motionAnimations?.out?.enabled) ||
      Boolean(item.motionAnimations?.loop?.enabled) ||
      item.transitions.length > 0 ||
      (item.type === 'text' && item.textAnimation?.mode && item.textAnimation.mode !== 'none')
  );

  const totalSec = Math.max(8, ticksToSeconds(computeTimelineDurationTicks(timeline)));
  const selectedItem = timeline.items.find((i) => i.id === selectedRowId) ?? animatedItems[0] ?? null;

  const updateMotionSlot = (
    item: TimelineItem,
    slot: 'in' | 'out' | 'loop',
    patch: Partial<MotionAnimationConfig>
  ) => {
    const prev = item.motionAnimations ?? {};
    const existing = prev[slot] ?? {
      enabled: true,
      preset: 'fade' as const,
      durationSec: slot === 'loop' ? 2 : 0.65,
      delaySec: 0,
      intensity: 1,
      direction: 'up' as const,
      curve: 'ease-out' as const,
    };
    updateClip(
      item.id,
      {
        motionAnimations: {
          ...prev,
          [slot]: { ...existing, ...patch },
        },
      },
      'Ajustar sincronización de animación'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl h-[84vh] flex flex-col rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--bc-border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-[var(--bc-accent)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--bc-text-primary)]">
                Secuenciador Visual de Animaciones
              </h2>
              <p className="text-[11px] text-[var(--bc-text-muted)]">
                Visualiza y coordina inicios, duraciones, retrasos, bucles y curvas de todos los elementos animados.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="h-8 px-3 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-xs font-medium flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-8 h-8 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Sequencer Tracks */}
          <div className="lg:col-span-8 border-r border-[var(--bc-border-subtle)] overflow-y-auto p-4 space-y-2.5">
            {/* Playhead Scrubber */}
            <div className="flex items-center gap-3 pb-2 border-b border-[var(--bc-border-subtle)]">
              <span className="text-[11px] font-mono tabular-nums text-[var(--bc-text-muted)] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {ticksToSeconds(playheadTicks).toFixed(2)}s / {totalSec.toFixed(1)}s
              </span>
              <input
                type="range"
                min={0}
                max={secondsToTicks(totalSec)}
                value={playheadTicks}
                onChange={(e) => setPlayheadTicks(Number(e.target.value))}
                className="flex-1 accent-[var(--bc-accent)]"
              />
            </div>

            {animatedItems.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-[var(--bc-border)] text-center text-xs text-[var(--bc-text-muted)]">
                Aún no hay elementos con animaciones o keyframes activos en la línea de tiempo. Añade una animación o keyframe desde el Inspector.
              </div>
            ) : (
              animatedItems.map((item) => {
                const startSec = ticksToSeconds(item.startTicks);
                const durSec = ticksToSeconds(item.durationTicks);
                const leftPct = Math.max(0, Math.min(95, (startSec / totalSec) * 100));
                const widthPct = Math.max(4, Math.min(100 - leftPct, (durSec / totalSec) * 100));
                const isSelected = selectedItem?.id === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedRowId(item.id);
                      selectClip(item.id, false);
                    }}
                    className={`p-2.5 rounded-xl border cursor-pointer space-y-2 transition-colors ${
                      isSelected
                        ? 'bg-[var(--bc-accent-soft)] border-[var(--bc-accent)]'
                        : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)] hover:border-[var(--bc-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--bc-text-primary)] truncate">
                        {item.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--bc-text-muted)]">
                        {startSec.toFixed(2)}s – {(startSec + durSec).toFixed(2)}s · {item.animations.length} pistas KF
                      </span>
                    </div>

                    {/* Visual Sequencer Bar with Keyframe Diamonds */}
                    <div className="relative h-6 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border-subtle)] overflow-hidden">
                      <div
                        className="absolute top-1 bottom-1 rounded bg-[var(--bc-accent)]/35 border border-[var(--bc-accent)]"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                      {item.animations.flatMap((tr) =>
                        tr.keyframes.map((kf) => {
                          const absSec = startSec + ticksToSeconds(kf.timeTicks);
                          const xPct = Math.max(0, Math.min(99, (absSec / totalSec) * 100));
                          return (
                            <span
                              key={kf.id}
                              title={`${tr.property} = ${kf.value}`}
                              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-amber-400 border border-black"
                              style={{ left: `${xPct}%` }}
                            />
                          );
                        })
                      )}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-rose-500 pointer-events-none"
                        style={{ left: `${Math.min(100, (ticksToSeconds(playheadTicks) / totalSec) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Selected Item Timing & Loop Inspector */}
          <aside className="lg:col-span-4 overflow-y-auto p-4 space-y-4 text-xs bg-[var(--bc-bg-panel)]">
            <h3 className="font-semibold text-[var(--bc-text-primary)]">
              Ajuste fino de sincronización
            </h3>

            {!selectedItem ? (
              <p className="text-[var(--bc-text-muted)]">
                Selecciona una fila del secuenciador para modificar sus tiempos, retrasos, bucles y curvas.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="font-semibold text-[var(--bc-accent)]">{selectedItem.name}</div>

                <div className="grid grid-cols-2 gap-2 tabular-nums">
                  <label className="space-y-1">
                    <span className="text-[var(--bc-text-muted)]">Inicio (s)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={ticksToSeconds(selectedItem.startTicks).toFixed(2)}
                      onChange={(e) =>
                        updateClip(selectedItem.id, {
                          startTicks: secondsToTicks(Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--bc-text-muted)]">Duración (s)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0.2}
                      value={ticksToSeconds(selectedItem.durationTicks).toFixed(2)}
                      onChange={(e) =>
                        updateClip(selectedItem.id, {
                          durationTicks: secondsToTicks(Math.max(0.2, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                    />
                  </label>
                </div>

                {(['in', 'out', 'loop'] as const).map((slot) => {
                  const cfg = selectedItem.motionAnimations?.[slot];
                  const title =
                    slot === 'in' ? 'Animación de entrada' : slot === 'out' ? 'Animación de salida' : 'Bucle continuo';
                  return (
                    <div
                      key={slot}
                      className="p-3 rounded-xl bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] space-y-2"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>{title}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(cfg?.enabled)}
                          onChange={(e) => updateMotionSlot(selectedItem, slot, { enabled: e.target.checked })}
                        />
                      </div>

                      {cfg?.enabled && (
                        <div className="space-y-2 text-[11px] tabular-nums">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="space-y-0.5">
                              <span className="text-[var(--bc-text-muted)]">Duración (s)</span>
                              <input
                                type="number"
                                step={0.05}
                                min={0.1}
                                value={cfg.durationSec}
                                onChange={(e) =>
                                  updateMotionSlot(selectedItem, slot, { durationSec: Math.max(0.1, Number(e.target.value)) })
                                }
                                className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                              />
                            </label>
                            <label className="space-y-0.5">
                              <span className="text-[var(--bc-text-muted)]">Retraso (s)</span>
                              <input
                                type="number"
                                step={0.05}
                                min={0}
                                value={cfg.delaySec}
                                onChange={(e) =>
                                  updateMotionSlot(selectedItem, slot, { delaySec: Math.max(0, Number(e.target.value)) })
                                }
                                className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                              />
                            </label>
                          </div>

                          <label className="block space-y-0.5">
                            <span className="text-[var(--bc-text-muted)]">Curva de interpolación</span>
                            <select
                              value={cfg.curve}
                              onChange={(e) =>
                                updateMotionSlot(selectedItem, slot, { curve: e.target.value as TransitionCurve })
                              }
                              className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                            >
                              <option value="linear">Lineal</option>
                              <option value="ease-in">Ease In</option>
                              <option value="ease-out">Ease Out</option>
                              <option value="ease-in-out">Ease In-Out</option>
                              <option value="smooth">Suave</option>
                              <option value="bounce">Rebote</option>
                              <option value="elastic">Elástico</option>
                              <option value="back">Retroceso (Back)</option>
                            </select>
                          </label>

                          {slot === 'loop' && (
                            <div className="flex items-center justify-between pt-1">
                              <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(cfg.reverse)}
                                  onChange={(e) => updateMotionSlot(selectedItem, slot, { reverse: e.target.checked })}
                                />
                                <Repeat className="w-3 h-3" />
                                <span>Ping-pong (ida y vuelta)</span>
                              </label>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
