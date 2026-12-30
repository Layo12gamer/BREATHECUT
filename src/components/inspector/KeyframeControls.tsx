import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Play,
  Trash2,
} from 'lucide-react';
import { TICKS_PER_SECOND, type Tick } from '../../types/time';
import type { KeyframeInterpolation, KeyframePoint, TimelineItem, TransitionCurve } from '../../types/timeline';
import {
  evaluateCubicBezier,
  evaluateTransitionCurve,
  findKeyframeAt,
  sharedAnimationEngine,
} from '../../engines/animation/AnimationEngine';
import { useEditorStore } from '../../stores/editorStore';
import { HelpButton } from '../help/InteractiveHelp';
import { ToggleSwitch } from './CollapsibleSection';

interface KeyframeButtonProps {
  clip: TimelineItem;
  property: string;
  currentValue: number;
  label: string;
}

export function KeyframeButton({ clip, property, currentValue, label }: KeyframeButtonProps) {
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const upsertClipKeyframe = useEditorStore((s) => s.upsertClipKeyframe);
  const removeClipKeyframe = useEditorStore((s) => s.removeClipKeyframe);
  const localTicks = Math.max(0, Math.min(clip.durationTicks, playheadTicks - clip.startTicks));
  const track = clip.animations.find((t) => t.property === property);
  const kfAtHead = findKeyframeAt(clip, property, localTicks);
  const hasAny = Boolean(track && track.keyframes.length > 0);

  return (
    <button
      type="button"
      onClick={() => {
        if (kfAtHead) removeClipKeyframe(clip.id, property, kfAtHead.id);
        else upsertClipKeyframe(clip.id, property, currentValue);
      }}
      title={
        kfAtHead
          ? `Quitar keyframe de ${label}`
          : hasAny
            ? `Añadir keyframe de ${label} en el cabezal`
            : `Animar ${label} con keyframe`
      }
      className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)] shrink-0 transition-colors"
      style={{
        color: kfAtHead
          ? 'var(--bc-accent-text)'
          : hasAny
            ? 'var(--bc-text-primary)'
            : 'var(--bc-text-muted)',
      }}
    >
      <span className="text-[11px] leading-none">{kfAtHead ? '◆' : '◇'}</span>
    </button>
  );
}

const INTERPOLATION_OPTIONS: ReadonlyArray<{ id: KeyframeInterpolation; label: string }> = [
  { id: 'linear', label: 'Lineal' },
  { id: 'ease-in', label: 'Acelerar (In)' },
  { id: 'ease-out', label: 'Frenar (Out)' },
  { id: 'ease-in-out', label: 'In-Out' },
  { id: 'smooth', label: 'Suave' },
  { id: 'bounce', label: 'Rebote' },
  { id: 'elastic', label: 'Elástico' },
  { id: 'back', label: 'Impulso (Back)' },
  { id: 'bezier', label: 'Bézier libre' },
];

const BEZIER_PRESETS: ReadonlyArray<{ label: string; cp: readonly [number, number, number, number] }> = [
  { label: 'Estándar', cp: [0.42, 0, 0.58, 1] },
  { label: 'Rápido', cp: [0.16, 1, 0.3, 1] },
  { label: 'Suave', cp: [0.65, 0, 0.35, 1] },
  { label: 'Anticipar', cp: [0.34, 1.35, 0.64, 1] },
];

function evalCurveValue(
  interpolation: KeyframeInterpolation,
  t: number,
  bezier: readonly [number, number, number, number]
): number {
  if (interpolation === 'bezier') {
    return evaluateCubicBezier(t, bezier[0], bezier[1], bezier[2], bezier[3]);
  }
  return evaluateTransitionCurve(t, interpolation as TransitionCurve);
}

