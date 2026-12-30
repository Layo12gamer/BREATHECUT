import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Eye,
  Heart,
  Play,
  Search,
  Sliders,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  TEMPLATE_CATEGORIES,
  VIRAL_TEMPLATE_CATALOG,
  type TemplateCategory,
  type ViralTemplateDefinition,
} from '../../engines/templates/TemplateCatalog';
import { useEditorStore } from '../../stores/editorStore';

const FAVORITES_STORAGE_KEY = 'breathecut:template_favorites:v1';
const RECENT_STORAGE_KEY = 'breathecut:template_recent:v1';

function loadStringList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveStringList(key: string, items: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function KineticTemplateStage({
  template,
  compact = true,
  tickMs,
}: {
  template: ViralTemplateDefinition;
  compact?: boolean;
  tickMs: number;
}) {
  const { previewStyle } = template;
  const lines = previewStyle.sampleLines;
  const stepMs = template.isBratStyle ? 1100 : 1650;
  const lineIdx = Math.floor(tickMs / stepMs) % Math.max(1, lines.length);
  const currentLine = lines[lineIdx] ?? template.name;
  const displayLine =
    previewStyle.textCase === 'lowercase'
      ? currentLine.toLowerCase()
      : previewStyle.textCase === 'uppercase'
        ? currentLine.toUpperCase()
        : currentLine;

  const phase = (tickMs % 1200) / 1200;
  const pulseScale =
    previewStyle.animStyle === 'pulse' || previewStyle.animStyle === 'beat-step'
      ? 1 + Math.sin(phase * Math.PI * 2) * 0.05
      : 1;
  const slideOffset =
    previewStyle.animStyle === 'horizontal-shift'
      ? Math.sin(phase * Math.PI * 2) * 10
      : 0;

  const bgStyle: React.CSSProperties =
    previewStyle.bgKind === 'radial'
      ? {
          background: `radial-gradient(circle at 50% 42%, ${previewStyle.primaryColor}, ${previewStyle.secondaryColor})`,
        }
      : previewStyle.bgKind === 'linear'
        ? {
            background: `linear-gradient(145deg, ${previewStyle.primaryColor}, ${previewStyle.secondaryColor})`,
          }
        : {
            backgroundColor: previewStyle.primaryColor,
          };

  const bars = useMemo(() => [0.45, 0.82, 0.6, 0.95, 0.52, 0.88, 0.68, 0.4, 0.78, 0.56], []);

  return (
    <div
      className={`relative w-full overflow-hidden flex flex-col items-center justify-center select-none ${
        compact ? 'h-44 rounded-lg' : 'h-80 rounded-xl'
      }`}
      style={bgStyle}
    >
      {/* Subtle VHS / Glitch visual indicator layer matching actual template overlay */}
      {previewStyle.overlayEffect === 'vhs-tape' && (
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 4px)',
          }}
        />
      )}
      {previewStyle.overlayEffect === 'digital-glitch' && (
        <div
          className="absolute inset-x-0 h-2 opacity-35 pointer-events-none"
          style={{
            top: `${Math.round(((tickMs / 25) % 85) + 5)}%`,
            backgroundColor: previewStyle.accentColor,
          }}
        />
      )}

      {/* Animated particles dots when template uses particles */}
      {previewStyle.particles && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[14, 28, 46, 63, 78, 88].map((leftPct, i) => {
            const topPct = ((tickMs / (45 + i * 9) + i * 19) % 92) + 4;
            return (
              <span
                key={leftPct}
                className="absolute rounded-full"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: compact ? 4 : 6,
                  height: compact ? 4 : 6,
                  backgroundColor: previewStyle.accentColor,
                  opacity: 0.55,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Main kinetic typography line */}
      <div
        className="px-4 text-center transition-transform duration-150 will-change-transform"
        style={{
          transform: `scale(${pulseScale.toFixed(3)}) translateX(${slideOffset.toFixed(1)}px)`,
          color: previewStyle.textColor,
          fontFamily: previewStyle.fontFamily,
          fontWeight: template.isBratStyle ? 500 : 700,
          letterSpacing: template.isBratStyle ? '-0.02em' : '0.01em',
          filter: template.isBratStyle ? 'blur(0.35px)' : undefined,
        }}
      >
        <p
          className={compact ? 'text-lg leading-tight font-semibold' : 'text-3xl leading-tight font-bold'}
          style={{
            textShadow:
              previewStyle.overlayEffect === 'digital-glitch'
                ? `2px 0 ${previewStyle.accentColor}, -2px 0 #38BDF8`
                : undefined,
          }}
        >
          {displayLine}
        </p>
      </div>

      {/* Live audio bars when visualizerStyle is enabled */}
      {previewStyle.visualizerStyle && (
        <div className="absolute bottom-3 inset-x-0 flex items-end justify-center gap-1 h-7 px-6">
          {bars.map((baseH, idx) => {
            const h = Math.max(
              22,
              Math.round((baseH * 0.65 + 0.35 * Math.abs(Math.sin(tickMs / 180 + idx * 0.9))) * 100)
            );
            return (
              <span
                key={idx}
                className="w-1 rounded-t"
                style={{
                  height: `${h}%`,
                  backgroundColor: previewStyle.accentColor,
                  opacity: 0.9,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Subtle caption strip preview */}
      {previewStyle.captionStyle && !previewStyle.visualizerStyle && (
        <div
          className="absolute bottom-3 px-2.5 py-1 rounded text-[11px] font-semibold"
          style={{
            backgroundColor: 'rgba(0,0,0,0.65)',
            color: previewStyle.accentColor,
          }}
        >
          {displayLine}
        </div>
      )}
    </div>
  );
}

export function TemplatesCenter() {
  const setTemplateWizardTemplateId = useEditorStore((s) => s.setTemplateWizardTemplateId);

  const [category, setCategory] = useState<TemplateCategory>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadStringList(FAVORITES_STORAGE_KEY));
  const [recentIds, setRecentIds] = useState<string[]>(() => loadStringList(RECENT_STORAGE_KEY));
  const [previewTemplate, setPreviewTemplate] = useState<ViralTemplateDefinition | null>(null);
  const [tickMs, setTickMs] = useState(0);

  // Shared animation clock so every template card stays alive cleanly at ~20fps
  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => {
      setTickMs(performance.now() - start);
    }, 65);
    return () => window.clearInterval(id);
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const tpl of VIRAL_TEMPLATE_CATALOG) {
      for (const t of tpl.tags) set.add(t);
    }
    return ['all', ...Array.from(set).sort()];
  }, []);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VIRAL_TEMPLATE_CATALOG.filter((tpl) => {
      if (category !== 'Todas' && tpl.category !== category) return false;
      if (onlyFavorites && !favorites.includes(tpl.id)) return false;
      if (selectedTag !== 'all' && !tpl.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${tpl.name} ${tpl.category} ${tpl.description} ${tpl.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, searchQuery, selectedTag, onlyFavorites, favorites]);

  const toggleFavorite = (tplId: string) => {
    const next = favorites.includes(tplId)
      ? favorites.filter((id) => id !== tplId)
      : [tplId, ...favorites];
    setFavorites(next);
    saveStringList(FAVORITES_STORAGE_KEY, next);
  };

  const handleUseTemplate = (tpl: ViralTemplateDefinition) => {
    const nextRecent = [tpl.id, ...recentIds.filter((id) => id !== tpl.id)].slice(0, 8);
    setRecentIds(nextRecent);
    saveStringList(RECENT_STORAGE_KEY, nextRecent);
    setPreviewTemplate(null);
    setTemplateWizardTemplateId(tpl.id);
  };

  const recentTemplates = useMemo(
    () =>
      recentIds
        .map((id) => VIRAL_TEMPLATE_CATALOG.find((t) => t.id === id))
        .filter((t): t is ViralTemplateDefinition => Boolean(t)),
    [recentIds]
  );

  return (
    <div className="space-y-6">
      {/* Header & Search Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--bc-text-primary)] tracking-tight">
            Centro de Plantillas Editables
          </h2>
          <p className="text-sm text-[var(--bc-text-muted)] mt-1">
            Selecciona una estética, introduce tu letra o multimedia y abre un proyecto totalmente editable en la línea de tiempo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[230px]">
            <Search className="w-4 h-4 text-[var(--bc-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar plantilla, estilo o etiqueta..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-xs text-[var(--bc-text-primary)] focus:outline-none focus:border-[var(--bc-accent)]"
            />
          </div>

          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            aria-label="Filtrar por etiqueta"
            className="h-9 px-3 rounded-lg bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-xs text-[var(--bc-text-primary)]"
          >
            <option value="all">Todas las etiquetas</option>
            {allTags
              .filter((t) => t !== 'all')
              .map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              onlyFavorites
                ? 'bg-[var(--bc-accent-soft)] border-[var(--bc-accent)] text-[var(--bc-text-primary)]'
                : 'bg-[var(--bc-bg-surface)] border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Favoritas ({favorites.length})</span>
          </button>
        </div>
      </div>

      {/* Interactive Category Segmented Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)]'
                  : 'bg-[var(--bc-bg-surface)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)] border border-[var(--bc-border-subtle)]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Recently Used Templates */}
      {recentTemplates.length > 0 && category === 'Todas' && !searchQuery && !onlyFavorites && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[var(--bc-text-secondary)]">
            Usadas recientemente
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recentTemplates.slice(0, 3).map((tpl) => (
              <div
                key={`recent-${tpl.id}`}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--bc-text-primary)] truncate">
                    {tpl.name}
                  </div>
                  <div className="text-[11px] text-[var(--bc-text-muted)] truncate mt-0.5">
                    {tpl.category} · {tpl.aspectRatio} · {tpl.recommendedDurationSec}s
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleUseTemplate(tpl)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Reutilizar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Templates Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="p-10 rounded-xl border border-dashed border-[var(--bc-border)] text-center space-y-2">
          <p className="text-sm font-medium text-[var(--bc-text-primary)]">
            No se encontraron plantillas con esos filtros
          </p>
          <p className="text-xs text-[var(--bc-text-muted)]">
            Prueba limpiando el buscador o seleccionando otra categoría.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('Todas');
              setSearchQuery('');
              setSelectedTag('all');
              setOnlyFavorites(false);
            }}
            className="mt-2 px-4 py-2 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-xs font-medium hover:bg-[var(--bc-bg-hover)]"
          >
            Restablecer filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTemplates.map((tpl) => {
            const isFav = favorites.includes(tpl.id);
            return (
              <article
                key={tpl.id}
                className="flex flex-col rounded-xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border)] p-3.5 gap-3 transition-colors hover:border-[var(--bc-border-strong)]"
              >
                <div className="relative group">
                  <KineticTemplateStage template={tpl} compact tickMs={tickMs} />
                  <button
                    type="button"
                    onClick={() => toggleFavorite(tpl.id)}
                    aria-label={isFav ? 'Quitar de favoritas' : 'Guardar en favoritas'}
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-black/55 hover:bg-black/75 flex items-center justify-center text-white transition-colors"
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>
                </div>

                <div className="flex-1 flex flex-col gap-1.5">
                  <div className="text-xs text-[var(--bc-text-muted)] flex items-center gap-1.5 tabular-nums">
                    <span className="truncate">{tpl.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.aspectRatio}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.recommendedDurationSec}s</span>
                  </div>

                  <h3 className="text-sm font-semibold text-[var(--bc-text-primary)] leading-snug">
                    {tpl.name}
                  </h3>

                  <p className="text-xs text-[var(--bc-text-muted)] line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>

                  {tpl.supportsAudioReactive && (
                    <div className="text-[11px] text-[var(--bc-accent)] flex items-center gap-1 mt-0.5">
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Sincronización reactiva al audio</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-[var(--bc-border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(tpl)}
                    className="flex-1 h-9 px-3 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] border border-[var(--bc-border)] text-xs font-medium text-[var(--bc-text-primary)] flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Previsualizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUseTemplate(tpl)}
                    className="flex-1 h-9 px-3 rounded-lg bg-[var(--bc-accent)] hover:opacity-95 text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Usar plantilla</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Live Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--bc-text-muted)] flex items-center gap-2 tabular-nums">
                  <span>{previewTemplate.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Formato {previewTemplate.aspectRatio}</span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {previewTemplate.recommendedDurationSec}s recomendados
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[var(--bc-text-primary)] mt-1">
                  {previewTemplate.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                aria-label="Cerrar previsualización"
                className="w-9 h-9 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center text-[var(--bc-text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <KineticTemplateStage template={previewTemplate} compact={false} tickMs={tickMs} />

            <div className="space-y-2 text-xs text-[var(--bc-text-secondary)]">
              <p>{previewTemplate.description}</p>
              <div className="text-[11px] text-[var(--bc-text-muted)]">
                Etiquetas: {previewTemplate.tags.map((t) => `#${t}`).join(' · ')}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--bc-border-subtle)]">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-xs font-medium text-[var(--bc-text-primary)]"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => handleUseTemplate(previewTemplate)}
                className="h-9 px-4 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-2"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Personalizar y crear proyecto</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
