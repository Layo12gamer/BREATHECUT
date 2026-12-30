import { useState } from 'react';
import {
  Cpu,
  HardDrive,
  Info,
  History,
  Palette,
  Play,
  RotateCcw,
  Scissors,
  Sliders,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { AccentId, PreviewQuality, ThemeId } from '../types/preferences';
import { AppLogo } from './AppLogo';
import { ChangelogModal } from './ChangelogModal';

type SettingsSection =
  | 'appearance'
  | 'general'
  | 'editing'
  | 'timeline'
  | 'playback'
  | 'audio'
  | 'performance'
  | 'storage'
  | 'app';

const SECTIONS: ReadonlyArray<{ id: SettingsSection; label: string; icon: typeof Palette }> = [
  { id: 'appearance', label: 'Apariencia y temas', icon: Palette },
  { id: 'general', label: 'General', icon: Sliders },
  { id: 'editing', label: 'Edición', icon: Scissors },
  { id: 'timeline', label: 'Línea de tiempo', icon: Timer },
  { id: 'playback', label: 'Reproducción', icon: Play },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'performance', label: 'Rendimiento', icon: Cpu },
  { id: 'storage', label: 'Almacenamiento', icon: HardDrive },
  { id: 'app', label: 'Aplicación', icon: Info },
];

const THEMES: ReadonlyArray<{ id: ThemeId; label: string; swatch: string; desc: string }> = [
  { id: 'obsidian', label: 'Obsidian', swatch: '#0D0A14', desc: 'Estudio oscuro con acentos violetas.' },
  { id: 'slate', label: 'Pizarra fría', swatch: '#19202C', desc: 'Contraste suave azulado.' },
  { id: 'midnight', label: 'Noche profunda', swatch: '#080B10', desc: 'Máximo contraste de monitor.' },
  { id: 'light', label: 'Diurno', swatch: '#F3F1F8', desc: 'Superficies claras con matiz lavanda.' },
];

const ACCENTS: ReadonlyArray<{ id: AccentId; label: string; hex: string }> = [
  { id: 'blue', label: 'Violeta', hex: '#6D28D9' },
  { id: 'teal', label: 'Verde agua', hex: '#14B8A6' },
  { id: 'indigo', label: 'Índigo', hex: '#6366F1' },
  { id: 'amber', label: 'Ámbar', hex: '#D97706' },
  { id: 'rose', label: 'Carmesí', hex: '#E11D48' },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-2.5 cursor-pointer">
      <div className="space-y-0.5">
        <div className="text-[13px] font-medium">{label}</div>
        {description && (
          <div className="text-[11.5px] text-[var(--bc-text-muted)]">{description}</div>
        )}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 accent-[var(--bc-accent)] shrink-0"
      />
    </label>
  );
}

