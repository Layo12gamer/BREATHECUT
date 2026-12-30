import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clapperboard,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { createId } from '../../core/utils/id';
import { useEditorStore } from '../../stores/editorStore';
import type {
  CompositionTimelineItem,
  CreditBlock,
  CreditsConfig,
  CreditsLayoutMode,
  CreditsMotionMode,
} from '../../types/timeline';

const CREDITS_LAYOUTS: ReadonlyArray<{ id: CreditsLayoutMode; label: string }> = [
  { id: 'vertical-scroll', label: 'Desplazamiento vertical clásico' },
  { id: 'two-column', label: 'Dos columnas (Rol — Nombre)' },
  { id: 'multi-column', label: 'Multicolumna equilibrada' },
  { id: 'lateral', label: 'Lateral (Bloque a un lado)' },
  { id: 'featured-titles', label: 'Títulos destacados cinematográficos' },
  { id: 'minimal', label: 'Minimalista limpio' },
  { id: 'media-showcase', label: 'Con logotipo / retrato integrado' },
  { id: 'sections', label: 'Secciones con tarjetas suaves' },
];

const CREDITS_MOTIONS: ReadonlyArray<{ id: CreditsMotionMode; label: string }> = [
  { id: 'vertical-scroll', label: 'Desplazamiento continuo vertical' },
  { id: 'horizontal-scroll', label: 'Desplazamiento lateral horizontal' },
  { id: 'block-appear', label: 'Aparición por bloques' },
  { id: 'progressive-reveal', label: 'Revelado progresivo' },
  { id: 'fade', label: 'Aparición y desvanecimiento' },
  { id: 'row-by-row', label: 'Secuencial fila por fila' },
];

function createDefaultCreditsConfig(): CreditsConfig {
  return {
    layout: 'two-column',
    motion: 'vertical-scroll',
    fontFamily: 'Manrope',
    titleSizePx: 44,
    rowSizePx: 26,
    titleColor: '#38BDF8',
    roleColor: '#94A3B8',
    nameColor: '#F8FAFC',
    accentColor: '#38BDF8',
    backgroundColor: '#050814',
    align: 'center',
    rowSpacingPx: 14,
    blockSpacingPx: 42,
    blockDelaySec: 0.35,
    globalSpeed: 1,
    blocks: [
      {
        id: createId('cblk'),
        title: 'Actores de voz',
        columns: 1,
        decorativeAccent: true,
        pauseAfterSec: 0.4,
        rows: [
          { id: createId('crow'), role: 'Karina Mendoza', name: 'Valeria Ruiz' },
          { id: createId('crow'), role: 'Gustavo Alcántara', name: 'Michael Flores' },
          { id: createId('crow'), role: 'Personaje secundario', name: 'Daniel Pérez' },
        ],
      },
      {
        id: createId('cblk'),
        title: 'Producción',
        columns: 2,
        decorativeAccent: true,
        pauseAfterSec: 0.25,
        rows: [
          { id: createId('crow'), role: 'Dirección', name: 'Sofía Castro' },
          { id: createId('crow'), role: 'Edición', name: 'Carlos Vega' },
          { id: createId('crow'), role: 'Música', name: 'Elena Morales' },
          { id: createId('crow'), role: 'Diseño visual', name: 'BreatheCut Studio' },
        ],
      },
    ],
  };
}

