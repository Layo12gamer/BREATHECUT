import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2, Workflow, X } from 'lucide-react';
import { createId } from '../../core/utils/id';
import {
  createDefaultNodeGraph,
  validateVisualNodeGraph,
} from '../../engines/effects/EffectPresets';
import { useEditorStore } from '../../stores/editorStore';
import type {
  VisualNode,
  VisualNodeEdge,
  VisualNodeGraph,
  VisualNodeKind,
} from '../../types/timeline';

const ADDABLE_NODES: ReadonlyArray<{
  kind: VisualNodeKind;
  label: string;
  defaultParams: Record<string, number | string | boolean>;
}> = [
  { kind: 'color-grade', label: 'Color & Exposición', defaultParams: { brightness: 1.05, contrast: 1.12, saturate: 1.15 } },
  { kind: 'blur', label: 'Desenfoque Óptico', defaultParams: { radius: 8 } },
  { kind: 'vhs', label: 'Filtro VHS / Glitch', defaultParams: { intensity: 0.6, chromaShift: 5 } },
  { kind: 'distortion', label: 'Distorsión Ondas', defaultParams: { amplitude: 8, frequency: 4 } },
  { kind: 'transform', label: 'Escala / Rotación', defaultParams: { scale: 1.05, rotationDeg: 0 } },
];

