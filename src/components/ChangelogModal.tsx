import { useEffect } from 'react';
import { CheckCircle2, ExternalLink, History, Sparkles, Wrench, X } from 'lucide-react';

type ChangelogModalProps = { open: boolean; onClose: () => void };

const RELEASES = [
  {
    version: '1.0.1',
    title: 'Identidad visual layCO y mejoras de interfaz',
    date: '30 dic 2026',
    summary: 'BreatheCut adopta la experiencia visual de Print App.',
    groups: [
      {
        label: 'Interfaz y navegación',
        kind: 'improved',
        items: [
          'Se adapta la paleta global al lenguaje visual lavanda y violeta de Print App.',
          'Se refina la barra lateral de herramientas con estados activos e indicador de selección.',
          'Se actualiza la presentación y navegación lateral de Configuración.',
        ],
      },
      {
        label: 'Novedades',
        kind: 'added',
        items: [
          'Se incorpora el historial de cambios con una presentación integrada en la interfaz.',
          'El historial se puede abrir desde el menú de proyectos, el editor y Configuración.',
        ],
      },
    ],
  },
  {
    version: '1.0.0',
    title: 'Primera versión oficial',
    date: '30 dic 2026',
    summary: 'Inicio de la línea estable de BreatheCut.',
    groups: [
      {
        label: 'Novedades',
        kind: 'added',
        items: [
          'Se establece la primera versión estable de BreatheCut.',
          'Se incorpora la gestión de proyectos locales .bcut.',
          'Se prepara la distribución de escritorio para Windows mediante instalador NSIS.',
          'Se integra el canal de actualizaciones de escritorio mediante GitHub Releases.',
        ],
      },
      {
        label: 'Base de la aplicación',
        kind: 'improved',
        items: [
          'Se establece el esquema de versionado semántico MAJOR.MINOR.PATCH.',
          'Se organiza la arquitectura de Electron con procesos principal, preload y renderizador separados.',
        ],
      },
    ],
  },
] as const;

export function ChangelogModal({ open, onClose }: ChangelogModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="w-full max-w-2xl max-h-[88vh] overflow-hidden rounded-2xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] text-[var(--bc-text-primary)] shadow-2xl flex flex-col" role="dialog" aria-modal="true" aria-labelledby="breathecut-changelog-title">
        <header className="shrink-0 flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--bc-border)] bg-[var(--bc-bg-panel)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center border border-[var(--bc-accent)]/25 bg-[var(--bc-accent-soft)] text-[var(--bc-accent)]"><History className="w-5 h-5" /></div>
            <div className="min-w-0">
              <h2 id="breathecut-changelog-title" className="font-display text-[15px] font-bold">Novedades de BreatheCut</h2>
              <p className="text-[11.5px] text-[var(--bc-text-muted)]">Historial de versiones y cambios de la aplicación</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar historial" className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"><X className="w-4 h-4" /></button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
          <div className="relative pl-6 border-l border-[var(--bc-border-strong)] space-y-7">
            {RELEASES.map((release) => (
              <article key={release.version} className="relative space-y-4">
                <span className="absolute -left-[30px] top-1 w-2 h-2 rounded-full bg-[var(--bc-accent)] ring-4 ring-[var(--bc-accent-soft)]" />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-tabular text-[12px] font-bold text-[var(--bc-accent)]">v{release.version}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--bc-accent)]/25 bg-[var(--bc-accent-soft)] text-[var(--bc-text-secondary)]">Versión estable</span>
                    </div>
                    <h3 className="font-display text-[17px] font-semibold">{release.title}</h3>
                    <p className="text-[11px] text-[var(--bc-text-muted)]">{release.date}</p>
                  </div>
                  <span className="text-[11px] text-[var(--bc-text-muted)]">{release.summary}</span>
                </div>
                {release.groups.map((group) => (
                  <section key={group.label} className="bc-family-card rounded-xl p-4 space-y-3">
                    <h4 className="flex items-center gap-2 text-[12px] font-bold">
                      {group.kind === 'added' ? <Sparkles className="w-3.5 h-3.5 text-[var(--bc-accent)]" /> : <Wrench className="w-3.5 h-3.5 text-[var(--bc-text-secondary)]" />}
                      {group.label}
                    </h4>
                    <ul className="space-y-2">
                      {group.items.map((item) => <li key={item} className="flex items-start gap-2.5 text-[12px] leading-relaxed text-[var(--bc-text-secondary)]"><CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--bc-accent)]" /><span>{item}</span></li>)}
                    </ul>
                  </section>
                ))}
              </article>
            ))}
          </div>
        </div>
        <footer className="shrink-0 flex items-center justify-between gap-3 px-5 py-3 border-t border-[var(--bc-border)] bg-[var(--bc-bg-rail)]">
          <span className="text-[10.5px] text-[var(--bc-text-muted)]">BreatheCut · layCO Software</span>
          <a href="https://github.com/Layo12gamer/BREATHECUT/releases" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11.5px] font-semibold"><span>Ver publicaciones</span><ExternalLink className="w-3 h-3" /></a>
        </footer>
      </section>
    </div>
  );
}
