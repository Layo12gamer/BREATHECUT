import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Download,
  Home,
  History,
  Loader2,
  Redo2,
  RefreshCw,
  Save,
  Settings,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';
import type { UpdateStatus } from '../types/ipc';
import { AppLogo } from './AppLogo';
import { ChangelogModal } from './ChangelogModal';

function UpdateNotice() {
  const [status, setStatus] = useState<UpdateStatus>({ state: 'idle' });
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const api = window.breathecut?.updates;
    if (!api) return;
    let active = true;
    void api.getStatus().then((s) => {
      if (active) setStatus(s);
    });
    const off = api.onStatus((s) => {
      if (active) {
        setStatus(s);
        setDismissed(false);
      }
    });
    return () => {
      active = false;
      off();
    };
  }, []);

  if (dismissed || ['idle', 'development'].includes(status.state)) return null;
  if (status.state === 'current' && Date.now() - (status.checkedAt ?? 0) > 8000) return null;

  const install = async () => {
    const r = await window.breathecut?.updates.install();
    if (r && !r.ok) setStatus({ state: 'error', message: r.message });
  };

  const title: Record<UpdateStatus['state'], string> = {
    idle: 'Actualizaciones',
    checking: 'Buscando actualizaciones…',
    available: 'Nueva versión disponible',
    downloading: 'Descargando actualización',
    downloaded: 'Actualización lista',
    current: 'BreatheCut está actualizado',
    error: 'Error de actualización',
    development: 'Modo desarrollo',
    installing: 'Instalando…',
  };

  return (
    <div
      className="fixed bottom-4 right-4 z-[100] w-[340px] max-w-[calc(100vw-2rem)] rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] p-4 text-[var(--bc-text-primary)] shadow-2xl"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5" style={{ color: 'var(--bc-accent)' }}>
          {status.state === 'current' ? (
            <CheckCircle2 size={18} />
          ) : status.state === 'error' ? (
            <AlertCircle size={18} />
          ) : ['checking', 'downloading', 'installing'].includes(status.state) ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Download size={18} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{title[status.state]}</div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--bc-text-secondary)]">
            {status.message || (status.version ? `Versión ${status.version}` : 'Estado del actualizador.')}
          </p>
          {status.state === 'downloading' && (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bc-border)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, status.percent ?? 0))}%`,
                    backgroundColor: 'var(--bc-accent)',
                  }}
                />
              </div>
              <div className="mt-1 text-[11px] text-[var(--bc-text-muted)]">
                {status.percent ?? 0}%
              </div>
            </div>
          )}
          {status.state === 'downloaded' && (
            <button
              type="button"
              onClick={() => void install()}
              className="mt-3 rounded-md px-3 py-1.5 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--bc-accent)' }}
            >
              Instalar y reiniciar
            </button>
          )}
          {status.state === 'error' && (
            <button
              type="button"
              onClick={() => void window.breathecut?.updates.check()}
              className="mt-3 flex items-center gap-1.5 rounded-md border border-[var(--bc-border-strong)] px-3 py-1.5 text-xs hover:bg-[var(--bc-bg-hover)]"
            >
              <RefreshCw size={12} />
              <span>Reintentar</span>
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Cerrar aviso"
          onClick={() => setDismissed(true)}
          className="rounded p-1 text-[var(--bc-text-muted)] hover:bg-[var(--bc-bg-hover)]"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

export function TopBar() {
  const projectName = useEditorStore((s) => s.project.metadata.name);
  const projectFilePath = useEditorStore((s) => s.projectFilePath);
  const isDirty = useEditorStore((s) => s.isDirty);
  const isSaving = useEditorStore((s) => s.isSaving);
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const undoLabel = useEditorStore((s) => s.undoLabel);
  const redoLabel = useEditorStore((s) => s.redoLabel);

  const setCurrentView = useEditorStore((s) => s.setCurrentView);
  const setBudgetModalOpen = useEditorStore((s) => s.setBudgetModalOpen);
  const setSettingsModalOpen = useEditorStore((s) => s.setSettingsModalOpen);
  const saveProject = useEditorStore((s) => s.saveProject);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const setSelection = useEditorStore((s) => s.setSelection);
  const [changelogOpen, setChangelogOpen] = useState(false);

  const saveStatusText = isSaving
    ? 'Guardando'
    : isDirty
      ? 'Sin guardar'
      : projectFilePath
        ? 'Guardado'
        : 'Borrador';

  return (
    <>
      <header className="h-11 shrink-0 flex items-center justify-between gap-4 px-3 bg-[var(--bc-bg-panel)] border-b border-[var(--bc-border)] select-none">
        {/* Left: Back to Hub + Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setCurrentView('hub')}
            title="Volver al menú principal de proyectos"
            className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Proyectos</span>
          </button>

          <div className="h-4 w-px bg-[var(--bc-border)] shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-2 shrink-0 pr-1">
            <AppLogo size={24} />
            <span className="font-display font-semibold text-[13.5px] tracking-tight whitespace-nowrap">
              BreatheCut
            </span>
            <span className="hidden md:inline text-[10px] text-[var(--bc-text-muted)] whitespace-nowrap">
              by layCO
            </span>
          </div>
        </div>

        {/* Center: Project name & unboxed save status */}
        <button
          type="button"
          onClick={() => setSelection({ kind: 'project' })}
          title={projectFilePath ? `${projectFilePath} — Configuración del proyecto` : 'Configuración del proyecto'}
          className="hidden sm:flex items-center gap-2 min-w-0 max-w-md px-2 py-1 rounded hover:bg-[var(--bc-bg-elevated)] transition-colors"
        >
          <span className="text-[12.5px] font-medium truncate">{projectName}</span>
          <span className="text-[var(--bc-text-muted)] text-[12px]" aria-hidden="true">·</span>
          <span
            className="text-[12px] whitespace-nowrap shrink-0"
            style={{ color: isDirty ? 'var(--bc-warn-text)' : 'var(--bc-text-muted)' }}
          >
            {saveStatusText}
          </span>
        </button>

        {/* Right: Undo/Redo, Budget, Settings, Save, disabled Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-[var(--bc-border)]">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title={canUndo && undoLabel ? `Deshacer: ${undoLabel} (Ctrl+Z)` : 'Nada que deshacer'}
              aria-label="Deshacer"
              className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35 transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title={canRedo && redoLabel ? `Rehacer: ${redoLabel} (Ctrl+Shift+Z)` : 'Nada que rehacer'}
              aria-label="Rehacer"
              className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-35 transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            title="Calculadora de presupuestos"
            className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Presupuesto</span>
          </button>

          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            title="Novedades e historial de cambios"
            className="flex items-center gap-1.5 h-7 px-2 rounded-xl text-[12px] font-semibold text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Novedades</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            title="Configuración y temas"
            aria-label="Configuración y temas"
            className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {window.breathecut?.runtime === 'electron' && (
            <button
              type="button"
              onClick={() => void window.breathecut?.updates.check()}
              title="Buscar actualizaciones"
              className="hidden xl:flex items-center gap-1 h-7 px-2 rounded text-[11.5px] font-medium text-[var(--bc-text-secondary)] border border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)] whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Actualizaciones</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void saveProject()}
            disabled={isSaving}
            title="Guardar proyecto (Ctrl+S)"
            className="flex items-center gap-1.5 h-7 px-2.5 rounded text-[12px] font-medium bg-[var(--bc-bg-elevated)] text-[var(--bc-text-primary)] border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Guardar</span>
          </button>

          <button
            type="button"
            disabled
            title="La exportación final con FFmpeg aún no está implementada en esta versión."
            className="flex items-center gap-1.5 h-7 px-2.5 rounded text-[12px] font-medium bg-[var(--bc-bg-elevated)] text-[var(--bc-text-muted)] border border-[var(--bc-border)] opacity-60 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Exportar</span>
          </button>
        </div>
      </header>
      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
      <UpdateNotice />
    </>
  );
}