export function NodeEditorModal() {
  const clipId = useEditorStore((s) => s.nodeEditorClipId);
  const setClipId = useEditorStore((s) => s.setNodeEditorClipId);
  const activeTimeline = useEditorStore((s) => s.getActiveTimeline());
  const updateClip = useEditorStore((s) => s.updateClip);

  const clip = activeTimeline.items.find((i) => i.id === clipId);

  const [graph, setGraph] = useState<VisualNodeGraph>(() => createDefaultNodeGraph());
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{ nodeId: string; offsetX: number; offsetY: number } | null>(null);

  useEffect(() => {
    if (!clip) return;
    const base = clip.nodeGraph ?? createDefaultNodeGraph();
    setGraph(base);
    setSelectedNodeId(base.nodes[0]?.id ?? null);
    setConnectFromId(null);
  }, [clipId]);

  const validation = useMemo(() => validateVisualNodeGraph(graph), [graph]);

  if (!clipId || !clip) return null;

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const addNode = (spec: (typeof ADDABLE_NODES)[number]) => {
    const newNode: VisualNode = {
      id: createId('nd'),
      kind: spec.kind,
      label: spec.label,
      x: 240 + ((graph.nodes.length * 36) % 180),
      y: 80 + ((graph.nodes.length * 32) % 160),
      enabled: true,
      parameters: { ...spec.defaultParams },
    };
    setGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
  };

  const removeNode = (id: string) => {
    const target = graph.nodes.find((n) => n.id === id);
    if (!target || target.kind === 'media-in' || target.kind === 'output') return;
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== id),
      edges: prev.edges.filter((e) => e.fromNodeId !== id && e.toNodeId !== id),
    }));
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  const connectNodes = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const exists = graph.edges.some((e) => e.fromNodeId === fromId && e.toNodeId === toId);
    if (exists) return;
    const edge: VisualNodeEdge = {
      id: createId('ed'),
      fromNodeId: fromId,
      fromSocket: 'image',
      toNodeId: toId,
      toSocket: 'image',
      socketType: 'image',
    };
    // Keep single incoming image edge per target for clean deterministic chain
    setGraph((prev) => ({
      ...prev,
      edges: [...prev.edges.filter((e) => e.toNodeId !== toId), edge],
    }));
  };

  const handleApply = (enableGraph: boolean) => {
    if (enableGraph && !validation.valid) return;
    updateClip(
      clip.id,
      { nodeGraph: { ...graph, enabled: enableGraph } },
      enableGraph ? 'Aplicar grafo nodal' : 'Guardar grafo nodal'
    );
    setClipId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl h-[84vh] flex flex-col rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--bc-border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Workflow className="w-4 h-4 text-[var(--bc-accent)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--bc-text-primary)]">
                Editor Nodal de Efectos · {clip.name}
              </h2>
              <p className="text-[11px] text-[var(--bc-text-muted)]">
                Arrastra nodos, conecta salidas con entradas y configura el flujo de procesamiento visual.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-[var(--bc-text-secondary)] mr-2 cursor-pointer">
              <input
                type="checkbox"
                checked={graph.enabled}
                onChange={(e) => setGraph((prev) => ({ ...prev, enabled: e.target.checked }))}
              />
              <span>Grafo activo en renderizado</span>
            </label>
            <button
              type="button"
              onClick={() => setClipId(null)}
              className="w-8 h-8 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Add nodes toolbar */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--bc-bg-panel)] border-b border-[var(--bc-border-subtle)] overflow-x-auto">
          <span className="text-[11px] font-medium text-[var(--bc-text-muted)] mr-1 whitespace-nowrap">
            Añadir nodo:
          </span>
          {ADDABLE_NODES.map((spec) => (
            <button
              key={spec.kind}
              type="button"
              onClick={() => addNode(spec)}
              className="h-7 px-2.5 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] border border-[var(--bc-border)] text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3 text-[var(--bc-accent)]" />
              <span>{spec.label}</span>
            </button>
          ))}
        </div>

        {/* Validation banner */}
        {!validation.valid ? (
          <div className="px-5 py-2 bg-rose-500/10 border-b border-rose-500/30 text-xs text-rose-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{validation.errors[0]}</span>
          </div>
        ) : (
          <div className="px-5 py-1.5 bg-emerald-500/10 border-b border-emerald-500/20 text-[11px] text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Conexiones válidas sin ciclos · {graph.nodes.length} nodos · {graph.edges.length} enlaces</span>
          </div>
        )}

        {/* Canvas + Inspector Split */}
        <div className="flex-1 flex min-h-0">
          {/* Interactive Node Canvas */}
          <div
            className="flex-1 relative overflow-auto bg-[var(--bc-bg-app)]"
            style={{
              backgroundImage:
                'radial-gradient(rgba(148,163,184,0.16) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
            onMouseMove={(e) => {
              if (!dragState) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const nextX = Math.max(12, Math.round(e.clientX - rect.left - dragState.offsetX));
              const nextY = Math.max(12, Math.round(e.clientY - rect.top - dragState.offsetY));
              setGraph((prev) => ({
                ...prev,
                nodes: prev.nodes.map((n) =>
                  n.id === dragState.nodeId ? { ...n, x: nextX, y: nextY } : n
                ),
              }));
            }}
            onMouseUp={() => setDragState(null)}
          >
            <svg className="absolute inset-0 w-full h-full pointer-events-none" width="1200" height="700">
              {graph.edges.map((edge) => {
                const src = graph.nodes.find((n) => n.id === edge.fromNodeId);
                const dst = graph.nodes.find((n) => n.id === edge.toNodeId);
                if (!src || !dst) return null;
                const x1 = src.x + 172;
                const y1 = src.y + 38;
                const x2 = dst.x;
                const y2 = dst.y + 38;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={edge.id}
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="var(--bc-accent)"
                    strokeWidth={2.5}
                  />
                );
              })}
            </svg>

            {graph.nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isConnectingFrom = connectFromId === node.id;
              return (
                <div
                  key={node.id}
                  style={{ left: node.x, top: node.y, width: 172 }}
                  onMouseDown={(e) => {
                    const parentRect = e.currentTarget.parentElement?.getBoundingClientRect();
                    if (!parentRect) return;
                    setSelectedNodeId(node.id);
                    setDragState({
                      nodeId: node.id,
                      offsetX: e.clientX - parentRect.left - node.x,
                      offsetY: e.clientY - parentRect.top - node.y,
                    });
                  }}
                  className={`absolute rounded-xl border p-2.5 select-none cursor-grab active:cursor-grabbing transition-colors ${
                    isSelected
                      ? 'bg-[var(--bc-bg-surface)] border-[var(--bc-accent)] shadow-lg'
                      : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span className="text-[11px] font-semibold text-[var(--bc-text-primary)] truncate">
                      {node.label}
                    </span>
                    {node.kind !== 'media-in' && node.kind !== 'output' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeNode(node.id);
                        }}
                        className="text-[var(--bc-text-muted)] hover:text-rose-400"
                        aria-label="Eliminar nodo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--bc-text-muted)]">
                    {node.kind !== 'media-in' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (connectFromId && connectFromId !== node.id) {
                            connectNodes(connectFromId, node.id);
                            setConnectFromId(null);
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded border ${
                          connectFromId && connectFromId !== node.id
                            ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)] text-[var(--bc-text-primary)]'
                            : 'border-[var(--bc-border)] bg-[var(--bc-bg-input)]'
                        }`}
                      >
                        Entrada
                      </button>
                    ) : (
                      <span />
                    )}

                    {node.kind !== 'output' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConnectFromId((prev) => (prev === node.id ? null : node.id));
                        }}
                        className={`px-1.5 py-0.5 rounded border ${
                          isConnectingFrom
                            ? 'border-[var(--bc-accent)] bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] font-semibold'
                            : 'border-[var(--bc-border)] bg-[var(--bc-bg-input)]'
                        }`}
                      >
                        {isConnectingFrom ? 'Elige destino...' : 'Salida →'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Parameter Inspector */}
          <aside className="w-72 border-l border-[var(--bc-border-subtle)] bg-[var(--bc-bg-panel)] p-4 overflow-y-auto space-y-4">
            <h3 className="text-xs font-semibold text-[var(--bc-text-primary)]">
              Parámetros del nodo
            </h3>
            {!selectedNode ? (
              <p className="text-xs text-[var(--bc-text-muted)]">
                Selecciona un nodo en el lienzo para ajustar sus valores.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="font-semibold text-[var(--bc-accent)]">{selectedNode.label}</div>
                <label className="flex items-center justify-between">
                  <span className="text-[var(--bc-text-secondary)]">Habilitado</span>
                  <input
                    type="checkbox"
                    checked={selectedNode.enabled}
                    onChange={(e) =>
                      setGraph((prev) => ({
                        ...prev,
                        nodes: prev.nodes.map((n) =>
                          n.id === selectedNode.id ? { ...n, enabled: e.target.checked } : n
                        ),
                      }))
                    }
                  />
                </label>

                {Object.entries(selectedNode.parameters).map(([k, val]) => {
                  if (typeof val !== 'number') return null;
                  const maxVal = k === 'rotationDeg' ? 180 : k === 'radius' || k === 'amplitude' ? 40 : 3;
                  const minVal = k === 'rotationDeg' ? -180 : 0;
                  const step = maxVal > 10 ? 1 : 0.05;
                  return (
                    <label key={k} className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-[var(--bc-text-muted)] tabular-nums">
                        <span>{k}</span>
                        <span>{val.toFixed(step < 1 ? 2 : 0)}</span>
                      </div>
                      <input
                        type="range"
                        min={minVal}
                        max={maxVal}
                        step={step}
                        value={val}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, parameters: { ...n.parameters, [k]: num } }
                                : n
                            ),
                          }));
                        }}
                        className="w-full accent-[var(--bc-accent)]"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </aside>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-[var(--bc-border-subtle)] bg-[var(--bc-bg-panel)]">
          <button
            type="button"
            onClick={() => handleApply(false)}
            className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-xs font-medium"
          >
            Guardar sin activar
          </button>
          <button
            type="button"
            disabled={!validation.valid}
            onClick={() => handleApply(true)}
            className="h-9 px-4 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold disabled:opacity-50"
          >
            Aplicar grafo al clip
          </button>
        </div>
      </div>
    </div>
  );
}