/** Interactive Curve Editor with SVG graph, draggable P1/P2 Bézier handles, and live motion preview. */
function CurveEditor({
  interpolation,
  bezier,
  onBezierChange,
  onInterpolationChange,
}: {
  interpolation: KeyframeInterpolation;
  bezier: readonly [number, number, number, number];
  onBezierChange: (next: readonly [number, number, number, number]) => void;
  onInterpolationChange: (next: KeyframeInterpolation) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<'p1' | 'p2' | null>(null);
  const [previewPhase, setPreviewPhase] = useState(0);
  const [playingPreview, setPlayingPreview] = useState(true);

  useEffect(() => {
    if (!playingPreview) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const cycle = ((now - start) % 1800) / 1800;
      const t = cycle < 0.78 ? cycle / 0.78 : 1;
      setPreviewPhase(t);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playingPreview, interpolation, bezier]);

  const width = 128;
  const height = 96;
  const padX = 14;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const toSvg = (nx: number, ny: number): [number, number] => [padX + nx * innerW, padY + (1 - ny) * innerH];

  const [x1, y1, x2, y2] = bezier;
  const [sx1, sy1] = toSvg(x1, y1);
  const [sx2, sy2] = toSvg(x2, y2);
  const [p0x, p0y] = toSvg(0, 0);
  const [p3x, p3y] = toSvg(1, 1);

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = evalCurveValue(interpolation, t, bezier);
      const [px, py] = toSvg(t, y);
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [interpolation, bezier]);

  const eased = evalCurveValue(interpolation, previewPhase, bezier);
  const [dotX, dotY] = toSvg(previewPhase, eased);

  const handleMove = (clientX: number, clientY: number) => {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left - padX) / innerW));
    const ny = Math.max(-0.35, Math.min(1.35, 1 - (clientY - rect.top - padY) / innerH));
    if (dragging === 'p1') onBezierChange([Number(nx.toFixed(2)), Number(ny.toFixed(2)), x2, y2]);
    else onBezierChange([x1, y1, Number(nx.toFixed(2)), Number(ny.toFixed(2))]);
  };

  return (
    <div className="space-y-2 pt-1">
      {/* Quick curve preset grid */}
      <div className="grid grid-cols-3 gap-1">
        {INTERPOLATION_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onInterpolationChange(opt.id)}
            className={`h-6 px-1 rounded border text-[9.5px] font-medium truncate transition-colors ${
              interpolation === opt.id
                ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)] text-[var(--bc-text-primary)]'
                : 'border-[var(--bc-border)] bg-[var(--bc-bg-input)] text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Curve graph + live preview */}
      <div className="flex items-start gap-2.5">
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)] touch-none shrink-0"
          onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
          onPointerUp={() => setDragging(null)}
          onPointerLeave={() => setDragging(null)}
        >
          {/* Reference grid */}
          <rect
            x={padX}
            y={padY}
            width={innerW}
            height={innerH}
            fill="none"
            stroke="var(--bc-border-subtle)"
          />
          <line x1={p0x} y1={p0y} x2={p3x} y2={p3y} stroke="var(--bc-border)" strokeDasharray="3 3" />

          {interpolation === 'bezier' && (
            <>
              <line x1={p0x} y1={p0y} x2={sx1} y2={sy1} stroke="var(--bc-text-muted)" strokeWidth="1" />
              <line x1={p3x} y1={p3y} x2={sx2} y2={sy2} stroke="var(--bc-text-muted)" strokeWidth="1" />
            </>
          )}

          <path d={curvePath} fill="none" stroke="var(--bc-accent)" strokeWidth="2" />

          {/* Live animated ball on curve */}
          <circle cx={dotX} cy={dotY} r={3.5} fill="#FFFFFF" stroke="var(--bc-accent)" strokeWidth="1.5" />

          {interpolation === 'bezier' && (
            <>
              <circle
                cx={sx1}
                cy={sy1}
                r={5}
                fill="var(--bc-accent)"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging('p1');
                }}
              />
              <circle
                cx={sx2}
                cy={sy2}
                r={5}
                fill="#ECEDF0"
                stroke="var(--bc-accent)"
                strokeWidth="1.5"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging('p2');
                }}
              />
            </>
          )}
        </svg>

        <div className="flex-1 min-w-0 space-y-1.5 text-[10px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[var(--bc-text-muted)]">Vista previa</span>
            <button
              type="button"
              onClick={() => setPlayingPreview((v) => !v)}
              title={playingPreview ? 'Pausar vista previa' : 'Reanudar vista previa'}
              className="h-5 px-1.5 rounded border border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)] flex items-center gap-0.5 text-[9.5px]"
            >
              <Play className="w-2.5 h-2.5" />
              <span>{playingPreview ? 'Activa' : 'Pausa'}</span>
            </button>
          </div>
          {/* Live horizontal motion track */}
          <div className="relative h-6 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] overflow-hidden">
            <div
              className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full shadow"
              style={{
                backgroundColor: 'var(--bc-accent)',
                left: `calc(${Math.max(4, Math.min(96, eased * 82 + 9))}% - 7px)`,
              }}
            />
          </div>

          {interpolation === 'bezier' ? (
            <div className="space-y-1">
              <div className="font-mono-tabular text-[9.5px] text-[var(--bc-text-muted)]">
                P1 ({x1.toFixed(2)}, {y1.toFixed(2)}) · P2 ({x2.toFixed(2)}, {y2.toFixed(2)})
              </div>
              <div className="flex flex-wrap gap-1">
                {BEZIER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onBezierChange(preset.cp)}
                    className="px-1.5 py-0.5 rounded border border-[var(--bc-border)] text-[9px] hover:border-[var(--bc-accent)]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[9.5px] text-[var(--bc-text-muted)] leading-snug">
              La bola muestra la velocidad real del movimiento entre keyframes.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const PROPERTY_LABELS: Record<string, string> = {
  'transform.x': 'Posición X',
  'transform.y': 'Posición Y',
  'transform.scaleX': 'Escala X',
  'transform.scaleY': 'Escala Y',
  'transform.rotationDeg': 'Rotación (°)',
  opacity: 'Opacidad',
  'audio.gainDb': 'Volumen (dB)',
  'shape.cornerRadiusPx': 'Redondeo esquina',
  'shape.widthPx': 'Ancho forma',
  'shape.heightPx': 'Alto forma',
  'shape.strokeWidthPx': 'Grosor borde',
  'cornerPin.tl.x': 'Esquina SI X',
  'cornerPin.tl.y': 'Esquina SI Y',
  'cornerPin.tr.x': 'Esquina SD X',
  'cornerPin.tr.y': 'Esquina SD Y',
  'cornerPin.br.x': 'Esquina ID X',
  'cornerPin.br.y': 'Esquina ID Y',
  'cornerPin.bl.x': 'Esquina II X',
  'cornerPin.bl.y': 'Esquina II Y',
};

export function KeyframeManagerPanel({ clip }: { clip: TimelineItem }) {
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const copiedKeyframe = useEditorStore((s) => s.copiedKeyframe);
  const autoKeyframe = useEditorStore((s) => s.autoKeyframe);
  const setAutoKeyframe = useEditorStore((s) => s.setAutoKeyframe);
  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const updateClipKeyframe = useEditorStore((s) => s.updateClipKeyframe);
  const removeClipKeyframe = useEditorStore((s) => s.removeClipKeyframe);
  const duplicateClipKeyframe = useEditorStore((s) => s.duplicateClipKeyframe);
  const clearClipPropertyKeyframes = useEditorStore((s) => s.clearClipPropertyKeyframes);
  const copyKeyframe = useEditorStore((s) => s.copyKeyframe);
  const pasteKeyframeAtPlayhead = useEditorStore((s) => s.pasteKeyframeAtPlayhead);
  const upsertClipKeyframe = useEditorStore((s) => s.upsertClipKeyframe);

  const [selectedKf, setSelectedKf] = useState<{ property: string; id: string } | null>(null);
  const localTicks = Math.max(0, Math.min(clip.durationTicks, playheadTicks - clip.startTicks));

  const formatSec = (ticks: Tick) => `${(ticks / TICKS_PER_SECOND).toFixed(2)}s`;

  const quickAddProps =
    clip.type === 'audio'
      ? [{ id: 'audio.gainDb', label: 'Volumen', val: clip.audio.gainDb }]
      : clip.type === 'shape'
        ? [
            { id: 'transform.x', label: 'Pos X', val: clip.transform.x },
            { id: 'transform.y', label: 'Pos Y', val: clip.transform.y },
            { id: 'transform.scaleX', label: 'Escala', val: clip.transform.scaleX },
            { id: 'shape.cornerRadiusPx', label: 'Redondeo', val: clip.cornerRadiusPx },
            { id: 'opacity', label: 'Opacidad', val: clip.opacity },
          ]
        : [
            { id: 'transform.x', label: 'Pos X', val: clip.transform.x },
            { id: 'transform.y', label: 'Pos Y', val: clip.transform.y },
            { id: 'transform.scaleX', label: 'Escala', val: clip.transform.scaleX },
            { id: 'transform.rotationDeg', label: 'Rotación', val: clip.transform.rotationDeg },
            { id: 'opacity', label: 'Opacidad', val: clip.opacity },
          ];

  return (
    <div className="space-y-2.5 text-[11px]">
      {/* Auto-keyframe recording row */}
      <div className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)]">
        <div className="min-w-0">
          <div className="flex items-center gap-1 font-medium">
            <span>Auto-keyframe</span>
            <HelpButton topicId="curves" label="Curvas de animación" />
          </div>
          <p className="text-[9.5px] text-[var(--bc-text-muted)] leading-snug">
            Registra claves automáticamente al mover propiedades ya animadas.
          </p>
        </div>
        <ToggleSwitch
          checked={autoKeyframe}
          onChange={setAutoKeyframe}
          label="Activar Auto-keyframe"
        />
      </div>

      <div className="flex flex-wrap gap-1">
        {quickAddProps.map((p) => {
          const val = sharedAnimationEngine.evaluateProperty(clip, p.id, localTicks, p.val);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => upsertClipKeyframe(clip.id, p.id, val)}
              className="px-1.5 py-0.5 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-[10.5px]"
            >
              + {p.label}
            </button>
          );
        })}
      </div>

      {clip.animations.length === 0 ? (
        <p className="text-[var(--bc-text-muted)] leading-snug">
          Sin keyframes. Pulsa ◇ junto a una propiedad o usa los botones superiores para animar en {formatSec(localTicks)}. También puedes arrastrar los rombos ◆ directamente sobre el clip en la línea de tiempo.
        </p>
      ) : (
        <div className="space-y-2">
          {clip.animations.map((track) => {
            const label =
              PROPERTY_LABELS[track.property] ??
              (track.property.startsWith('mask.') ? 'Propiedad de máscara' : track.property);
            const sorted = [...track.keyframes].sort((a, b) => a.timeTicks - b.timeTicks);
            const activeKf: KeyframePoint | null =
              selectedKf?.property === track.property
                ? sorted.find((k) => k.id === selectedKf.id) ?? null
                : sorted[0] ?? null;

            return (
              <div
                key={track.property}
                className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-medium truncate" style={{ color: 'var(--bc-accent-text)' }}>
                    ◆ {label} ({sorted.length})
                  </span>
                  <div className="flex items-center gap-0.5">
                    {copiedKeyframe && (
                      <button
                        type="button"
                        onClick={() => pasteKeyframeAtPlayhead(clip.id, track.property)}
                        title="Pegar keyframe en el cabezal"
                        className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-secondary)]"
                      >
                        <ClipboardPaste className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => clearClipPropertyKeyframes(clip.id, track.property)}
                      title="Eliminar todos los keyframes de esta propiedad"
                      className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Timeline mini-strip */}
                <div className="relative h-5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border-subtle)] overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 w-px bg-white/70 pointer-events-none"
                    style={{
                      left: `${Math.max(0, Math.min(100, (localTicks / Math.max(1, clip.durationTicks)) * 100))}%`,
                    }}
                  />
                  {sorted.map((kf) => {
                    const pct = Math.max(2, Math.min(98, (kf.timeTicks / Math.max(1, clip.durationTicks)) * 100));
                    const isSel = activeKf?.id === kf.id;
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={() => {
                          setSelectedKf({ property: track.property, id: kf.id });
                          setPlayheadTicks(clip.startTicks + kf.timeTicks, false);
                        }}
                        title={`${formatSec(kf.timeTicks)} → ${kf.value.toFixed(2)}`}
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-[11px] leading-none"
                        style={{
                          left: `${pct}%`,
                          color: isSel ? 'var(--bc-text-primary)' : 'var(--bc-accent-text)',
                        }}
                      >
                        ◆
                      </button>
                    );
                  })}
                </div>

                {activeKf && (
                  <div className="space-y-1.5 pt-1 border-t border-[var(--bc-border-subtle)]">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const idx = sorted.findIndex((k) => k.id === activeKf.id);
                            if (idx > 0) {
                              const prev = sorted[idx - 1];
                              setSelectedKf({ property: track.property, id: prev.id });
                              setPlayheadTicks(clip.startTicks + prev.timeTicks, false);
                            }
                          }}
                          className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)]"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <span className="font-mono-tabular text-[10px]">{formatSec(activeKf.timeTicks)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const idx = sorted.findIndex((k) => k.id === activeKf.id);
                            if (idx >= 0 && idx < sorted.length - 1) {
                              const next = sorted[idx + 1];
                              setSelectedKf({ property: track.property, id: next.id });
                              setPlayheadTicks(clip.startTicks + next.timeTicks, false);
                            }
                          }}
                          className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)]"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => copyKeyframe(activeKf)}
                          title="Copiar keyframe"
                          className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)]"
                        >
                          <ClipboardCopy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateClipKeyframe(clip.id, track.property, activeKf.id)}
                          title="Duplicar keyframe (+0.5s)"
                          className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)]"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeClipKeyframe(clip.id, track.property, activeKf.id)}
                          title="Borrar keyframe"
                          className="h-5 w-5 flex items-center justify-center rounded hover:bg-[var(--bc-bg-hover)] text-[var(--bc-danger-text)]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[var(--bc-text-muted)]">Tiempo (s)</span>
                        <input
                          type="number"
                          min={0}
                          max={Number((clip.durationTicks / TICKS_PER_SECOND).toFixed(2))}
                          step={0.05}
                          value={Number((activeKf.timeTicks / TICKS_PER_SECOND).toFixed(2))}
                          onChange={(e) =>
                            updateClipKeyframe(clip.id, track.property, activeKf.id, {
                              timeTicks: Math.max(0, Math.round((Number(e.target.value) || 0) * TICKS_PER_SECOND)),
                            })
                          }
                          className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-[var(--bc-text-muted)]">Valor</span>
                        <input
                          type="number"
                          step={0.05}
                          value={Number(activeKf.value.toFixed(2))}
                          onChange={(e) =>
                            updateClipKeyframe(clip.id, track.property, activeKf.id, {
                              value: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                        />
                      </label>
                    </div>

                    <div className="pt-1 border-t border-[var(--bc-border-subtle)]">
                      <span className="text-[10px] text-[var(--bc-text-muted)] block mb-1">
                        Curva de aceleración
                      </span>
                      <CurveEditor
                        interpolation={activeKf.interpolation}
                        bezier={activeKf.bezier ?? [0.42, 0, 0.58, 1]}
                        onInterpolationChange={(interpolation) =>
                          updateClipKeyframe(clip.id, track.property, activeKf.id, {
                            interpolation,
                            bezier:
                              interpolation === 'bezier'
                                ? activeKf.bezier ?? [0.42, 0, 0.58, 1]
                                : activeKf.bezier,
                          })
                        }
                        onBezierChange={(bezier) =>
                          updateClipKeyframe(clip.id, track.property, activeKf.id, { bezier })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
