import { useMemo, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  Circle,
  Film,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Minus,
  Music,
  Plus,
  Search,
  Shapes,
  SlidersHorizontal,
  Square,
  Trash2,
  Type,
  UploadCloud,
} from 'lucide-react';
import { formatShortDuration } from '../core/timeline/timebase';
import {
  EFFECT_CATEGORIES,
  EFFECTS_CATALOG,
  type EffectCategoryId,
} from '../engines/effects/EffectsEngine';
import { useEditorStore, type LeftPanelTab } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { MediaReference, MediaType } from '../types/media';

const NAV_TABS: ReadonlyArray<{ id: LeftPanelTab; label: string; icon: typeof Film }> = [
  { id: 'media', label: 'Recursos', icon: Film },
  { id: 'effects', label: 'Efectos', icon: SlidersHorizontal },
  { id: 'transitions', label: 'Transic.', icon: Layers },
  { id: 'text', label: 'Texto', icon: Type },
  { id: 'shapes', label: 'Formas', icon: Shapes },
];

function MediaTypeIcon({ type }: { type: MediaType }) {
  if (type === 'audio') return <Music className="w-4 h-4 text-[#10B981]" />;
  if (type === 'image') return <ImageIcon className="w-4 h-4 text-[#8B5CF6]" />;
  return <Film className="w-4 h-4 text-[#3B82F6]" />;
}

