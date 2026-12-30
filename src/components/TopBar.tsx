import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  AudioLines,
  Calculator,
  Check,
  CheckCircle2,
  Clapperboard,
  Clock,
  Download,
  EyeOff,
  Film,
  Home,
  History,
  LayoutGrid,
  ListChecks,
  Loader2,
  Mic,
  Palette,
  Redo2,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { UpdateStatus } from '../types/ipc';
import type { AccentId, EditorPanelSize, ThemeId } from '../types/preferences';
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
              className="mt-3 rounded-md px-3 py-1.5 text-xs font-semibold"
              style={{
                background: 'var(--bc-button-fill)',
                color: 'var(--bc-button-contrast)',
              }}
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
  const historyEntries = useEditorStore((s) => s.historyEntries);
  const undoFlashNonce = useEditorStore((s) => s.undoFlashNonce);

  const setCurrentView = useEditorStore((s) => s.setCurrentView);
  const setBudgetModalOpen = useEditorStore((s) => s.setBudgetModalOpen);
  const setExportModalOpen = useEditorStore((s) => s.setExportModalOpen);
  const setSettingsModalOpen = useEditorStore((s) => s.setSettingsModalOpen);
  const setCreditsModalClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const setEndSequenceModalClipId = useEditorStore((s) => s.setEndSequenceModalClipId);
  const setSequencerModalOpen = useEditorStore((s) => s.setSequencerModalOpen);
  const setTtsModalOpen = useEditorStore((s) => s.setTtsModalOpen);
  const setSeparatorModalOpen = useEditorStore((s) => s.setSeparatorModalOpen);
  const activeCompositionId = useEditorStore((s) => s.activeCompositionId);
  const compositions = useEditorStore((s) => s.project.compositions);
  const exitNestedComposition = useEditorStore((s) => s.exitNestedComposition);
  const globalEffects = useEditorStore((s) => s.project.settings.globalEffects);
  const globalEffectsBypass = useEditorStore((s) => s.globalEffectsBypass);
  const setGlobalEffectsBypass = useEditorStore((s) => s.setGlobalEffectsBypass);
  const saveProject = useEditorStore((s) => s.saveProject);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const setSelection = useEditorStore((s) => s.setSelection);
  const prefs = usePreferencesStore((s) => s.preferences);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const setAccent = usePreferencesStore((s) => s.setAccent);
  const updatePrefs = usePreferencesStore((s) => s.updatePreferences);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const activeComposition = activeCompositionId
    ? (compositions ?? []).find((c) => c.id === activeCompositionId) ?? null
    : null;

  useEffect(() => {
    if (undoFlashNonce === 0) return;
    setFlashActive(true);
    const timer = window.setTimeout(() => setFlashActive(false), 450);
    return () => window.clearTimeout(timer);
  }, [undoFlashNonce]);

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

        {/* Center: Project name, nested composition breadcrumb & save status */}
        <div className="hidden sm:flex items-center gap-1.5 min-w-0 max-w-xl">
          <button
            type="button"
            onClick={() => {
              if (activeComposition) exitNestedComposition();
              setSelection({ kind: 'project' });
            }}
            title={projectFilePath ? `${projectFilePath} — Configuración del proyecto` : 'Configuración del proyecto'}
            className="flex items-center gap-2 min-w-0 px-2 py-1 rounded hover:bg-[var(--bc-bg-elevated)] transition-colors"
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

          {activeComposition && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg border border-[var(--bc-accent-border)] bg-[var(--bc-accent-soft)] shrink-0">
              <span className="text-[11px] font-semibold truncate max-w-[140px]" style={{ color: 'var(--bc-accent-text)' }}>
                Comp: {activeComposition.name}
              </span>
              <button
                type="button"
                onClick={exitNestedComposition}
                title="Volver a la línea de tiempo principal"
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bc-bg-panel)] border border-[var(--bc-border)] text-[10.5px] font-medium hover:bg-[var(--bc-bg-hover)]"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Principal</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Quick Studio Tools, Undo/Redo, Budget, Settings, Save, Export */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="hidden xl:flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[var(--bc-border)]">
            <button
              type="button"
              onClick={() => setCurrentView('hub')}
              title="Explorar plantillas y proyectos"
              className="h-7 px-2 rounded text-[11.5px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] flex items-center gap-1 whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Plantillas</span>
            </button>
            <button
              type="button"
              onClick={() => setCreditsModalClipId('__new__')}
              title="Generador automático de créditos"
              className="h-7 px-2 rounded text-[11.5px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] flex items-center gap-1 whitespace-nowrap"
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span>Créditos</span>
            </button>
            <button
              type="button"
              onClick={() => setEndSequenceModalClipId('__new__')}
              title="Diseñador de secuencias de cierre"
              className="h-7 px-2 rounded text-[11.5px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] flex items-center gap-1 whitespace-nowrap"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Cierre</span>
            </button>
            <button
              type="button"
              onClick={() => setSequencerModalOpen(true)}
              title="Secuenciador temporal de animaciones"
              className="h-7 w-7 rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
            >
              <Clock className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTtsModalOpen(true)}
              title="Generar voz desde texto (TTS)"
              className="h-7 w-7 rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
            >
              <Mic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSeparatorModalOpen(true)}
              title="Separar audio en voz, música, bajo y percusión"
              className="h-7 w-7 rounded text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
            >
              <AudioLines className="w-3.5 h-3.5" />
            </button>
            {(globalEffects?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => setGlobalEffectsBypass(!globalEffectsBypass)}
                title="Alternar comparativa A/B de efectos globales del proyecto"
                style={
                  globalEffectsBypass
                    ? { color: 'var(--bc-warn-text)', backgroundColor: 'var(--bc-warn-bg)' }
                    : { color: 'var(--bc-accent-text)', backgroundColor: 'var(--bc-accent-soft)' }
                }
                className="h-7 px-2 rounded text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                {globalEffectsBypass ? <EyeOff className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                <span>{globalEffectsBypass ? 'FX A/B: Orig' : 'FX Globales'}</span>
              </button>
            )}
          </div>
          <div
            className={`relative flex items-center gap-0.5 pr-1.5 border-r border-[var(--bc-border)] rounded transition-colors ${
              flashActive ? 'bg-[var(--bc-accent-soft)]' : ''
            }`}
          >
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
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              title="Ver historial reciente de acciones"
              aria-label="Historial de acciones"
              style={historyOpen ? { color: 'var(--bc-accent-text)' } : undefined}
              className={`h-7 w-7 flex items-center justify-center rounded transition-colors ${
                historyOpen
                  ? 'bg-[var(--bc-accent-soft)]'
                  : 'text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
            </button>

            {historyOpen && (
              <div className="absolute right-0 top-9 z-50 w-64 rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] shadow-2xl p-2.5 text-[11px] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--bc-text-primary)]">Historial reciente</span>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    className="h-5 w-5 rounded flex items-center justify-center hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-muted)]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                {historyEntries.future.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[9.5px] uppercase tracking-wider text-[var(--bc-text-muted)]">Rehacer</div>
                    <ul className="space-y-0.5 max-h-20 overflow-y-auto">
                      {historyEntries.future.slice(0, 5).map((entry, idx) => (
                        <li key={idx} className="text-[var(--bc-text-muted)] truncate px-1.5 py-0.5 rounded bg-[var(--bc-bg-elevated)]">
                          ↪ {entry.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--bc-text-muted)]">Deshacer</div>
                  {historyEntries.past.length === 0 ? (
                    <p className="text-[var(--bc-text-muted)] py-1">Aún no hay cambios registrados.</p>
                  ) : (
                    <ul className="space-y-0.5 max-h-40 overflow-y-auto">
                      {historyEntries.past.slice(0, 10).map((entry, idx) => (
                        <li
                          key={idx}
                          className="truncate px-1.5 py-0.5 rounded bg-[var(--bc-bg-elevated)] flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{entry.label}</span>
                          <span className="text-[9.5px] font-mono-tabular text-[var(--bc-text-muted)] shrink-0">
                            {idx === 0 ? 'Última' : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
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

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setStudioOpen((v) => !v);
                setHistoryOpen(false);
              }}
              title="Personalizar interfaz del editor en tiempo real"
              aria-label="Personalizar interfaz"
              style={
                studioOpen
                  ? { color: 'var(--bc-accent-text)', backgroundColor: 'var(--bc-accent-soft)' }
                  : undefined
              }
              className="flex items-center gap-1.5 h-7 px-2 rounded text-[12px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] transition-colors whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Interfaz</span>
            </button>

            {studioOpen && (
              <div className="absolute right-0 top-9 z-50 w-80 rounded-[var(--bc-radius-card,14px)] border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] shadow-2xl p-3.5 text-[11.5px] space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--bc-border)]">
                  <div>
                    <div className="font-display font-semibold text-[13px] text-[var(--bc-text-primary)]">
                      Personalización rápida
                    </div>
                    <p className="text-[10.5px] text-[var(--bc-text-muted)]">
                      Ajusta tu espacio de trabajo sin salir del editor.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStudioOpen(false)}
                    aria-label="Cerrar personalización"
                    className="h-6 w-6 rounded flex items-center justify-center hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-muted)]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Base theme quick grid */}
                <div className="space-y-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--bc-text-muted)]">
                    Tema del estudio
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      ['obsidian', 'Obsidian', '#0B0D12'],
                      ['light', 'Diurno', '#F4F6FA'],
                      ['slate', 'Pizarra', '#131822'],
                      ['paper', 'Papel', '#F6F1E7'],
                      ['forest', 'Bosque', '#0A1511'],
                      ['midnight', 'Medianoche', '#06070A'],
                    ] as ReadonlyArray<[ThemeId, string, string]>).map(([id, label, dot]) => {
                      const active = prefs.theme === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTheme(id)}
                          className="h-7 px-2 rounded border flex items-center gap-1.5 text-[11px] font-medium transition-colors"
                          style={
                            active
                              ? {
                                  borderColor: 'var(--bc-accent)',
                                  backgroundColor: 'var(--bc-accent-soft)',
                                  color: 'var(--bc-accent-text)',
                                }
                              : {
                                  borderColor: 'var(--bc-border)',
                                  backgroundColor: 'var(--bc-bg-elevated)',
                                  color: 'var(--bc-text-secondary)',
                                }
                          }
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: dot }}
                          />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Accent swatches */}
                <div className="space-y-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--bc-text-muted)]">
                    Acento principal
                  </span>
                  <div className="flex items-center gap-1.5">
                    {([
                      ['blue', '#2563EB', 'Azul'],
                      ['teal', '#059669', 'Esmeralda'],
                      ['indigo', '#4F46E5', 'Índigo'],
                      ['amber', '#EAB308', 'Ámbar'],
                      ['rose', '#E11D48', 'Carmesí'],
                    ] as ReadonlyArray<[AccentId, string, string]>).map(([id, hex, label]) => {
                      const active = prefs.accent === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          title={label}
                          onClick={() => setAccent(id)}
                          className="flex-1 h-7 rounded border flex items-center justify-center transition-transform hover:scale-[1.03]"
                          style={{
                            backgroundColor: hex,
                            borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.18)',
                            boxShadow: active ? '0 0 0 2px var(--bc-accent)' : undefined,
                          }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ambient Intensity slider */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--bc-text-secondary)]">Ambiente de fondo</span>
                    <span className="font-mono-tabular text-[var(--bc-text-muted)]">
                      {prefs.ambientIntensity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={prefs.ambientIntensity}
                    onChange={(e) => updatePrefs({ ambientIntensity: Number(e.target.value) })}
                    className="w-full bc-slider"
                  />
                </div>

                {/* Panel Width & Density */}
                <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-[var(--bc-border-subtle)]">
                  <div className="space-y-1">
                    <span className="text-[10.5px] text-[var(--bc-text-muted)]">Ancho paneles</span>
                    <div className="grid grid-cols-3 gap-0.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] p-0.5">
                      {([
                        ['compact', 'Est.'],
                        ['standard', 'Med.'],
                        ['wide', 'Amp.'],
                      ] as ReadonlyArray<[EditorPanelSize, string]>).map(([sz, lbl]) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => updatePrefs({ editorPanelSize: sz })}
                          className="h-6 rounded text-[10px] font-medium transition-colors"
                          style={
                            prefs.editorPanelSize === sz
                              ? {
                                  background: 'var(--bc-button-fill)',
                                  color: 'var(--bc-button-contrast)',
                                }
                              : { color: 'var(--bc-text-muted)' }
                          }
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10.5px] text-[var(--bc-text-muted)]">Esquinas</span>
                    <div className="grid grid-cols-2 gap-0.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] p-0.5">
                      <button
                        type="button"
                        onClick={() => updatePrefs({ cornerStyle: 'rounded' })}
                        className="h-6 rounded text-[10px] font-medium transition-colors"
                        style={
                          prefs.cornerStyle === 'rounded'
                            ? {
                                background: 'var(--bc-button-fill)',
                                color: 'var(--bc-button-contrast)',
                              }
                            : { color: 'var(--bc-text-muted)' }
                        }
                      >
                        Suave
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePrefs({ cornerStyle: 'editorial' })}
                        className="h-6 rounded text-[10px] font-medium transition-colors"
                        style={
                          prefs.cornerStyle === 'editorial'
                            ? {
                                background: 'var(--bc-button-fill)',
                                color: 'var(--bc-button-contrast)',
                              }
                            : { color: 'var(--bc-text-muted)' }
                        }
                      >
                        Recto
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick workspace toggles */}
                <div className="space-y-1.5 pt-1 border-t border-[var(--bc-border-subtle)] text-[11px]">
                  <label className="flex items-center justify-between cursor-pointer py-0.5">
                    <span className="text-[var(--bc-text-secondary)]">Guías y tercios en visor</span>
                    <input
                      type="checkbox"
                      checked={prefs.showSafeGuides}
                      onChange={(e) => updatePrefs({ showSafeGuides: e.target.checked })}
                      className="accent-[var(--bc-accent)]"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer py-0.5">
                    <span className="text-[var(--bc-text-secondary)]">Interfaz compacta</span>
                    <input
                      type="checkbox"
                      checked={prefs.compactUi}
                      onChange={(e) => updatePrefs({ compactUi: e.target.checked })}
                      className="accent-[var(--bc-accent)]"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStudioOpen(false);
                    setSettingsModalOpen(true);
                  }}
                  className="w-full h-8 rounded-[var(--bc-radius-btn,10px)] border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[11.5px] font-medium flex items-center justify-center gap-1.5"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Abrir configuración completa</span>
                </button>
              </div>
            )}
          </div>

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
            onClick={() => setExportModalOpen(true)}
            title="Configurar exportación y plan de renderizado"
            className="flex items-center gap-1.5 h-7 px-2.5 rounded text-[12px] font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
            style={{
              background: 'var(--bc-button-fill)',
              color: 'var(--bc-button-contrast)',
            }}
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