export function SettingsModal() {
  const open = useEditorStore((s) => s.settingsModalOpen);
  const setOpen = useEditorStore((s) => s.setSettingsModalOpen);
  const prefs = usePreferencesStore((s) => s.preferences);
  const update = usePreferencesStore((s) => s.updatePreferences);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const setAccent = usePreferencesStore((s) => s.setAccent);
  const resetPreferences = usePreferencesStore((s) => s.resetPreferences);

  const [section, setSection] = useState<SettingsSection>('appearance');
  const [changelogOpen, setChangelogOpen] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-5xl h-[680px] max-h-[90vh] flex flex-col rounded-2xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] shadow-2xl overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[var(--bc-border)] bg-[var(--bc-bg-panel)]">
          <div className="flex items-center gap-2.5">
            <AppLogo size={22} />
            <h2 id="settings-modal-title" className="font-display text-[15px] font-semibold">
              Configuración de BreatheCut
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar configuración"
            className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex overflow-hidden">
          <nav className="w-60 shrink-0 bg-[var(--bc-bg-rail)] border-r border-[var(--bc-border)] p-3 overflow-y-auto space-y-1.5">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12.5px] font-semibold transition-colors text-left border ${
                  section === id
                    ? 'bg-[var(--bc-accent-soft)] text-[var(--bc-text-primary)] border-[var(--bc-accent)]/30 shadow-sm'
                    : 'border-transparent text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-border)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </nav>

          <div className="flex-1 min-w-0 overflow-y-auto p-7 space-y-5">
            {section === 'appearance' && (
              <>
                <div className="space-y-2.5">
                  <h3 className="font-display text-[14px] font-semibold">Tema global</h3>
                  <p className="text-[12px] text-[var(--bc-text-muted)]">
                    Se aplica inmediatamente a toda la interfaz y se guarda entre sesiones.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {THEMES.map((t) => {
                      const active = prefs.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTheme(t.id)}
                          className={`flex items-center gap-3 p-3 rounded-md border text-left transition-colors ${
                            active
                              ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                              : 'border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-border-strong)]'
                          }`}
                        >
                          <span
                            className="w-8 h-8 rounded border border-[var(--bc-border-strong)] shrink-0"
                            style={{ backgroundColor: t.swatch }}
                          />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium">{t.label}</div>
                            <div className="text-[11px] text-[var(--bc-text-muted)]">{t.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-[var(--bc-border)]">
                  <h3 className="font-display text-[14px] font-semibold">Color de acento</h3>
                  <div className="flex flex-wrap gap-2">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setAccent(a.id)}
                        className={`flex items-center gap-2 h-8 px-3 rounded-md border text-[12px] font-medium transition-colors ${
                          prefs.accent === a.id
                            ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                            : 'border-[var(--bc-border)] hover:border-[var(--bc-border-strong)]'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: a.hex }} />
                        <span>{a.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--bc-border)] divide-y divide-[var(--bc-border-subtle)]">
                  <ToggleRow
                    label="Interfaz compacta"
                    description="Reduce márgenes internos en paneles y listas."
                    checked={prefs.compactUi}
                    onChange={(v) => update({ compactUi: v })}
                  />
                  <ToggleRow
                    label="Mostrar miniaturas en biblioteca"
                    description="Muestra vistas previas reales junto a cada recurso importado."
                    checked={prefs.showThumbnailsInLibrary}
                    onChange={(v) => update({ showThumbnailsInLibrary: v })}
                  />
                </div>
              </>
            )}

            {section === 'general' && (
              <div className="divide-y divide-[var(--bc-border-subtle)]">
                <ToggleRow
                  label="Abrir menú principal al iniciar"
                  description="Muestra la galería de proyectos al abrir BreatheCut."
                  checked={prefs.openHubOnStart}
                  onChange={(v) => update({ openHubOnStart: v })}
                />
                <ToggleRow
                  label="Confirmar antes de eliminar proyectos"
                  checked={prefs.confirmBeforeDelete}
                  onChange={(v) => update({ confirmBeforeDelete: v })}
                />
              </div>
            )}

            {section === 'editing' && (
              <div className="space-y-4">
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Duración por defecto de imágenes (s)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={60}
                    step={0.5}
                    value={prefs.defaultImageDurationSec}
                    onChange={(e) => update({ defaultImageDurationSec: Math.max(0.5, Number(e.target.value) || 5) })}
                    className="w-28 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Duración por defecto de textos y formas (s)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={60}
                    step={0.5}
                    value={prefs.defaultTextDurationSec}
                    onChange={(e) => update({ defaultTextDurationSec: Math.max(0.5, Number(e.target.value) || 4) })}
                    className="w-28 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Duración por defecto de transiciones (s)</span>
                  <input
                    type="number"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={prefs.defaultTransitionDurationSec}
                    onChange={(e) => update({ defaultTransitionDurationSec: Math.max(0.1, Number(e.target.value) || 0.6) })}
                    className="w-28 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                  />
                </label>
              </div>
            )}

            {section === 'timeline' && (
              <div className="space-y-3 divide-y divide-[var(--bc-border-subtle)]">
                <ToggleRow
                  label="Desplazamiento automático durante la reproducción"
                  description="Sigue automáticamente al cabezal cuando llega al borde visible."
                  checked={prefs.autoScrollDuringPlayback}
                  onChange={(v) => update({ autoScrollDuringPlayback: v })}
                />
                <ToggleRow
                  label="Ajuste a fotogramas (Snap) activado por defecto"
                  checked={prefs.snapEnabledByDefault}
                  onChange={(v) => update({ snapEnabledByDefault: v })}
                />
                <ToggleRow
                  label="Mostrar formas de onda en pistas de audio"
                  checked={prefs.showAudioWaveforms}
                  onChange={(v) => update({ showAudioWaveforms: v })}
                />
                <ToggleRow
                  label="Mostrar colores identificativos de pista"
                  checked={prefs.showTrackColors}
                  onChange={(v) => update({ showTrackColors: v })}
                />
              </div>
            )}

            {section === 'playback' && (
              <div className="space-y-4">
                <ToggleRow
                  label="Reproducción en bucle"
                  checked={prefs.loopPlayback}
                  onChange={(v) => update({ loopPlayback: v })}
                />
                <ToggleRow
                  label="Pausar al cambiar de ventana"
                  checked={prefs.pauseOnWindowBlur}
                  onChange={(v) => update({ pauseOnWindowBlur: v })}
                />
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Calidad objetivo de vista previa</span>
                  <select
                    value={prefs.previewQuality}
                    onChange={(e) => update({ previewQuality: e.target.value as PreviewQuality })}
                    className="w-56 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  >
                    <option value="full">Completa (100%)</option>
                    <option value="balanced">Equilibrada</option>
                    <option value="fast">Rápida</option>
                  </select>
                </label>
              </div>
            )}

            {section === 'audio' && (
              <div className="space-y-4">
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Frecuencia de muestreo predeterminada</span>
                  <select
                    value={prefs.defaultAudioSampleRate}
                    onChange={(e) =>
                      update({ defaultAudioSampleRate: Number(e.target.value) as 44100 | 48000 | 96000 })
                    }
                    className="w-44 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                  >
                    <option value={44100}>44.1 kHz</option>
                    <option value={48000}>48 kHz</option>
                    <option value={96000}>96 kHz</option>
                  </select>
                </label>
                <label className="block space-y-1.5 text-[12.5px]">
                  <div className="flex justify-between max-w-xs">
                    <span className="font-medium">Volumen maestro de monitorización</span>
                    <span className="tabular-nums text-[var(--bc-text-muted)]">
                      {Math.round(prefs.masterVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={prefs.masterVolume}
                    onChange={(e) => update({ masterVolume: Number(e.target.value) })}
                    className="w-full max-w-xs bc-slider"
                  />
                </label>
              </div>
            )}

            {section === 'performance' && (
              <div className="space-y-3">
                <ToggleRow
                  label="Preferir aceleración por hardware"
                  description="Permite usar decodificación y renderizado acelerado cuando el sistema lo admita."
                  checked={prefs.hardwareAcceleration}
                  onChange={(v) => update({ hardwareAcceleration: v })}
                />
                <p className="text-[12px] text-[var(--bc-text-muted)] leading-relaxed">
                  Los recursos multimedia se mantienen vinculados en su ubicación original sin copiarlos al proyecto. La extracción de metadatos ISO BMFF se ejecuta en un Web Worker en segundo plano.
                </p>
              </div>
            )}

            {section === 'storage' && (
              <div className="space-y-4">
                <ToggleRow
                  label="Guardado automático de recuperación"
                  description="Crea un borrador local para proteger tu trabajo ante cierres inesperados."
                  checked={prefs.autosaveEnabled}
                  onChange={(v) => update({ autosaveEnabled: v })}
                />
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Intervalo de autoguardado (segundos)</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={prefs.autosaveIntervalSec}
                    onChange={(e) => update({ autosaveIntervalSec: Math.max(1, Number(e.target.value) || 3) })}
                    className="w-28 h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                  />
                </label>
                <label className="block space-y-1.5 text-[12.5px]">
                  <span className="font-medium">Carpeta predeterminada de referencia</span>
                  <input
                    type="text"
                    value={prefs.defaultProjectDirectoryLabel}
                    onChange={(e) => update({ defaultProjectDirectoryLabel: e.target.value })}
                    placeholder="Ej. D:\\Videos\\BreatheCut"
                    className="w-full max-w-md h-8 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                  />
                </label>
              </div>
            )}

            {section === 'app' && (
              <div className="space-y-4 text-[12.5px]">
                <div className="flex items-center gap-3.5">
                  <AppLogo size={48} className="rounded-xl" />
                  <div className="space-y-0.5">
                    <h3 className="font-display text-[15px] font-semibold">BreatheCut by layCO</h3>
                    <p className="text-[var(--bc-text-secondary)]">Versión 1.0.0 · Esquema de proyecto .bcut v1</p>
                  </div>
                </div>
                <p className="text-[12px] text-[var(--bc-text-muted)] leading-relaxed">
                  Editor de vídeo de escritorio compatible con Windows 10/11 x64 y arquitectura Electron segura (contextIsolation habilitado, sin acceso directo de Node.js en el renderizador).
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={resetPreferences}
                    className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[12px] font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restablecer preferencias</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChangelogOpen(true)}
                    className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[12px] font-semibold"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Historial de cambios</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
    </div>
  );
}