export function LeftPanel() {
  const activeTab = useEditorStore((s) => s.activeLeftTab);
  const setActiveTab = useEditorStore((s) => s.setActiveLeftTab);
  const media = useEditorStore((s) => s.project.media);
  const selection = useEditorStore((s) => s.selection);
  const setSelection = useEditorStore((s) => s.setSelection);
  const importMediaFromDialog = useEditorStore((s) => s.importMediaFromDialog);
  const importMediaFromFiles = useEditorStore((s) => s.importMediaFromFiles);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const addTextLayer = useEditorStore((s) => s.addTextLayer);
  const addShapeLayer = useEditorStore((s) => s.addShapeLayer);
  const relinkMedia = useEditorStore((s) => s.relinkMedia);
  const removeMediaReference = useEditorStore((s) => s.removeMediaReference);
  const applyEffectToClip = useEditorStore((s) => s.applyEffectToClip);
  const applyTransitionToClip = useEditorStore((s) => s.applyTransitionToClip);
  const showThumbs = usePreferencesStore((s) => s.preferences.showThumbnailsInLibrary);

  const [filterType, setFilterType] = useState<'all' | MediaType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [effectCategory, setEffectCategory] = useState<EffectCategoryId | 'all'>('all');
  const [transitionPlacement, setTransitionPlacement] = useState<'in' | 'out'>('in');
  const [isDragOver, setIsDragOver] = useState(false);

  const selectedClipId =
    selection.kind === 'clip' || selection.kind === 'effect' ? selection.clipId : null;

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return media.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (q && !item.displayName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [media, filterType, searchQuery]);

  const filteredEffects = useMemo(
    () =>
      EFFECTS_CATALOG.filter((item) => {
        if (item.kind !== 'effect') return false;
        if (effectCategory !== 'all' && item.category !== effectCategory) return false;
        return true;
      }),
    [effectCategory]
  );

  const transitions = useMemo(
    () => EFFECTS_CATALOG.filter((item) => item.kind === 'transition'),
    []
  );

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void importMediaFromFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleMediaDragStart = (e: DragEvent<HTMLDivElement>, item: MediaReference) => {
    e.dataTransfer.setData('application/x-breathecut-media-id', item.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="w-[300px] shrink-0 flex bg-[var(--bc-bg-panel)] border-r border-[var(--bc-border)] min-h-0">
      {/* Compact navigation rail */}
      <nav
        aria-label="Herramientas"
        className="w-[68px] shrink-0 flex flex-col items-center gap-1.5 py-2.5 px-1.5 bg-[var(--bc-bg-rail)] border-r border-[var(--bc-border)] shadow-[inset_-1px_0_0_rgba(255,255,255,0.02)]"
      >
        {NAV_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={active ? 'page' : undefined}
              title={label}
              className="bc-family-rail-button w-[56px] min-h-[54px] py-2 flex flex-col items-center justify-center gap-1 text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-elevated)]"
            >
              <Icon className="w-[17px] h-[17px]" strokeWidth={1.8} />
              <span className="text-[9.5px] font-semibold leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active drawer */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {activeTab === 'media' && (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0">
              <h2 className="font-display text-[13px] font-semibold">Recursos</h2>
              <button
                type="button"
                onClick={() => void importMediaFromDialog()}
                className="flex items-center gap-1 h-7 px-2.5 rounded text-[12px] font-medium text-white whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--bc-accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Importar</span>
              </button>
            </div>

            {media.length > 0 && (
              <div className="px-3 pt-2.5 pb-2 space-y-2 border-b border-[var(--bc-border-subtle)] shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--bc-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar recurso…"
                    className="w-full h-7 pl-8 pr-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[12px] focus:border-[var(--bc-accent)] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {([
                    ['all', 'Todo'],
                    ['video', 'Vídeo'],
                    ['audio', 'Audio'],
                    ['image', 'Imagen'],
                  ] as const).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setFilterType(kind)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                        filterType === kind
                          ? 'bg-[var(--bc-bg-hover)] text-[var(--bc-text-primary)]'
                          : 'text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`flex-1 min-h-0 overflow-y-auto p-3 transition-colors ${
                isDragOver
                  ? 'bg-[var(--bc-accent-soft)] outline-1 outline-dashed outline-[var(--bc-accent)] -outline-offset-4'
                  : ''
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDragOver) setIsDragOver(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragOver(false);
              }}
              onDrop={handleDrop}
            >
              {media.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-3">
                  <UploadCloud className="w-7 h-7 text-[var(--bc-text-muted)] mb-3 stroke-[1.5]" />
                  <p className="text-[13px] font-medium">Sin recursos importados</p>
                  <p className="text-[12px] text-[var(--bc-text-muted)] mt-1 leading-relaxed">
                    Importa vídeos, imágenes o audio, o arrástralos aquí. Los archivos permanecen vinculados en su carpeta original.
                  </p>
                  <button
                    type="button"
                    onClick={() => void importMediaFromDialog()}
                    className="mt-4 h-8 px-3.5 rounded text-[12px] font-medium bg-[var(--bc-bg-elevated)] border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)]"
                  >
                    Explorar archivos
                  </button>
                </div>
              ) : filteredMedia.length === 0 ? (
                <p className="text-[12px] text-[var(--bc-text-muted)] text-center py-8">
                  Ningún recurso coincide con la búsqueda.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {filteredMedia.map((item) => {
                    const selected = selection.kind === 'media' && selection.mediaId === item.id;
                    const isMissing = item.availability === 'missing';
                    const isUnsupported = item.availability === 'unsupported';
                    const isAnalyzing = item.availability === 'analyzing';

                    const metaParts: string[] = [];
                    if (item.width && item.height) metaParts.push(`${item.width}×${item.height}`);
                    if (item.durationTicks) metaParts.push(formatShortDuration(item.durationTicks));
                    if (item.containerInfo?.format) metaParts.push(item.containerInfo.format);

                    return (
                      <div
                        key={item.id}
                        draggable={!isMissing}
                        onDragStart={(e) => handleMediaDragStart(e, item)}
                        onClick={() => setSelection({ kind: 'media', mediaId: item.id })}
                        onDoubleClick={() => addMediaToTimeline(item.id)}
                        className="rounded-md border p-2 transition-colors cursor-pointer"
                        style={{
                          backgroundColor: selected
                            ? 'var(--bc-accent-soft)'
                            : isMissing
                              ? 'var(--bc-danger-bg)'
                              : 'var(--bc-bg-elevated)',
                          borderColor: selected
                            ? 'var(--bc-accent)'
                            : isMissing
                              ? 'var(--bc-danger-border)'
                              : 'var(--bc-border)',
                        }}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-12 h-9 shrink-0 rounded overflow-hidden bg-[var(--bc-bg-stage)] border border-[var(--bc-border)] flex items-center justify-center">
                            {showThumbs && item.thumbnailDataUrl ? (
                              <img
                                src={item.thumbnailDataUrl}
                                alt={item.displayName}
                                className="w-full h-full object-cover"
                              />
                            ) : isAnalyzing ? (
                              <Loader2 className="w-3.5 h-3.5 text-[var(--bc-text-muted)] animate-spin" />
                            ) : (
                              <MediaTypeIcon type={item.type} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-medium truncate" title={item.displayName}>
                              {item.displayName}
                            </p>
                            <div className="flex items-center flex-wrap gap-x-1.5 text-[11px] text-[var(--bc-text-muted)] tabular-nums mt-0.5">
                              {isAnalyzing && <span>Analizando…</span>}
                              {isMissing && (
                                <span
                                  className="inline-flex items-center gap-1"
                                  style={{ color: 'var(--bc-danger-text)' }}
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  Sin conexión
                                </span>
                              )}
                              {isUnsupported && (
                                <span
                                  className="inline-flex items-center gap-1"
                                  style={{ color: 'var(--bc-warn-text)' }}
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  No compatible
                                </span>
                              )}
                              {!isAnalyzing && metaParts.length > 0 && (
                                <span>{metaParts.join(' · ')}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 mt-2 pt-1.5 border-t border-[var(--bc-border-subtle)]">
                          {isMissing ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void relinkMedia(item.id);
                              }}
                              className="flex items-center gap-1 text-[11px] font-medium"
                              style={{ color: 'var(--bc-danger-text)' }}
                            >
                              <Link2 className="w-3 h-3" />
                              <span>Revincular</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                addMediaToTimeline(item.id);
                              }}
                              className="flex items-center gap-1 text-[11px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)]"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Añadir a pista</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeMediaReference(item.id);
                            }}
                            title="Quitar del proyecto"
                            aria-label={`Eliminar ${item.displayName}`}
                            className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'effects' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-2">
              <h2 className="font-display text-[13px] font-semibold">Efectos</h2>
              <select
                value={effectCategory}
                onChange={(e) => setEffectCategory(e.target.value as EffectCategoryId | 'all')}
                className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px]"
              >
                <option value="all">Todas las categorías</option>
                {EFFECT_CATEGORIES.filter((c) => c.id !== 'transition').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
              {!selectedClipId && (
                <p className="text-[11.5px] text-[var(--bc-text-muted)] pb-2">
                  Selecciona un clip o arrastra un efecto disponible sobre la línea de tiempo.
                </p>
              )}
              {filteredEffects.map((fx) => (
                <div
                  key={fx.id}
                  draggable={fx.implemented}
                  onDragStart={(e) => {
                    if (!fx.implemented) return;
                    e.dataTransfer.setData('application/x-breathecut-effect-id', fx.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  className="p-2.5 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-medium leading-tight">{fx.name}</span>
                    <span
                      className="text-[10.5px] shrink-0"
                      style={{ color: fx.implemented ? 'var(--bc-ok-text)' : 'var(--bc-warn-text)' }}
                    >
                      {fx.implemented ? 'Disponible' : 'Pendiente'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--bc-text-muted)] leading-snug">
                    {fx.description}
                  </p>
                  {fx.implemented && (
                    <button
                      type="button"
                      disabled={!selectedClipId}
                      onClick={() => selectedClipId && applyEffectToClip(selectedClipId, fx.id)}
                      className="h-6 px-2 rounded text-[11px] font-medium border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-40"
                    >
                      Aplicar al clip
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'transitions' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-2">
              <h2 className="font-display text-[13px] font-semibold">Transiciones</h2>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTransitionPlacement('in')}
                  className={`flex-1 h-7 rounded font-medium border ${
                    transitionPlacement === 'in'
                      ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                      : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)]'
                  }`}
                >
                  Entrada
                </button>
                <button
                  type="button"
                  onClick={() => setTransitionPlacement('out')}
                  className={`flex-1 h-7 rounded font-medium border ${
                    transitionPlacement === 'out'
                      ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                      : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)]'
                  }`}
                >
                  Salida
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
              {transitions.map((tr) => (
                <div
                  key={tr.id}
                  className="p-2.5 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium">{tr.name}</span>
                    <span className="text-[10.5px]" style={{ color: 'var(--bc-ok-text)' }}>
                      Disponible
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--bc-text-muted)] leading-snug">
                    {tr.description}
                  </p>
                  <button
                    type="button"
                    disabled={!selectedClipId}
                    onClick={() =>
                      selectedClipId && applyTransitionToClip(selectedClipId, tr.id, transitionPlacement)
                    }
                    className="h-6 px-2 rounded text-[11px] font-medium border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-40"
                  >
                    Aplicar en {transitionPlacement === 'in' ? 'entrada' : 'salida'}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'text' && (
          <div className="flex-1 flex flex-col">
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)]">
              <h2 className="font-display text-[13px] font-semibold">Texto y títulos</h2>
            </div>
            <div className="p-3 space-y-2">
              <button
                type="button"
                onClick={() => addTextLayer('Título principal')}
                className="w-full p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left transition-colors"
              >
                <div className="font-display text-[15px] font-semibold">Título principal</div>
                <div className="text-[11px] text-[var(--bc-text-muted)] mt-0.5">
                  Inserta una capa de texto editable en el cabezal
                </div>
              </button>
              <button
                type="button"
                onClick={() => addTextLayer('Subtítulo')}
                className="w-full p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left transition-colors"
              >
                <div className="text-[13px] font-medium">Subtítulo</div>
                <div className="text-[11px] text-[var(--bc-text-muted)] mt-0.5">
                  Capa ligera editable desde el inspector derecho
                </div>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'shapes' && (
          <div className="flex-1 flex flex-col">
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)]">
              <h2 className="font-display text-[13px] font-semibold">Elementos y formas</h2>
            </div>
            <div className="p-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => addShapeLayer('rectangle')}
                className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex flex-col items-center gap-1.5"
              >
                <Square className="w-5 h-5" />
                <span className="text-[11.5px]">Rectángulo</span>
              </button>
              <button
                type="button"
                onClick={() => addShapeLayer('rounded-rect')}
                className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex flex-col items-center gap-1.5"
              >
                <Square className="w-5 h-5 rounded" />
                <span className="text-[11.5px]">Tarjeta</span>
              </button>
              <button
                type="button"
                onClick={() => addShapeLayer('ellipse')}
                className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex flex-col items-center gap-1.5"
              >
                <Circle className="w-5 h-5" />
                <span className="text-[11.5px]">Elipse</span>
              </button>
              <button
                type="button"
                onClick={() => addShapeLayer('line')}
                className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex flex-col items-center gap-1.5"
              >
                <Minus className="w-5 h-5" />
                <span className="text-[11.5px]">Línea</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
