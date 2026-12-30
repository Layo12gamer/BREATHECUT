import {
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Unlock,
} from 'lucide-react';
import { FRAME_RATE_PRESETS, RESOLUTION_PRESETS } from '../core/project/defaults';
import { formatShortDuration, formatTimecode, ticksToSeconds } from '../core/timeline/timebase';
import { getCatalogItem } from '../engines/effects/EffectsEngine';
import { useEditorStore } from '../stores/editorStore';
import { formatAspectRatio, formatFileSize } from '../utils/format';

function InspectorRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-[12px]">
      <span className="text-[var(--bc-text-muted)] shrink-0">{label}</span>
      <span className="text-right tabular-nums break-all">{value}</span>
    </div>
  );
}

export function InspectorPanel() {
  const project = useEditorStore((s) => s.project);
  const projectFilePath = useEditorStore((s) => s.projectFilePath);
  const selection = useEditorStore((s) => s.selection);
  const selectedClipIds = useEditorStore((s) => s.selectedClipIds);

  const updateProjectSettings = useEditorStore((s) => s.updateProjectSettings);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const relinkMedia = useEditorStore((s) => s.relinkMedia);
  const updateClip = useEditorStore((s) => s.updateClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const duplicateSelectedClips = useEditorStore((s) => s.duplicateSelectedClips);
  const splitClipAtPlayhead = useEditorStore((s) => s.splitClipAtPlayhead);
  const setSelection = useEditorStore((s) => s.setSelection);
  const updateEffectParameter = useEditorStore((s) => s.updateEffectParameter);
  const toggleEffectEnabled = useEditorStore((s) => s.toggleEffectEnabled);
  const removeEffectFromClip = useEditorStore((s) => s.removeEffectFromClip);
  const updateTransitionDuration = useEditorStore((s) => s.updateTransitionDuration);
  const removeTransitionFromClip = useEditorStore((s) => s.removeTransitionFromClip);

  const selectedMedia =
    selection.kind === 'media'
      ? project.media.find((m) => m.id === selection.mediaId) ?? null
      : null;

  const activeClipId =
    selection.kind === 'clip' || selection.kind === 'effect' ? selection.clipId : null;
  const selectedClip = activeClipId
    ? project.timeline.items.find((i) => i.id === activeClipId) ?? null
    : null;

  const activeEffectInstance =
    selection.kind === 'effect' && selectedClip
      ? selectedClip.effects.find((fx) => fx.id === selection.effectId) ?? null
      : null;

  const selectedClipSource =
    selectedClip?.sourceMediaId
      ? project.media.find((m) => m.id === selectedClip.sourceMediaId) ?? null
      : null;

  const currentResPresetId =
    RESOLUTION_PRESETS.find(
      (p) =>
        p.resolution.width === project.settings.resolution.width &&
        p.resolution.height === project.settings.resolution.height
    )?.id ?? 'custom';

  const missingCount = project.media.filter((m) => m.availability === 'missing').length;

  return (
    <aside
      aria-label="Inspector de propiedades"
      className="w-[290px] shrink-0 flex flex-col bg-[var(--bc-bg-panel)] border-l border-[var(--bc-border)] min-h-0"
    >
      <div className="px-3.5 py-2.5 border-b border-[var(--bc-border)] shrink-0">
        <h2 className="font-display text-[13px] font-semibold">
          {selectedClipIds.length > 1
            ? `${selectedClipIds.length} clips seleccionados`
            : activeEffectInstance
              ? 'Propiedades del efecto'
              : selectedClip
                ? 'Inspector del clip'
                : selectedMedia
                  ? 'Información del recurso'
                  : 'Configuración del proyecto'}
        </h2>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-5">
        {/* Project settings */}
        {!selectedMedia && !selectedClip && (
          <>
            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  Nombre del proyecto
                </span>
                <input
                  type="text"
                  value={project.metadata.name}
                  onChange={(e) => updateProjectSettings({}, e.target.value)}
                  className="w-full h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12.5px] focus:border-[var(--bc-accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  Resolución
                </span>
                <select
                  value={currentResPresetId}
                  onChange={(e) => {
                    const preset = RESOLUTION_PRESETS.find((p) => p.id === e.target.value);
                    if (preset) updateProjectSettings({ resolution: preset.resolution });
                  }}
                  className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px]"
                >
                  {RESOLUTION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  {currentResPresetId === 'custom' && (
                    <option value="custom">
                      {project.settings.resolution.width} × {project.settings.resolution.height}
                    </option>
                  )}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  FPS
                </span>
                <select
                  value={project.settings.frameRate.label}
                  onChange={(e) => {
                    const fr = FRAME_RATE_PRESETS.find((f) => f.label === e.target.value);
                    if (fr) updateProjectSettings({ frameRate: fr });
                  }}
                  className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px] tabular-nums"
                >
                  {FRAME_RATE_PRESETS.map((fr) => (
                    <option key={fr.label} value={fr.label}>
                      {fr.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-[11.5px] font-medium text-[var(--bc-text-secondary)]">
                  Color de fondo
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={project.settings.backgroundColor}
                    onChange={(e) => updateProjectSettings({ backgroundColor: e.target.value })}
                    className="h-8 w-10 rounded border border-[var(--bc-border)] bg-transparent"
                  />
                  <span className="font-mono-tabular text-[12px] text-[var(--bc-text-secondary)]">
                    {project.settings.backgroundColor}
                  </span>
                </div>
              </label>
            </div>

            <div className="pt-3 border-t border-[var(--bc-border)] divide-y divide-[var(--bc-border-subtle)]">
              <InspectorRow
                label="Relación"
                value={formatAspectRatio(project.settings.resolution.width, project.settings.resolution.height)}
              />
              <InspectorRow label="Esquema" value={`.bcut v${project.schemaVersion}`} />
              <InspectorRow label="Recursos" value={`${project.media.length}`} />
              <InspectorRow label="Sin conexión" value={`${missingCount}`} />
              <InspectorRow label="Pistas" value={`${project.timeline.tracks.length}`} />
              <InspectorRow label="Clips" value={`${project.timeline.items.length}`} />
              <InspectorRow label="Secciones" value={`${(project.timeline.sections ?? []).length}`} />
              <InspectorRow label="Ubicación" value={projectFilePath ?? 'Sin guardar aún'} />
            </div>
          </>
        )}

        {/* Linked media details */}
        {selectedMedia && (
          <>
            <div className="space-y-3">
              {selectedMedia.thumbnailDataUrl && (
                <div className="rounded overflow-hidden border border-[var(--bc-border)] bg-black">
                  <img
                    src={selectedMedia.thumbnailDataUrl}
                    alt={selectedMedia.displayName}
                    className="w-full h-32 object-contain"
                  />
                </div>
              )}
              <div>
                <p className="text-[13px] font-medium break-words">{selectedMedia.displayName}</p>
                <p className="text-[11.5px] text-[var(--bc-text-muted)] capitalize mt-0.5">
                  {selectedMedia.type} · {selectedMedia.availability}
                </p>
              </div>
              {selectedMedia.availability === 'missing' && (
                <div
                  className="p-2.5 rounded border space-y-2"
                  style={{ backgroundColor: 'var(--bc-danger-bg)', borderColor: 'var(--bc-danger-border)' }}
                >
                  <div className="flex items-start gap-2 text-[11.5px]" style={{ color: 'var(--bc-danger-text)' }}>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{selectedMedia.availabilityError ?? 'Archivo no encontrado.'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void relinkMedia(selectedMedia.id)}
                    className="w-full h-7 flex items-center justify-center gap-1.5 rounded text-white text-[12px] font-medium"
                    style={{ backgroundColor: 'var(--bc-accent)' }}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Revincular recurso</span>
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => addMediaToTimeline(selectedMedia.id)}
                className="w-full h-8 flex items-center justify-center gap-1.5 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border-strong)] text-[12px] font-medium hover:bg-[var(--bc-bg-hover)]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir a la línea de tiempo</span>
              </button>
            </div>
            <div className="pt-3 border-t border-[var(--bc-border)] divide-y divide-[var(--bc-border-subtle)]">
              <InspectorRow label="Ruta original" value={selectedMedia.originalPath} />
              <InspectorRow label="Tamaño" value={formatFileSize(selectedMedia.fileSizeBytes)} />
              {selectedMedia.durationTicks !== null && (
                <InspectorRow label="Duración" value={formatShortDuration(selectedMedia.durationTicks)} />
              )}
              {selectedMedia.width !== null && selectedMedia.height !== null && (
                <InspectorRow label="Dimensiones" value={`${selectedMedia.width} × ${selectedMedia.height}`} />
              )}
              {selectedMedia.containerInfo && (
                <InspectorRow label="Contenedor" value={selectedMedia.containerInfo.format} />
              )}
              {selectedMedia.videoInfo?.codec && (
                <InspectorRow label="Códec vídeo" value={selectedMedia.videoInfo.codec} />
              )}
              {selectedMedia.audioInfo?.codec && (
                <InspectorRow label="Códec audio" value={selectedMedia.audioInfo.codec} />
              )}
            </div>
          </>
        )}

        {/* Selected Clip or Effect */}
        {selectedClip && (
          <>
            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-[11.5px] font-medium text-[var(--bc-text-secondary)]">Nombre</span>
                <input
                  type="text"
                  value={selectedClip.name}
                  onChange={(e) => updateClip(selectedClip.id, { name: e.target.value })}
                  className="w-full h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12.5px]"
                />
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateClip(selectedClip.id, { enabled: !selectedClip.enabled }, 'Alternar visibilidad')}
                  className="flex-1 h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-[11.5px]"
                >
                  {selectedClip.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{selectedClip.enabled ? 'Visible' : 'Oculto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateClip(selectedClip.id, { locked: !selectedClip.locked }, 'Alternar bloqueo')}
                  className="flex-1 h-7 flex items-center justify-center gap-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-[11.5px]"
                >
                  {selectedClip.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{selectedClip.locked ? 'Bloqueado' : 'Libre'}</span>
                </button>
              </div>

              {selectedClipSource?.availability === 'missing' && (
                <button
                  type="button"
                  onClick={() => void relinkMedia(selectedClipSource.id)}
                  className="w-full h-7 flex items-center justify-center gap-1.5 rounded text-white text-[12px] font-medium"
                  style={{ backgroundColor: 'var(--bc-accent)' }}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Revincular recurso</span>
                </button>
              )}

              <div className="divide-y divide-[var(--bc-border-subtle)] pt-1">
                <InspectorRow label="Inicio" value={formatTimecode(selectedClip.startTicks, project.settings.frameRate)} />
                <InspectorRow label="Duración" value={formatTimecode(selectedClip.durationTicks, project.settings.frameRate)} />
              </div>
            </div>

            {/* Text specific controls */}
            {selectedClip.type === 'text' && (
              <div className="pt-3 border-t border-[var(--bc-border)] space-y-2.5">
                <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">Texto</h3>
                <textarea
                  rows={2}
                  value={selectedClip.textContent}
                  onChange={(e) => updateClip(selectedClip.id, { textContent: e.target.value })}
                  className="w-full p-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12.5px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Tamaño (px)</span>
                    <input
                      type="number"
                      min={12}
                      max={320}
                      value={selectedClip.fontSizePx}
                      onChange={(e) => updateClip(selectedClip.id, { fontSizePx: Number(e.target.value) || 48 })}
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Color texto</span>
                    <input
                      type="color"
                      value={selectedClip.fillColor}
                      onChange={(e) => updateClip(selectedClip.id, { fillColor: e.target.value })}
                      className="w-full h-7 rounded border border-[var(--bc-border)]"
                    />
                  </label>
                </div>
                <label className="flex items-center justify-between text-[11.5px] text-[var(--bc-text-muted)]">
                  <span>Fondo de texto</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={selectedClip.backgroundColor || '#000000'}
                      onChange={(e) => updateClip(selectedClip.id, { backgroundColor: e.target.value })}
                      className="h-6 w-8 rounded border border-[var(--bc-border)]"
                    />
                    {selectedClip.backgroundColor && (
                      <button
                        type="button"
                        onClick={() => updateClip(selectedClip.id, { backgroundColor: '' })}
                        className="text-[11px] hover:underline"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </label>
              </div>
            )}

            {/* Shape specific controls */}
            {selectedClip.type === 'shape' && (
              <div className="pt-3 border-t border-[var(--bc-border)] space-y-2.5">
                <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">Forma</h3>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Ancho (px)</span>
                    <input
                      type="number"
                      min={4}
                      value={selectedClip.widthPx}
                      onChange={(e) => updateClip(selectedClip.id, { widthPx: Number(e.target.value) || 100 })}
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Alto (px)</span>
                    <input
                      type="number"
                      min={4}
                      value={selectedClip.heightPx}
                      onChange={(e) => updateClip(selectedClip.id, { heightPx: Number(e.target.value) || 100 })}
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Relleno</span>
                    <input
                      type="color"
                      value={selectedClip.fillColor}
                      onChange={(e) => updateClip(selectedClip.id, { fillColor: e.target.value })}
                      className="w-full h-7 rounded border border-[var(--bc-border)]"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Borde (px)</span>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={selectedClip.strokeWidthPx}
                      onChange={(e) => updateClip(selectedClip.id, { strokeWidthPx: Number(e.target.value) || 0 })}
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Transform */}
            {selectedClip.type !== 'audio' && (
              <div className="pt-3 border-t border-[var(--bc-border)] space-y-2.5">
                <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">Transformación</h3>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Pos X</span>
                    <input
                      type="number"
                      value={selectedClip.transform.x}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          transform: { ...selectedClip.transform, x: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                    <span>Pos Y</span>
                    <input
                      type="number"
                      value={selectedClip.transform.y}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          transform: { ...selectedClip.transform, y: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                  <div className="flex justify-between">
                    <span>Escala</span>
                    <span className="tabular-nums">{Math.round(selectedClip.transform.scaleX * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={3}
                    step={0.05}
                    value={selectedClip.transform.scaleX}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateClip(selectedClip.id, {
                        transform: { ...selectedClip.transform, scaleX: val, scaleY: val },
                      });
                    }}
                    className="w-full bc-slider"
                  />
                </label>
                <label className="block space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                  <div className="flex justify-between">
                    <span>Rotación</span>
                    <span className="tabular-nums">{Math.round(selectedClip.transform.rotationDeg)}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={selectedClip.transform.rotationDeg}
                    onChange={(e) =>
                      updateClip(selectedClip.id, {
                        transform: { ...selectedClip.transform, rotationDeg: Number(e.target.value) },
                      })
                    }
                    className="w-full bc-slider"
                  />
                </label>
                <label className="block space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                  <div className="flex justify-between">
                    <span>Opacidad</span>
                    <span className="tabular-nums">{Math.round(selectedClip.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={selectedClip.opacity}
                    onChange={(e) => updateClip(selectedClip.id, { opacity: Number(e.target.value) })}
                    className="w-full bc-slider"
                  />
                </label>
              </div>
            )}

            {/* Audio */}
            {(selectedClip.type === 'audio' || selectedClip.type === 'video') && (
              <div className="pt-3 border-t border-[var(--bc-border)] space-y-2">
                <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">Audio</h3>
                <label className="block space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                  <div className="flex justify-between">
                    <span>Ganancia</span>
                    <span className="tabular-nums">
                      {selectedClip.audio.gainDb >= 0 ? '+' : ''}
                      {selectedClip.audio.gainDb.toFixed(1)} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-24}
                    max={12}
                    step={0.5}
                    value={selectedClip.audio.gainDb}
                    onChange={(e) =>
                      updateClip(selectedClip.id, {
                        audio: { ...selectedClip.audio, gainDb: Number(e.target.value) },
                      })
                    }
                    className="w-full bc-slider"
                  />
                </label>
              </div>
            )}

            {/* Applied Effects */}
            <div className="pt-3 border-t border-[var(--bc-border)] space-y-2">
              <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">
                Efectos aplicados ({selectedClip.effects.length})
              </h3>
              {selectedClip.effects.length === 0 ? (
                <p className="text-[11px] text-[var(--bc-text-muted)]">
                  Añade efectos desde el panel izquierdo.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedClip.effects.map((fx) => {
                    const def = getCatalogItem(fx.effectId);
                    return (
                      <div
                        key={fx.id}
                        onClick={() => setSelection({ kind: 'effect', clipId: selectedClip.id, effectId: fx.id })}
                        className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-2"
                        style={
                          activeEffectInstance?.id === fx.id
                            ? { borderColor: 'var(--bc-accent)' }
                            : undefined
                        }
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="font-medium truncate">{def?.name ?? fx.effectId}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleEffectEnabled(selectedClip.id, fx.id);
                              }}
                              title={fx.enabled ? 'Desactivar' : 'Activar'}
                              className="text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]"
                            >
                              {fx.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeEffectFromClip(selectedClip.id, fx.id);
                              }}
                              title="Quitar efecto"
                              className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {def?.params.map((param) => (
                          <label key={param.key} className="block space-y-1 text-[11px] text-[var(--bc-text-muted)]">
                            <div className="flex justify-between">
                              <span>{param.label}</span>
                              <span className="tabular-nums">
                                {String(fx.parameters[param.key] ?? param.defaultValue)}
                                {param.unit ?? ''}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={param.min}
                              max={param.max}
                              step={param.step}
                              value={Number(fx.parameters[param.key] ?? param.defaultValue)}
                              onChange={(e) =>
                                updateEffectParameter(selectedClip.id, fx.id, param.key, Number(e.target.value))
                              }
                              className="w-full bc-slider"
                            />
                          </label>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Applied Transitions */}
            {selectedClip.transitions.length > 0 && (
              <div className="pt-3 border-t border-[var(--bc-border)] space-y-2">
                <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">
                  Transiciones ({selectedClip.transitions.length})
                </h3>
                {selectedClip.transitions.map((tr) => {
                  const def = getCatalogItem(tr.transitionId);
                  const sec = ticksToSeconds(tr.durationTicks);
                  return (
                    <div
                      key={tr.id}
                      className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {def?.name ?? tr.transitionId} ({tr.placement === 'in' ? 'Entrada' : 'Salida'})
                        </span>
                        <button
                          type="button"
                          onClick={() => removeTransitionFromClip(selectedClip.id, tr.id)}
                          className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <label className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                        <span>Duración (s)</span>
                        <input
                          type="number"
                          min={0.1}
                          max={5}
                          step={0.1}
                          value={Number(sec.toFixed(1))}
                          onChange={(e) =>
                            updateTransitionDuration(selectedClip.id, tr.id, Number(e.target.value) || 0.5)
                          }
                          className="w-16 h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right tabular-nums"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick actions */}
            <div className="pt-3 border-t border-[var(--bc-border)] grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => splitClipAtPlayhead(selectedClip.id)}
                className="h-8 flex items-center justify-center gap-1 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11.5px] hover:bg-[var(--bc-bg-hover)]"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Dividir</span>
              </button>
              <button
                type="button"
                onClick={duplicateSelectedClips}
                className="h-8 flex items-center justify-center gap-1 rounded bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11.5px] hover:bg-[var(--bc-bg-hover)]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                onClick={() => removeClip(selectedClip.id)}
                className="h-8 flex items-center justify-center gap-1 rounded border text-[11.5px]"
                style={{
                  backgroundColor: 'var(--bc-danger-bg)',
                  borderColor: 'var(--bc-danger-border)',
                  color: 'var(--bc-danger-text)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Borrar</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
