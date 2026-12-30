import { useMemo, useState } from 'react';
import {
  Calculator,
  Clock,
  FilePlus2,
  FolderInput,
  FolderOpen,
  Film,
  History,
  Search,
  Settings,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import { formatShortDuration } from '../core/timeline/timebase';
import { useEditorStore } from '../stores/editorStore';
import type { SavedProjectSummary } from '../services/projectLibrary';
import { AppLogo } from './AppLogo';
import { ChangelogModal } from './ChangelogModal';

export function ProjectHub() {
  const savedProjects = useEditorStore((s) => s.savedProjects);
  const currentProjectName = useEditorStore((s) => s.project.metadata.name);
  const currentClipCount = useEditorStore((s) => s.project.timeline.items.length);

  const setNewProjectModalOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const setSettingsModalOpen = useEditorStore((s) => s.setSettingsModalOpen);
  const setBudgetModalOpen = useEditorStore((s) => s.setBudgetModalOpen);
  const setCurrentView = useEditorStore((s) => s.setCurrentView);
  const openProject = useEditorStore((s) => s.openProject);
  const importProjectToLibrary = useEditorStore((s) => s.importProjectToLibrary);
  const openSavedProject = useEditorStore((s) => s.openSavedProject);
  const deleteProjectFromLibrary = useEditorStore((s) => s.deleteProjectFromLibrary);

  const [query, setQuery] = useState('');
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'duration'>('recent');
  const [confirmDelete, setConfirmDelete] = useState<SavedProjectSummary | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = savedProjects.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.storageLocation.toLowerCase().includes(q) ||
        p.resolutionLabel.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'es');
      if (sortBy === 'duration') return b.durationTicks - a.durationTicks;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [savedProjects, query, sortBy]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--bc-bg-base)] text-[var(--bc-text-primary)] overflow-hidden">
      {/* Clean top bar aligned with editor family */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-6 px-6 bg-[var(--bc-bg-panel)] border-b border-[var(--bc-border)]">
        <div className="flex items-center gap-2.5 shrink-0">
          <AppLogo size={28} />
          <span className="font-display font-semibold text-[15px] tracking-tight whitespace-nowrap">
            BreatheCut
          </span>
          <span className="text-[11px] text-[var(--bc-text-muted)] whitespace-nowrap">
            by layCO
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-md text-[12.5px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Presupuesto</span>
          </button>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12.5px] font-semibold text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            <span>Novedades</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[12.5px] font-semibold text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Configuración</span>
          </button>
          {currentClipCount > 0 && (
            <button
              type="button"
              onClick={() => setCurrentView('editor')}
              className="flex items-center gap-1.5 h-8 px-3 rounded-md text-[12.5px] font-medium border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
            >
              <span>Volver a {currentProjectName}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main project hub content */}
      <main className="flex-1 min-h-0 overflow-y-auto px-6 py-8">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Primary actions */}
          <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--bc-border)]">
            <div className="space-y-1.5">
              <h1 className="font-display text-[26px] font-semibold tracking-tight">
                Proyectos
              </h1>
              <p className="text-[13.5px] text-[var(--bc-text-secondary)]">
                Crea, abre o gestiona tus secuencias de vídeo locales en formato .bcut.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setNewProjectModalOpen(true)}
                className="flex items-center gap-2 h-9 px-4 rounded-md text-[13px] font-medium text-white transition-colors whitespace-nowrap"
                style={{ backgroundColor: 'var(--bc-accent)' }}
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Nuevo proyecto</span>
              </button>
              <button
                type="button"
                onClick={() => void openProject()}
                className="flex items-center gap-2 h-9 px-3.5 rounded-md text-[13px] font-medium bg-[var(--bc-bg-panel)] border border-[var(--bc-border-strong)] text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Abrir archivo</span>
              </button>
              <button
                type="button"
                onClick={() => void importProjectToLibrary()}
                className="flex items-center gap-2 h-9 px-3.5 rounded-md text-[13px] font-medium bg-[var(--bc-bg-panel)] border border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
              >
                <FolderInput className="w-4 h-4" />
                <span>Importar .bcut</span>
              </button>
            </div>
          </section>

          {/* Search & sort toolbar */}
          {savedProjects.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[var(--bc-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por nombre, ruta o resolución…"
                  className="w-full h-9 pl-9 pr-3 rounded-md bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[13px] text-[var(--bc-text-primary)] placeholder:text-[var(--bc-text-muted)] focus:border-[var(--bc-accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 text-[12px]">
                <span className="text-[var(--bc-text-muted)]">Ordenar:</span>
                {([
                  ['recent', 'Recientes'],
                  ['name', 'Nombre'],
                  ['duration', 'Duración'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSortBy(key)}
                    className={`h-8 px-2.5 rounded-md font-medium transition-colors ${
                      sortBy === key
                        ? 'bg-[var(--bc-bg-elevated)] text-[var(--bc-text-primary)] border border-[var(--bc-border-strong)]'
                        : 'text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Project cards or honest empty state */}
          {savedProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-20 px-6 border border-dashed border-[var(--bc-border-strong)] rounded-lg bg-[var(--bc-bg-panel)]">
              <Film className="w-10 h-10 text-[var(--bc-text-muted)] mb-4 stroke-[1.4]" />
              <h2 className="font-display text-[17px] font-semibold">
                Aún no tienes proyectos guardados
              </h2>
              <p className="text-[13px] text-[var(--bc-text-secondary)] max-w-md mt-1.5 leading-relaxed">
                Crea tu primer proyecto para empezar a editar, o abre un archivo <span className="font-mono-tabular">.bcut</span> existente desde tu equipo.
              </p>
              <div className="flex items-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setNewProjectModalOpen(true)}
                  className="h-9 px-4 rounded-md text-[13px] font-medium text-white"
                  style={{ backgroundColor: 'var(--bc-accent)' }}
                >
                  Crear primer proyecto
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentView('editor')}
                  className="h-9 px-4 rounded-md text-[13px] font-medium border border-[var(--bc-border-strong)] text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)]"
                >
                  Ir al editor vacío
                </button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-[13px] text-[var(--bc-text-muted)] py-12 text-center">
              Ningún proyecto coincide con «{query}».
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((proj) => (
                <article
                  key={proj.id}
                  onClick={() => void openSavedProject(proj)}
                  className="group cursor-pointer rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-panel)] hover:border-[var(--bc-accent)] transition-colors overflow-hidden flex flex-col"
                >
                  <div className="aspect-video w-full bg-[var(--bc-bg-stage)] border-b border-[var(--bc-border)] flex items-center justify-center overflow-hidden">
                    {proj.thumbnailDataUrl ? (
                      <img
                        src={proj.thumbnailDataUrl}
                        alt={proj.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-[var(--bc-text-muted)]">
                        <Film className="w-6 h-6 stroke-[1.4]" />
                        <span className="text-[11px] font-mono-tabular">
                          {proj.resolutionLabel} · {proj.aspectRatio}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-[14px] font-semibold truncate">
                        {proj.name}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDelete(proj);
                        }}
                        title="Eliminar proyecto"
                        aria-label={`Eliminar ${proj.name}`}
                        className="h-7 w-7 shrink-0 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)] hover:bg-[var(--bc-danger-bg)] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-[11.5px] text-[var(--bc-text-secondary)] tabular-nums flex flex-wrap gap-x-1.5">
                      <span>{proj.resolutionLabel}</span>
                      <span>·</span>
                      <span>{proj.frameRateLabel}</span>
                      <span>·</span>
                      <span>{proj.clipCount} clip{proj.clipCount === 1 ? '' : 's'}</span>
                    </div>

                    <div className="mt-auto pt-2 border-t border-[var(--bc-border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--bc-text-muted)]">
                      <span className="flex items-center gap-1 truncate" title={proj.storageLocation}>
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{new Date(proj.updatedAt).toLocaleDateString('es-ES')}</span>
                      </span>
                      <span className="font-mono-tabular shrink-0">
                        {formatShortDuration(proj.durationTicks)}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Inline delete confirmation modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] p-5 shadow-2xl space-y-4">
            <h3 className="font-display text-[15px] font-semibold">
              ¿Eliminar «{confirmDelete.name}»?
            </h3>
            <p className="text-[12.5px] text-[var(--bc-text-secondary)] leading-relaxed">
              Se eliminará del registro de proyectos recientes y guardados de BreatheCut. Los archivos originales de vídeo, audio e imagen en tu disco no se modificarán.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="h-8 px-3 rounded text-[12.5px] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProjectFromLibrary(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="h-8 px-3.5 rounded text-[12.5px] font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C]"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
    </div>
  );
}