export function CreditsDesignerModal() {
  const clipId = useEditorStore((s) => s.creditsModalClipId);
  const setClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const project = useEditorStore((s) => s.project);
  const activeTimeline = useEditorStore((s) => s.getActiveTimeline());
  const addCreditsCompositionClip = useEditorStore((s) => s.addCreditsCompositionClip);
  const updateClip = useEditorStore((s) => s.updateClip);

  const editingClip =
    clipId && clipId !== '__new__'
      ? (activeTimeline.items.find((i) => i.id === clipId && i.type === 'composition') as
          | CompositionTimelineItem
          | undefined)
      : undefined;

  const [config, setConfig] = useState<CreditsConfig>(() => createDefaultCreditsConfig());
  const [durationSec, setDurationSec] = useState(14);
  const [previewProgress, setPreviewProgress] = useState(0.25);
  const [isPlayingPreview, setIsPlayingPreview] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const mediaList = useMemo(
    () => project.media.filter((m) => m.type === 'image' || m.type === 'video'),
    [project.media]
  );

  useEffect(() => {
    if (!clipId) return;
    if (editingClip?.creditsConfig) {
      setConfig(editingClip.creditsConfig);
      setDurationSec(Math.max(4, Math.round(editingClip.durationTicks / 3000)));
    } else {
      setConfig(createDefaultCreditsConfig());
      setDurationSec(14);
    }
    setPreviewProgress(0.2);
  }, [clipId, editingClip]);

  // Animated clock for live preview
  useEffect(() => {
    if (!clipId || !isPlayingPreview) return;
    const id = window.setInterval(() => {
      setPreviewProgress((p) => (p >= 1 ? 0 : p + 0.008 * config.globalSpeed));
    }, 40);
    return () => window.clearInterval(id);
  }, [clipId, isPlayingPreview, config.globalSpeed]);

  // Live Canvas2D preview faithful to engine credits renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !clipId) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = config.backgroundColor;
    ctx.fillRect(0, 0, w, h);

    const scale = 0.42;
    ctx.save();
    const blockGap = config.blockSpacingPx * scale;
    const rowGap = config.rowSpacingPx * scale;
    const tSize = Math.max(11, config.titleSizePx * scale);
    const rSize = Math.max(8, config.rowSizePx * scale);

    // Measure total height
    let totalHeight = 0;
    for (const blk of config.blocks) {
      const cols = Math.max(1, Math.min(4, blk.columns || 1));
      const rowLines = Math.ceil(Math.max(1, blk.rows.length) / cols);
      totalHeight += tSize * 1.4 + rowLines * (rSize + rowGap) + blockGap;
    }

    const startY =
      config.motion === 'vertical-scroll'
        ? h - previewProgress * (h + totalHeight + 40)
        : 28;
    const startX =
      config.motion === 'horizontal-scroll' ? w - previewProgress * (w * 2) : 0;

    let cursorY = startY;
    const alignX =
      config.align === 'left' ? 36 : config.align === 'right' ? w - 36 : w / 2;

    config.blocks.forEach((blk, bIdx) => {
      const blockStart = bIdx / Math.max(1, config.blocks.length);
      const localAlpha =
        config.motion === 'block-appear' || config.motion === 'fade'
          ? Math.max(0, Math.min(1, (previewProgress - blockStart * 0.7) * 4))
          : 1;
      ctx.save();
      ctx.globalAlpha = localAlpha;

      if (blk.decorativeAccent) {
        ctx.fillStyle = config.accentColor;
        const barW = 48;
        const bx = config.align === 'left' ? alignX : config.align === 'right' ? alignX - barW : alignX - barW / 2;
        ctx.fillRect(bx + startX, cursorY - tSize - 4, barW, 2);
      }

      ctx.font = `700 ${tSize}px ${config.fontFamily}`;
      ctx.fillStyle = config.titleColor;
      ctx.textAlign = config.align;
      ctx.fillText(blk.title, alignX + startX, cursorY);
      cursorY += tSize * 1.15;

      const cols = Math.max(1, Math.min(4, blk.columns || 1));
      const colW = (w - 72) / cols;

      blk.rows.forEach((row, rIdx) => {
        const colIdx = rIdx % cols;
        const lineIdx = Math.floor(rIdx / cols);
        const yPos = cursorY + lineIdx * (rSize + rowGap);
        const rowAlpha =
          config.motion === 'row-by-row' || config.motion === 'progressive-reveal'
            ? Math.max(
                0,
                Math.min(1, (previewProgress - (bIdx * 0.25 + rIdx * 0.04)) * 6)
              )
            : 1;
        ctx.save();
        ctx.globalAlpha *= rowAlpha;
        ctx.font = `500 ${rSize}px ${config.fontFamily}`;
        const cellX =
          cols === 1
            ? alignX + startX
            : 36 + colIdx * colW + colW / 2 + startX;
        if (config.layout === 'two-column' && cols === 1) {
          ctx.textAlign = 'right';
          ctx.fillStyle = config.roleColor;
          ctx.fillText(row.role, w / 2 - 10 + startX, yPos);
          ctx.textAlign = 'left';
          ctx.fillStyle = config.nameColor;
          ctx.fillText(row.name, w / 2 + 10 + startX, yPos);
        } else {
          ctx.textAlign = cols === 1 ? config.align : 'center';
          ctx.fillStyle = config.nameColor;
          ctx.fillText(
            row.role ? `${row.role} — ${row.name}` : row.name,
            cellX,
            yPos
          );
        }
        ctx.restore();
      });

      const lineCount = Math.ceil(Math.max(1, blk.rows.length) / cols);
      cursorY += lineCount * (rSize + rowGap) + blockGap;
      ctx.restore();
    });

    ctx.restore();
  }, [clipId, config, previewProgress]);

  if (!clipId) return null;

  const updateBlock = (blockId: string, patch: Partial<CreditBlock>) => {
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const addBlock = () => {
    const newBlock: CreditBlock = {
      id: createId('cblk'),
      title: 'Nuevo bloque',
      columns: 1,
      decorativeAccent: true,
      pauseAfterSec: 0.25,
      rows: [{ id: createId('crow'), role: 'Rol', name: 'Nombre' }],
    };
    setConfig((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= config.blocks.length) return;
    setConfig((prev) => {
      const copy = [...prev.blocks];
      const [removed] = copy.splice(idx, 1);
      copy.splice(target, 0, removed);
      return { ...prev, blocks: copy };
    });
  };

  const removeBlock = (blockId: string) => {
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
  };

  const addRow = (blockId: string) => {
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? {
              ...b,
              rows: [...b.rows, { id: createId('crow'), role: 'Cargo / Rol', name: 'Nombre' }],
            }
          : b
      ),
    }));
  };

  const updateRow = (blockId: string, rowId: string, field: 'role' | 'name', val: string) => {
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? {
              ...b,
              rows: b.rows.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)),
            }
          : b
      ),
    }));
  };

  const removeRow = (blockId: string, rowId: string) => {
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, rows: b.rows.filter((r) => r.id !== rowId) } : b
      ),
    }));
  };

  const moveRow = (blockId: string, idx: number, dir: -1 | 1) => {
    setConfig((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => {
        if (b.id !== blockId) return b;
        const target = idx + dir;
        if (target < 0 || target >= b.rows.length) return b;
        const copy = [...b.rows];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        return { ...b, rows: copy };
      }),
    }));
  };

  const handleSave = () => {
    if (editingClip) {
      updateClip(
        editingClip.id,
        {
          creditsConfig: config,
          durationTicks: Math.max(3000, Math.round(durationSec * 3000)),
        },
        'Actualizar créditos'
      );
    } else {
      addCreditsCompositionClip(config, durationSec);
    }
    setClipId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl h-[88vh] flex flex-col rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--bc-border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Clapperboard className="w-4 h-4 text-[var(--bc-accent)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--bc-text-primary)]">
                Credits Designer — Generador Automático de Créditos
              </h2>
              <p className="text-[11px] text-[var(--bc-text-muted)]">
                Organiza bloques, columnas, ritmo y tipografía con vista previa real editable en la línea de tiempo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setClipId(null)}
            className="w-8 h-8 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
            aria-label="Cerrar Credits Designer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Split: Left Blocks Editor | Middle Style | Right Live Preview */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Blocks & Rows */}
          <div className="lg:col-span-5 border-r border-[var(--bc-border-subtle)] overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--bc-text-primary)]">
                Bloques de créditos ({config.blocks.length})
              </h3>
              <button
                type="button"
                onClick={addBlock}
                className="h-7 px-2.5 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir bloque</span>
              </button>
            </div>

            {config.blocks.map((blk, bIdx) => (
              <div
                key={blk.id}
                className="p-3 rounded-xl bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] space-y-2.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={blk.title}
                    onChange={(e) => updateBlock(blk.id, { title: e.target.value })}
                    placeholder="Título del bloque"
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-xs font-semibold text-[var(--bc-text-primary)]"
                  />
                  <select
                    value={blk.columns}
                    onChange={(e) => updateBlock(blk.id, { columns: Number(e.target.value) })}
                    className="h-8 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                    title="Columnas"
                  >
                    <option value={1}>1 col</option>
                    <option value={2}>2 cols</option>
                    <option value={3}>3 cols</option>
                    <option value={4}>4 cols</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => moveBlock(bIdx, -1)}
                    className="w-7 h-7 rounded bg-[var(--bc-bg-surface)] flex items-center justify-center"
                    aria-label="Subir bloque"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(bIdx, 1)}
                    className="w-7 h-7 rounded bg-[var(--bc-bg-surface)] flex items-center justify-center"
                    aria-label="Bajar bloque"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(blk.id)}
                    className="w-7 h-7 rounded bg-[var(--bc-bg-surface)] text-rose-400 flex items-center justify-center"
                    aria-label="Eliminar bloque"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rows */}
                <div className="space-y-1.5">
                  {blk.rows.map((row, rIdx) => (
                    <div key={row.id} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={row.role}
                        onChange={(e) => updateRow(blk.id, row.id, 'role', e.target.value)}
                        placeholder="Rol / Personaje"
                        className="w-2/5 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                      />
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateRow(blk.id, row.id, 'name', e.target.value)}
                        placeholder="Nombre"
                        className="flex-1 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => moveRow(blk.id, rIdx, -1)}
                        className="w-6 h-7 rounded hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
                        aria-label="Subir fila"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRow(blk.id, row.id)}
                        className="w-6 h-7 rounded hover:bg-[var(--bc-bg-hover)] text-rose-400 flex items-center justify-center"
                        aria-label="Quitar fila"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => addRow(blk.id)}
                    className="text-[var(--bc-accent)] font-medium flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Agregar fila</span>
                  </button>

                  {mediaList.length > 0 && (
                    <select
                      value={blk.mediaId ?? ''}
                      onChange={(e) => updateBlock(blk.id, { mediaId: e.target.value || null })}
                      className="h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10.5px] max-w-[150px]"
                    >
                      <option value="">Sin logotipo/imagen</option>
                      {mediaList.map((m) => (
                        <option key={m.id} value={m.id}>{m.displayName}</option>
                      ))}
                    </select>
                  )}

                  <label className="flex items-center gap-1 text-[var(--bc-text-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(blk.decorativeAccent)}
                      onChange={(e) => updateBlock(blk.id, { decorativeAccent: e.target.checked })}
                    />
                    <span>Línea acento</span>
                  </label>
                </div>
              </div>
            ))}
          </div>

          {/* Style, Motion & Timing */}
          <div className="lg:col-span-3 border-r border-[var(--bc-border-subtle)] overflow-y-auto p-4 space-y-3 text-xs">
            <h3 className="font-semibold text-[var(--bc-text-primary)]">Diseño y animación</h3>

            <label className="block space-y-1">
              <span className="text-[var(--bc-text-muted)]">Disposición</span>
              <select
                value={config.layout}
                onChange={(e) => setConfig((p) => ({ ...p, layout: e.target.value as CreditsLayoutMode }))}
                className="w-full h-8 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                {CREDITS_LAYOUTS.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[var(--bc-text-muted)]">Movimiento</span>
              <select
                value={config.motion}
                onChange={(e) => setConfig((p) => ({ ...p, motion: e.target.value as CreditsMotionMode }))}
                className="w-full h-8 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                {CREDITS_MOTIONS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Duración (s)</span>
                <input
                  type="number"
                  min={4}
                  max={180}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Math.max(4, Number(e.target.value) || 10))}
                  className="w-full h-8 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Velocidad ({config.globalSpeed.toFixed(1)}x)</span>
                <input
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.1}
                  value={config.globalSpeed}
                  onChange={(e) => setConfig((p) => ({ ...p, globalSpeed: Number(e.target.value) }))}
                  className="w-full accent-[var(--bc-accent)] h-8"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Fuente</span>
                <select
                  value={config.fontFamily}
                  onChange={(e) => setConfig((p) => ({ ...p, fontFamily: e.target.value }))}
                  className="w-full h-8 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                >
                  <option value="Manrope">Manrope</option>
                  <option value="DM Sans">DM Sans</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Inter">Inter</option>
                  <option value="JetBrains Mono">JetBrains Mono</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Alineación</span>
                <select
                  value={config.align}
                  onChange={(e) => setConfig((p) => ({ ...p, align: e.target.value as 'left' | 'center' | 'right' }))}
                  className="w-full h-8 px-2 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                >
                  <option value="center">Centro</option>
                  <option value="left">Izquierda</option>
                  <option value="right">Derecha</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Tam. Título ({config.titleSizePx})</span>
                <input
                  type="range"
                  min={24}
                  max={84}
                  value={config.titleSizePx}
                  onChange={(e) => setConfig((p) => ({ ...p, titleSizePx: Number(e.target.value) }))}
                  className="w-full accent-[var(--bc-accent)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Tam. Filas ({config.rowSizePx})</span>
                <input
                  type="range"
                  min={14}
                  max={52}
                  value={config.rowSizePx}
                  onChange={(e) => setConfig((p) => ({ ...p, rowSizePx: Number(e.target.value) }))}
                  className="w-full accent-[var(--bc-accent)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Color título</span>
                <input
                  type="color"
                  value={config.titleColor}
                  onChange={(e) => setConfig((p) => ({ ...p, titleColor: e.target.value }))}
                  className="w-full h-8 rounded cursor-pointer bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Color nombres</span>
                <input
                  type="color"
                  value={config.nameColor}
                  onChange={(e) => setConfig((p) => ({ ...p, nameColor: e.target.value }))}
                  className="w-full h-8 rounded cursor-pointer bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Color roles</span>
                <input
                  type="color"
                  value={config.roleColor}
                  onChange={(e) => setConfig((p) => ({ ...p, roleColor: e.target.value }))}
                  className="w-full h-8 rounded cursor-pointer bg-transparent"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[var(--bc-text-muted)]">Color fondo</span>
                <input
                  type="color"
                  value={config.backgroundColor}
                  onChange={(e) => setConfig((p) => ({ ...p, backgroundColor: e.target.value }))}
                  className="w-full h-8 rounded cursor-pointer bg-transparent"
                />
              </label>
            </div>
          </div>

          {/* Live Preview Panel */}
          <div className="lg:col-span-4 flex flex-col p-4 bg-[var(--bc-bg-app)] gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--bc-text-primary)]">Previsualización en vivo</span>
              <button
                type="button"
                onClick={() => setIsPlayingPreview((v) => !v)}
                className="h-7 px-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] flex items-center gap-1"
              >
                {isPlayingPreview ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isPlayingPreview ? 'Pausa' : 'Reproducir'}</span>
              </button>
            </div>

            <div className="flex-1 rounded-xl overflow-hidden border border-[var(--bc-border)] bg-black flex items-center justify-center">
              <canvas ref={canvasRef} width={480} height={340} className="w-full h-full object-contain" />
            </div>

            <label className="block space-y-1 text-[11px] text-[var(--bc-text-muted)]">
              <div className="flex justify-between tabular-nums">
                <span>Progreso secuencia</span>
                <span>{Math.round(previewProgress * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={previewProgress}
                onChange={(e) => {
                  setIsPlayingPreview(false);
                  setPreviewProgress(Number(e.target.value));
                }}
                className="w-full accent-[var(--bc-accent)]"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-[var(--bc-border-subtle)] bg-[var(--bc-bg-panel)]">
          <button
            type="button"
            onClick={() => setClipId(null)}
            className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-xs font-medium"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-9 px-4 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{editingClip ? 'Guardar cambios en créditos' : 'Insertar créditos en el timeline'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
