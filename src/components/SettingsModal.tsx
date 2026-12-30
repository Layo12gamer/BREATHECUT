import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  HardDrive,
  Keyboard,
  Moon,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sliders,
  Sun,
  Timer,
  Volume2,
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';
import { contrastTextForHex, usePreferencesStore } from '../stores/preferencesStore';
import type {
  AccentId,
  AmbientBgPreset,
  PreviewQuality,
  ThemeId,
} from '../types/preferences';
import { ChangelogModal } from './ChangelogModal';

type SettingsSection =
  | 'appearance'
  | 'editor'
  | 'timeline'
  | 'playback'
  | 'performance'
  | 'storage'
  | 'shortcuts'
  | 'updates';

const RELEASES_URL = 'https://github.com/Layo12gamer/BREATHECUT/releases';
const INSTALLED_VERSION = '1.0.1';

const SECTIONS: ReadonlyArray<{
  id: SettingsSection;
  label: string;
  subtitle: string;
  icon: typeof Palette;
}> = [
  {
    id: 'appearance',
    label: 'Apariencia y Fondos',
    subtitle: 'Obsidian, Diurno, degradado de fondo y acentos',
    icon: Palette,
  },
  {
    id: 'editor',
    label: 'Editor y Edición',
    subtitle: 'Inicio, duraciones por defecto y confirmación',
    icon: Scissors,
  },
  {
    id: 'timeline',
    label: 'Línea de tiempo',
    subtitle: 'Waveforms, colores de pista y autoscroll',
    icon: Timer,
  },
  {
    id: 'playback',
    label: 'Reproducción y Audio',
    subtitle: 'Bucle, calidad de vista previa, volumen y muestreo',
    icon: Play,
  },
  {
    id: 'performance',
    label: 'Rendimiento',
    subtitle: 'Aceleración por hardware y decodificación',
    icon: Cpu,
  },
  {
    id: 'storage',
    label: 'Almacenamiento',
    subtitle: 'Autoguardado, carpeta y respaldo local',
    icon: HardDrive,
  },
  {
    id: 'shortcuts',
    label: 'Atajos y Ayuda',
    subtitle: 'Guía rápida de teclado y consejos',
    icon: Keyboard,
  },
  {
    id: 'updates',
    label: 'Actualizaciones e Instalador',
    subtitle: 'Versión actual, notas y descargas',
    icon: Download,
  },
];

const BASE_THEMES: ReadonlyArray<{
  id: ThemeId;
  label: string;
  desc: string;
  isLight: boolean;
  frameBg: string;
  topBar: string;
  innerBg: string;
  pillColor: string;
  border: string;
}> = [
  {
    id: 'light',
    label: 'Diurno',
    desc: 'Blanco limpio y luminoso con contraste nítido para luz natural.',
    isLight: true,
    frameBg: '#F4F6FA',
    topBar: '#DCE4F0',
    innerBg: '#FFFFFF',
    pillColor: '#2563EB',
    border: '#CBD5E1',
  },
  {
    id: 'paper',
    label: 'Papel',
    desc: 'Crema editorial cálido, cómodo para lectura y sesiones largas.',
    isLight: true,
    frameBg: '#F5EFE2',
    topBar: '#E3D8C2',
    innerBg: '#FCF9F2',
    pillColor: '#B45309',
    border: '#D5C7AE',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    desc: 'Oscuro grafito profundo con bordes nítidos para largas sesiones.',
    isLight: false,
    frameBg: '#12151E',
    topBar: '#222838',
    innerBg: '#0B0D12',
    pillColor: '#2563EB',
    border: '#272E3F',
  },
  {
    id: 'slate',
    label: 'Pizarra',
    desc: 'Gris azulado arquitectónico, serio y equilibrado.',
    isLight: false,
    frameBg: '#131924',
    topBar: '#253145',
    innerBg: '#0E131B',
    pillColor: '#2563EB',
    border: '#2C394E',
  },
  {
    id: 'forest',
    label: 'Bosque',
    desc: 'Verde pino oscuro y sereno con alto descanso visual.',
    isLight: false,
    frameBg: '#0D1E18',
    topBar: '#1E3D31',
    innerBg: '#08120F',
    pillColor: '#059669',
    border: '#204134',
  },
  {
    id: 'midnight',
    label: 'Medianoche',
    desc: 'Negro puro tipo OLED con bordes nítidos y cero distracción.',
    isLight: false,
    frameBg: '#0A0B0E',
    topBar: '#23262E',
    innerBg: '#040507',
    pillColor: '#4F46E5',
    border: '#23262F',
  },
];

const AMBIENT_PRESETS: ReadonlyArray<{
  id: AmbientBgPreset;
  label: string;
  desc: string;
  base: string;
  glow: string;
  gradient: string;
}> = [
  {
    id: 'neutral-carbon',
    label: 'Carbón Neutro',
    desc: 'Grafito sin tinte (Obsidian)',
    base: '#0B0D12',
    glow: '#1E2536',
    gradient: 'linear-gradient(135deg, #22293A 0%, #0B0D12 70%, #151923 100%)',
  },
  {
    id: 'indigo-night',
    label: 'Noche Índigo',
    desc: 'Azul marino profundo',
    base: '#080C18',
    glow: '#1E3A8A',
    gradient: 'linear-gradient(135deg, #1E326E 0%, #090E1C 68%, #101A3B 100%)',
  },
  {
    id: 'deep-cyan',
    label: 'Cian Profundo',
    desc: 'Petróleo y turquesa oscuro',
    base: '#071317',
    glow: '#0F4C5C',
    gradient: 'linear-gradient(135deg, #104B59 0%, #071318 68%, #0C2A33 100%)',
  },
  {
    id: 'night-emerald',
    label: 'Esmeralda Nocturno',
    desc: 'Verde bosque sobrio',
    base: '#071410',
    glow: '#0E4E3B',
    gradient: 'linear-gradient(135deg, #0E4D39 0%, #081511 68%, #0E2B22 100%)',
  },
  {
    id: 'obsidian-purple',
    label: 'Obsidian Morado',
    desc: 'Negro y púrpura opcional',
    base: '#0B0914',
    glow: '#3B1D68',
    gradient: 'linear-gradient(135deg, #2D1652 0%, #0D0916 65%, #160F29 100%)',
  },
  {
    id: 'follow-accent',
    label: 'Seguir acento',
    desc: 'Se adapta a tu color principal',
    base: '#0C0E14',
    glow: '#2563EB',
    gradient: 'linear-gradient(135deg, var(--bc-accent) 0%, #11131B 75%)',
  },
  {
    id: 'custom',
    label: 'Personalizado',
    desc: 'Elige tus dos colores',
    base: '#0E131A',
    glow: '#1A2535',
    gradient: 'linear-gradient(135deg, var(--bc-ambient-glow, #1A2535) 0%, var(--bc-ambient-base, #0E131A) 75%)',
  },
];

const ACCENT_PRESETS: ReadonlyArray<{
  id: string;
  accentId: AccentId;
  label: string;
  sub: string;
  primary: string;
  secondary: string;
  gradient: string;
}> = [
  {
    id: 'violet-studio',
    accentId: 'blue',
    label: 'Violeta Estudio',
    sub: 'Gradient',
    primary: '#7C3AED',
    secondary: '#A855F7',
    gradient: 'linear-gradient(135deg, #7C3AED, #A855F7)',
  },
  {
    id: 'blue-exec',
    accentId: 'indigo',
    label: 'Azul Ejecutivo',
    sub: 'Gradient',
    primary: '#2563EB',
    secondary: '#38BDF8',
    gradient: 'linear-gradient(135deg, #2563EB, #38BDF8)',
  },
  {
    id: 'emerald',
    accentId: 'teal',
    label: 'Esmeralda',
    sub: 'Gradient',
    primary: '#059669',
    secondary: '#34D399',
    gradient: 'linear-gradient(135deg, #059669, #34D399)',
  },
  {
    id: 'gold',
    accentId: 'amber',
    label: 'Amarillo Dorado',
    sub: 'Gradient',
    primary: '#EAB308',
    secondary: '#FACC15',
    gradient: 'linear-gradient(135deg, #EAB308, #FDE047)',
  },
  {
    id: 'orange',
    accentId: 'amber',
    label: 'Naranja Vibrante',
    sub: 'Gradient',
    primary: '#EA580C',
    secondary: '#FB923C',
    gradient: 'linear-gradient(135deg, #EA580C, #FB923C)',
  },
  {
    id: 'sunset',
    accentId: 'rose',
    label: 'Sunset Editorial',
    sub: 'Gradient',
    primary: '#E11D48',
    secondary: '#F97316',
    gradient: 'linear-gradient(135deg, #E11D48, #F97316)',
  },
  {
    id: 'deep-indigo',
    accentId: 'indigo',
    label: 'Índigo Profundo',
    sub: 'Solid',
    primary: '#4F46E5',
    secondary: '#6366F1',
    gradient: 'linear-gradient(135deg, #4F46E5, #6366F1)',
  },
  {
    id: 'graphite',
    accentId: 'indigo',
    label: 'Grafito Pro',
    sub: 'Gradient',
    primary: '#475569',
    secondary: '#64748B',
    gradient: 'linear-gradient(135deg, #475569, #94A3B8)',
  },
];

const BUTTON_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  primary: string;
  secondary: string;
  gradient: string;
}> = [
  {
    id: 'violet-studio',
    label: 'Violeta Estudio',
    primary: '#7C3AED',
    secondary: '#A855F7',
    gradient: 'linear-gradient(135deg, #7C3AED, #A855F7)',
  },
  {
    id: 'blue-exec',
    label: 'Azul Ejecutivo',
    primary: '#2563EB',
    secondary: '#38BDF8',
    gradient: 'linear-gradient(135deg, #2563EB, #38BDF8)',
  },
  {
    id: 'emerald',
    label: 'Esmeralda',
    primary: '#059669',
    secondary: '#34D399',
    gradient: 'linear-gradient(135deg, #059669, #34D399)',
  },
  {
    id: 'gold',
    label: 'Amarillo Dorado',
    primary: '#EAB308',
    secondary: '#FACC15',
    gradient: 'linear-gradient(135deg, #EAB308, #FACC15)',
  },
  {
    id: 'orange',
    label: 'Naranja Vibrante',
    primary: '#EA580C',
    secondary: '#FB923C',
    gradient: 'linear-gradient(135deg, #EA580C, #FB923C)',
  },
  {
    id: 'sunset',
    label: 'Sunset Editorial',
    primary: '#E11D48',
    secondary: '#F97316',
    gradient: 'linear-gradient(135deg, #E11D48, #F97316)',
  },
  {
    id: 'deep-indigo',
    label: 'Índigo Profundo',
    primary: '#4F46E5',
    secondary: '#6366F1',
    gradient: 'linear-gradient(135deg, #4F46E5, #6366F1)',
  },
  {
    id: 'graphite',
    label: 'Grafito Pro',
    primary: '#475569',
    secondary: '#64748B',
    gradient: 'linear-gradient(135deg, #475569, #94A3B8)',
  },
  {
    id: 'pure-black',
    label: 'Negro Puro',
    primary: '#111318',
    secondary: '#1E222A',
    gradient: 'linear-gradient(135deg, #111318, #272B35)',
  },
];

const SHORTCUT_GROUPS: ReadonlyArray<{
  title: string;
  items: ReadonlyArray<{ keys: string; desc: string }>;
}> = [
  {
    title: 'EDICIÓN E HISTORIAL',
    items: [
      { keys: 'Ctrl + Z', desc: 'Deshacer el último cambio en la línea de tiempo' },
      { keys: 'Ctrl + Y / Shift+Z', desc: 'Rehacer el cambio deshecho' },
      { keys: 'Ctrl + C / V / X', desc: 'Copiar, pegar o cortar clips seleccionados' },
      { keys: 'Ctrl + D', desc: 'Duplicar los clips seleccionados' },
      { keys: 'Supr / Backspace', desc: 'Eliminar clips seleccionados' },
      { keys: 'Ctrl + S', desc: 'Guardar cambios del proyecto inmediatamente' },
    ],
  },
  {
    title: 'GRUPOS, CAPAS Y RECORTE',
    items: [
      { keys: 'S', desc: 'Dividir el clip en la posición del cabezal' },
      { keys: 'Ctrl + G', desc: 'Agrupar clips seleccionados en una sección' },
      { keys: 'Ctrl + Shift + G', desc: 'Desagrupar la sección del clip activo' },
      { keys: 'Ctrl + K', desc: 'Activar o salir del modo Recortar en el visor' },
      { keys: 'Ctrl + I', desc: 'Importar medios desde el equipo' },
      { keys: 'Clic derecho', desc: 'Abrir menú contextual completo de acciones' },
    ],
  },
  {
    title: 'NAVEGACIÓN Y REPRODUCCIÓN',
    items: [
      { keys: 'Espacio', desc: 'Reproducir o pausar la vista previa' },
      { keys: '← / →', desc: 'Avanzar o retroceder un fotograma' },
      { keys: 'Shift + ← / →', desc: 'Saltar 5 fotogramas a la vez' },
      { keys: 'Inicio / Fin', desc: 'Ir al principio o al final de la línea de tiempo' },
      { keys: 'Ctrl + N', desc: 'Crear un nuevo proyecto' },
      { keys: 'Esc', desc: 'Cerrar ventanas o cancelar el menú contextual' },
    ],
  },
];

function SettingsCheckCard({
  label,
  description,
  checked,
  onChange,
  accentColor,
  isLight,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  accentColor: string;
  isLight: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl border border-[var(--bc-border)] bg-[var(--bc-bg-input)]/90 hover:border-[var(--bc-border-strong)] text-left transition-all shadow-[var(--bc-inner-highlight)]"
    >
      <div className="space-y-0.5 min-w-0">
        <div className="text-[12.5px] font-semibold leading-snug text-[var(--bc-text-primary)]">
          {label}
        </div>
        {description && (
          <div className="text-[11px] leading-snug text-[var(--bc-text-muted)]">{description}</div>
        )}
      </div>
      <span
        style={{
          backgroundColor: checked ? accentColor : 'transparent',
          borderColor: checked ? accentColor : isLight ? '#94A3B8' : 'rgba(255,255,255,0.65)',
        }}
        className="w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-colors"
      >
        {checked && (
          <Check
            style={{ color: contrastTextForHex(accentColor) }}
            className="w-3.5 h-3.5 stroke-[3]"
          />
        )}
      </span>
    </button>
  );
}

export function SettingsModal() {
  const open = useEditorStore((s) => s.settingsModalOpen);
  const setOpen = useEditorStore((s) => s.setSettingsModalOpen);
  const prefs = usePreferencesStore((s) => s.preferences);
  const update = usePreferencesStore((s) => s.updatePreferences);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const applyThemeDefault = usePreferencesStore((s) => s.applyThemeDefault);
  const resetPreferences = usePreferencesStore((s) => s.resetPreferences);

  const [section, setSection] = useState<SettingsSection>('appearance');
  const [changelogOpen, setChangelogOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  const isLight = prefs.theme === 'light' || prefs.theme === 'paper';
  const activeMeta = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const ActiveIcon = activeMeta.icon;

  const primary = prefs.accentCustomPrimary || '#2563EB';
  const secondary = prefs.accentCustomSecondary || '#38BDF8';
  const accentTextColor = contrastTextForHex(primary);

  const btnPrimary =
    prefs.buttonColorMode === 'custom' ? prefs.buttonCustomPrimary || primary : primary;
  const btnSecondary =
    prefs.buttonColorMode === 'custom' ? prefs.buttonCustomSecondary || secondary : secondary;
  const cornerCls = prefs.cornerStyle === 'editorial' ? 'rounded-md' : 'rounded-xl';

  const cardSurface =
    'bg-[var(--bc-bg-panel)] border-[var(--bc-border)] shadow-[var(--bc-inner-highlight)]';

  const intensityLabel =
    prefs.ambientIntensity < 25
      ? 'Sutil'
      : prefs.ambientIntensity < 70
        ? 'Equilibrado'
        : 'Intenso';

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bc-ambient-surface text-[var(--bc-text-primary)] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      {/* Top Editorial Header harmonized with global ambient & border tokens */}
      <header className="shrink-0 flex items-center gap-4 px-5 sm:px-8 py-4 border-b border-[var(--bc-border)] bg-[var(--bc-bg-rail)]/88 backdrop-blur-md shadow-[var(--bc-inner-highlight)]">
        <button
          type="button"
          onClick={() => setOpen(false)}
          style={{ borderRadius: 'var(--bc-radius-btn)' }}
          className="h-9 px-3.5 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-primary)] text-[12.5px] font-semibold inline-flex items-center gap-2 transition-colors shadow-[var(--bc-inner-highlight)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Inicio</span>
        </button>

        <div
          style={{ background: 'var(--bc-accent-fill)', color: accentTextColor }}
          className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center shadow-[0_8px_22px_-8px_rgba(0,0,0,0.65)]"
        >
          <ActiveIcon className="w-5 h-5" />
        </div>

        <div className="min-w-0">
          <h1 id="settings-modal-title" className="text-[19px] font-extrabold tracking-tight leading-tight">
            Configuración
          </h1>
          <p className="text-[11.5px] text-[var(--bc-text-muted)] truncate">
            {activeMeta.label} · {activeMeta.subtitle}
          </p>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Navigation Sidebar */}
        <aside className="w-[248px] sm:w-[264px] shrink-0 border-r border-[var(--bc-border)] bg-[var(--bc-bg-rail)]/86 backdrop-blur-sm overflow-y-auto p-3.5 sm:p-4 space-y-1.5">
          {SECTIONS.map(({ id, label, subtitle, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                style={
                  active
                    ? {
                        borderColor: `${primary}99`,
                        backgroundColor: `${primary}1A`,
                      }
                    : undefined
                }
                className={`w-full flex items-start gap-3 px-3 py-2.5 ${cornerCls} border text-left transition-all ${
                  active
                    ? 'shadow-sm'
                    : isLight
                      ? 'border-transparent hover:bg-black/[0.04]'
                      : 'border-transparent hover:bg-white/[0.04]'
                }`}
              >
                <Icon
                  style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    active ? '' : 'text-[var(--bc-text-secondary)]'
                  }`}
                />
                <div className="min-w-0">
                  <div
                    style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                    className={`text-[12.5px] font-bold truncate ${
                      active ? '' : 'text-[var(--bc-text-primary)]'
                    }`}
                  >
                    {label}
                  </div>
                  <div className="text-[10.5px] text-[var(--bc-text-muted)] truncate mt-0.5">
                    {subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Scrollable Settings Canvas */}
        <main className="flex-1 min-w-0 overflow-y-auto p-5 sm:p-7">
          <div className="max-w-[920px] space-y-5">
            {/* ======================= APARIENCIA Y FONDOS ======================= */}
            {section === 'appearance' && (
              <>
                {/* 1. Base Studio Themes (6) */}
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[15.5px] font-bold">Temas base del estudio (6)</h2>
                      <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                        Elige la atmósfera principal de la interfaz. Las superficies y contornos permanecen nítidos.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => applyThemeDefault('light')}
                        className="h-8 px-3 rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-input)] hover:bg-[var(--bc-bg-hover)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span>Defecto Diurno</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => applyThemeDefault('obsidian')}
                        className="h-8 px-3 rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-input)] hover:bg-[var(--bc-bg-hover)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Moon className="w-3.5 h-3.5 text-sky-400" />
                        <span>Defecto Obsidian</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {BASE_THEMES.map((t) => {
                      const active = prefs.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTheme(t.id)}
                          style={
                            active
                              ? {
                                  borderColor: primary,
                                  boxShadow: `0 0 0 1px ${primary}66, 0 10px 26px -12px ${primary}55`,
                                }
                              : undefined
                          }
                          className={`rounded-2xl border p-3.5 text-left transition-all ${
                            isLight
                              ? 'bg-white border-[var(--bc-border)] hover:border-[var(--bc-border-strong)]'
                              : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)] hover:border-white/[0.2]'
                          }`}
                        >
                          {/* Miniature UI window preview */}
                          <div
                            style={{ backgroundColor: t.frameBg, borderColor: t.border }}
                            className="h-[68px] rounded-xl border p-2.5 flex flex-col justify-between mb-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                style={{ backgroundColor: t.topBar }}
                                className="h-2.5 w-16 rounded-full"
                              />
                              <span
                                style={{ backgroundColor: t.pillColor }}
                                className="h-2.5 w-6 rounded-full"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                style={{ backgroundColor: t.innerBg, borderColor: t.border }}
                                className="h-6 flex-1 rounded-md border"
                              />
                              <span
                                style={{ backgroundColor: t.innerBg, borderColor: t.border }}
                                className="h-6 w-6 rounded-md border"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
                              {t.isLight ? (
                                <Sun className="w-3.5 h-3.5 text-amber-400" />
                              ) : (
                                <Moon
                                  style={active ? { color: primary } : undefined}
                                  className="w-3.5 h-3.5 text-[#94A3B8]"
                                />
                              )}
                              <span>{t.label}</span>
                            </span>
                            {active && (
                              <span
                                style={{ color: 'var(--bc-accent-text)' }}
                                className="text-[11px] font-bold"
                              >
                                Activo
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--bc-text-muted)] mt-1">
                            {t.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. Ambient Background Gradient */}
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[15.5px] font-bold">Fondo y degradado ambiental</h2>
                      <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                        Elige el degradado del fondo (Carbón Neutro en Obsidian o luminoso en Diurno) y ajusta su intensidad.
                      </p>
                    </div>
                    <span
                      style={{
                        borderColor: `${primary}88`,
                        backgroundColor: `${primary}1A`,
                        color: 'var(--bc-accent-text)',
                      }}
                      className="px-3 py-1 rounded-full border text-[11.5px] font-bold tabular-nums"
                    >
                      {prefs.ambientIntensity}% intensidad
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {AMBIENT_PRESETS.map((preset) => {
                      const active = prefs.ambientPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            update({
                              ambientPreset: preset.id,
                              ambientBaseColor: preset.id === 'custom' ? prefs.ambientBaseColor : preset.base,
                              ambientGlowColor:
                                preset.id === 'follow-accent'
                                  ? primary
                                  : preset.id === 'custom'
                                    ? prefs.ambientGlowColor
                                    : preset.glow,
                            })
                          }
                          style={
                            active
                              ? {
                                  borderColor: primary,
                                  boxShadow: `0 0 0 1px ${primary}66`,
                                }
                              : undefined
                          }
                          className={`rounded-xl border p-3 text-left transition-all ${
                            isLight
                              ? 'bg-white border-[var(--bc-border)]'
                              : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)] hover:border-white/[0.2]'
                          }`}
                        >
                          <div
                            style={{ background: preset.gradient }}
                            className="h-11 rounded-lg border border-white/[0.1] mb-2.5"
                          />
                          <div
                            style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                            className="text-[12.5px] font-bold truncate"
                          >
                            {preset.label}
                          </div>
                          <div className="text-[10.5px] text-[var(--bc-text-muted)] truncate mt-0.5">
                            {preset.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Dual Hex Color Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <span className="text-[12px] font-semibold">Fondo base</span>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          value={prefs.ambientBaseColor}
                          onChange={(e) =>
                            update({ ambientPreset: 'custom', ambientBaseColor: e.target.value })
                          }
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11.5px] text-[var(--bc-text-secondary)] uppercase">
                          {prefs.ambientBaseColor}
                        </span>
                      </span>
                    </label>

                    <label
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <span className="text-[12px] font-semibold">Brillo del degradado</span>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          value={prefs.ambientGlowColor}
                          onChange={(e) =>
                            update({ ambientPreset: 'custom', ambientGlowColor: e.target.value })
                          }
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11.5px] text-[var(--bc-text-secondary)] uppercase">
                          {prefs.ambientGlowColor}
                        </span>
                      </span>
                    </label>
                  </div>

                  {/* Intensity Slider */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold">Intensidad visible del degradado de fondo</span>
                      <span className="text-[var(--bc-text-muted)] font-medium">{intensityLabel}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={prefs.ambientIntensity}
                      onChange={(e) => update({ ambientIntensity: Number(e.target.value) })}
                      style={{ accentColor: primary }}
                      className="w-full h-1.5 rounded-full cursor-pointer"
                    />
                  </div>
                </section>

                {/* 3. Accent Color, Panel Density & Corners */}
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardSurface}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[15.5px] font-bold">Color de acento de botones y selección</h2>
                      <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                        Afecta botones principales, pestañas activas, bordes de selección y resaltados.
                      </p>
                    </div>
                    <div
                      className={`flex items-center p-0.5 rounded-xl border ${
                        isLight ? 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                      }`}
                    >
                      {(['solid', 'gradient'] as const).map((st) => {
                        const active = prefs.accentStyle === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => update({ accentStyle: st })}
                            style={
                              active
                                ? {
                                    borderColor: `${primary}99`,
                                    backgroundColor: `${primary}22`,
                                    color: 'var(--bc-accent-text)',
                                  }
                                : undefined
                            }
                            className={`h-7 px-3 rounded-lg border text-[11.5px] font-semibold transition-all ${
                              active ? '' : 'border-transparent text-[var(--bc-text-muted)]'
                            }`}
                          >
                            {st === 'solid' ? 'Sólido' : 'Degradado'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {ACCENT_PRESETS.map((preset) => {
                      const active =
                        prefs.accentCustomPrimary.toLowerCase() === preset.primary.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            update({
                              accent: preset.accentId,
                              accentCustomPrimary: preset.primary,
                              accentCustomSecondary: preset.secondary,
                              ...(prefs.ambientPreset === 'follow-accent'
                                ? { ambientGlowColor: preset.primary }
                                : {}),
                            })
                          }
                          style={
                            active
                              ? { borderColor: preset.primary, backgroundColor: `${preset.primary}18` }
                              : undefined
                          }
                          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                            isLight
                              ? 'bg-white border-[var(--bc-border)] hover:border-[var(--bc-border-strong)]'
                              : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)] hover:border-white/[0.2]'
                          }`}
                        >
                          <span
                            style={{ background: preset.gradient }}
                            className="w-8 h-8 rounded-lg shrink-0 shadow-sm"
                          />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold truncate">{preset.label}</div>
                            <div className="text-[10.5px] text-[var(--bc-text-muted)]">
                              {preset.sub}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Accent Hex Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <span className="text-[12px] font-semibold">Color primario</span>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          value={primary}
                          onChange={(e) => update({ accentCustomPrimary: e.target.value })}
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11.5px] text-[var(--bc-text-secondary)] uppercase">
                          {primary}
                        </span>
                      </span>
                    </label>
                    <label
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <span className="text-[12px] font-semibold">Color secundario (degradado)</span>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          value={secondary}
                          onChange={(e) => update({ accentCustomSecondary: e.target.value })}
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11.5px] text-[var(--bc-text-secondary)] uppercase">
                          {secondary}
                        </span>
                      </span>
                    </label>
                  </div>

                  {/* Density & Corner Style */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--bc-border-subtle)]">
                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold">Densidad de paneles</p>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { compact: false, label: 'Cómoda' },
                          { compact: true, label: 'Compacta' },
                        ].map((opt) => {
                          const active = prefs.compactUi === opt.compact;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => update({ compactUi: opt.compact })}
                              style={
                                active
                                  ? { borderColor: primary, backgroundColor: `${primary}1A`, color: 'var(--bc-accent-text)' }
                                  : undefined
                              }
                              className={`h-10 ${cornerCls} border text-[12.5px] font-bold transition-all ${
                                active
                                  ? ''
                                  : isLight
                                    ? 'bg-white border-[var(--bc-border)]'
                                    : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)] text-[var(--bc-text-secondary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold">Estilo de esquinas</p>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'rounded' as const, label: 'Redondeado' },
                          { id: 'editorial' as const, label: 'Editorial' },
                        ].map((opt) => {
                          const active = prefs.cornerStyle === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => update({ cornerStyle: opt.id })}
                              style={
                                active
                                  ? { borderColor: primary, backgroundColor: `${primary}1A`, color: 'var(--bc-accent-text)' }
                                  : undefined
                              }
                              className={`h-10 ${cornerCls} border text-[12.5px] font-bold transition-all ${
                                active
                                  ? ''
                                  : isLight
                                    ? 'bg-white border-[var(--bc-border)]'
                                    : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)] text-[var(--bc-text-secondary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Workspace Panel Width & Visor Guides */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--bc-border-subtle)]">
                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold">Ancho de paneles laterales</p>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'compact' as const, label: 'Estrecho' },
                          { id: 'standard' as const, label: 'Estándar' },
                          { id: 'wide' as const, label: 'Amplio' },
                        ].map((opt) => {
                          const active = prefs.editorPanelSize === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => update({ editorPanelSize: opt.id })}
                              style={
                                active
                                  ? { borderColor: primary, backgroundColor: `${primary}1A`, color: 'var(--bc-accent-text)' }
                                  : undefined
                              }
                              className={`h-9 ${cornerCls} border text-[12px] font-bold transition-all ${
                                active
                                  ? ''
                                  : isLight
                                    ? 'bg-white border-[var(--bc-border)]'
                                    : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)] text-[var(--bc-text-secondary)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold">Ayudas del lienzo y visor</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => update({ showSafeGuides: !prefs.showSafeGuides })}
                          style={
                            prefs.showSafeGuides
                              ? { borderColor: primary, backgroundColor: `${primary}1A`, color: 'var(--bc-accent-text)' }
                              : undefined
                          }
                          className={`h-9 ${cornerCls} border text-[12px] font-bold transition-all ${
                            prefs.showSafeGuides
                              ? ''
                              : isLight
                                ? 'bg-white border-[var(--bc-border)]'
                                : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)] text-[var(--bc-text-secondary)]'
                          }`}
                        >
                          Guías seguras
                        </button>
                        <button
                          type="button"
                          onClick={() => update({ showCanvasHud: !prefs.showCanvasHud })}
                          style={
                            prefs.showCanvasHud
                              ? { borderColor: primary, backgroundColor: `${primary}1A`, color: 'var(--bc-accent-text)' }
                              : undefined
                          }
                          className={`h-9 ${cornerCls} border text-[12px] font-bold transition-all ${
                            prefs.showCanvasHud
                              ? ''
                              : isLight
                                ? 'bg-white border-[var(--bc-border)]'
                                : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)] text-[var(--bc-text-secondary)]'
                          }`}
                        >
                          Botón lienzo
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 4. Independent Button Color */}
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardSurface}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[15.5px] font-bold">Color de botones (independiente del fondo)</h2>
                      <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                        Elige un color exclusivo para los botones principales sin alterar el fondo degradado ni los paneles.
                      </p>
                    </div>
                    <div
                      className={`flex items-center p-0.5 rounded-xl border ${
                        isLight ? 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                      }`}
                    >
                      {([
                        { id: 'follow-accent' as const, label: 'Seguir acento' },
                        { id: 'custom' as const, label: 'Personalizado' },
                      ]).map((mode) => {
                        const active = prefs.buttonColorMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => update({ buttonColorMode: mode.id })}
                            style={
                              active
                                ? {
                                    borderColor: `${primary}99`,
                                    backgroundColor: `${primary}22`,
                                    color: 'var(--bc-accent-text)',
                                  }
                                : undefined
                            }
                            className={`h-7 px-3 rounded-lg border text-[11.5px] font-semibold transition-all ${
                              active ? '' : 'border-transparent text-[var(--bc-text-muted)]'
                            }`}
                          >
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--bc-border-subtle)]">
                    <span className="text-[12px] font-semibold">Estilo de relleno de los botones</span>
                    <div
                      className={`flex items-center p-0.5 rounded-xl border ${
                        isLight ? 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                      }`}
                    >
                      {(['solid', 'gradient'] as const).map((st) => {
                        const activeFill =
                          prefs.buttonColorMode === 'custom'
                            ? prefs.buttonFillStyle === st
                            : prefs.accentStyle === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              update({ buttonColorMode: 'custom', buttonFillStyle: st })
                            }
                            style={
                              activeFill
                                ? {
                                    borderColor: `${primary}99`,
                                    backgroundColor: `${primary}22`,
                                    color: 'var(--bc-accent-text)',
                                  }
                                : undefined
                            }
                            className={`h-7 px-3 rounded-lg border text-[11.5px] font-semibold transition-all ${
                              activeFill ? '' : 'border-transparent text-[var(--bc-text-muted)]'
                            }`}
                          >
                            {st === 'solid' ? 'Sólido' : 'Degradado'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {BUTTON_PRESETS.map((preset) => {
                      const active =
                        prefs.buttonColorMode === 'custom' &&
                        btnPrimary.toLowerCase() === preset.primary.toLowerCase() &&
                        btnSecondary.toLowerCase() === preset.secondary.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            update({
                              buttonColorMode: 'custom',
                              buttonCustomPrimary: preset.primary,
                              buttonCustomSecondary: preset.secondary,
                            })
                          }
                          style={
                            active
                              ? { borderColor: primary, backgroundColor: `${primary}18` }
                              : undefined
                          }
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all ${
                            isLight
                              ? 'bg-white border-[var(--bc-border)] hover:border-[var(--bc-border-strong)]'
                              : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)] hover:border-white/[0.2]'
                          }`}
                        >
                          <span
                            style={{ background: preset.gradient }}
                            className="w-7 h-7 rounded-lg shrink-0 shadow-sm border border-white/10"
                          />
                          <span
                            style={active ? { color: 'var(--bc-accent-text)' } : undefined}
                            className="text-[12px] font-bold truncate"
                          >
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <span className="text-[12px] font-semibold">Color inicial</span>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          value={btnPrimary}
                          onChange={(e) =>
                            update({ buttonColorMode: 'custom', buttonCustomPrimary: e.target.value })
                          }
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11.5px] text-[var(--bc-text-secondary)] uppercase">
                          {btnPrimary}
                        </span>
                      </span>
                    </label>
                    <label
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <span className="text-[12px] font-semibold">Color final</span>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          value={btnSecondary}
                          onChange={(e) =>
                            update({ buttonColorMode: 'custom', buttonCustomSecondary: e.target.value })
                          }
                          className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[11.5px] text-[var(--bc-text-secondary)] uppercase">
                          {btnSecondary}
                        </span>
                      </span>
                    </label>
                  </div>

                  {/* Live Button Preview Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--bc-border-subtle)]">
                    <span className="text-[11.5px] text-[var(--bc-text-muted)]">
                      Vista previa instantánea con contraste automático de texto
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span
                        style={{
                          background: 'var(--bc-button-fill)',
                          color: 'var(--bc-button-contrast)',
                        }}
                        className={`h-9 px-4 ${cornerCls} inline-flex items-center text-[12.5px] font-bold shadow-lg`}
                      >
                        Botón principal
                      </span>
                      <span
                        className={`h-9 px-4 ${cornerCls} border inline-flex items-center text-[12.5px] font-semibold ${
                          isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border-strong)]'
                        }`}
                      >
                        Botón neutro
                      </span>
                    </div>
                  </div>
                </section>

                <SettingsCheckCard
                  label="Mostrar miniaturas en biblioteca"
                  description="Muestra vistas previas reales junto a cada recurso importado."
                  checked={prefs.showThumbnailsInLibrary}
                  onChange={(v) => update({ showThumbnailsInLibrary: v })}
                  accentColor={primary}
                  isLight={isLight}
                />
              </>
            )}

            {/* ======================= EDITOR Y EDICIÓN ======================= */}
            {section === 'editor' && (
              <>
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                  <div>
                    <h2 className="text-[15.5px] font-bold inline-flex items-center gap-2">
                      <Sliders className="w-4 h-4" style={{ color: primary }} />
                      <span>Comportamiento general y del editor</span>
                    </h2>
                    <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                      Ajusta el inicio de la aplicación y las duraciones predeterminadas de nuevos elementos.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <SettingsCheckCard
                      label="Abrir menú principal al iniciar"
                      description="Muestra la galería de proyectos al abrir BreatheCut."
                      checked={prefs.openHubOnStart}
                      onChange={(v) => update({ openHubOnStart: v })}
                      accentColor={primary}
                      isLight={isLight}
                    />
                    <SettingsCheckCard
                      label="Confirmar antes de eliminar proyectos"
                      description="Evita borrados accidentales desde la biblioteca."
                      checked={prefs.confirmBeforeDelete}
                      onChange={(v) => update({ confirmBeforeDelete: v })}
                      accentColor={primary}
                      isLight={isLight}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                    {[
                      {
                        label: 'Imágenes por defecto (s)',
                        value: prefs.defaultImageDurationSec,
                        min: 0.5,
                        max: 60,
                        step: 0.5,
                        onChange: (n: number) => update({ defaultImageDurationSec: Math.max(0.5, n || 5) }),
                      },
                      {
                        label: 'Textos y formas (s)',
                        value: prefs.defaultTextDurationSec,
                        min: 0.5,
                        max: 60,
                        step: 0.5,
                        onChange: (n: number) => update({ defaultTextDurationSec: Math.max(0.5, n || 4) }),
                      },
                      {
                        label: 'Transiciones (s)',
                        value: prefs.defaultTransitionDurationSec,
                        min: 0.1,
                        max: 5,
                        step: 0.1,
                        onChange: (n: number) => update({ defaultTransitionDurationSec: Math.max(0.1, n || 0.6) }),
                      },
                    ].map((field) => (
                      <label key={field.label} className="space-y-1.5 block">
                        <span className="text-[12px] font-semibold">{field.label}</span>
                        <input
                          type="number"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={field.value}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                          className={`w-full h-10 px-3 rounded-xl border text-[13px] font-mono tabular-nums outline-none ${
                            isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                          }`}
                        />
                      </label>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* ======================= LÍNEA DE TIEMPO ======================= */}
            {section === 'timeline' && (
              <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                <div>
                  <h2 className="text-[15.5px] font-bold">Comportamiento de la línea de tiempo</h2>
                  <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                    Configura la lectura visual de pistas, ajuste magnético y seguimiento del cabezal.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <SettingsCheckCard
                    label="Desplazamiento automático en reproducción"
                    description="Sigue automáticamente al cabezal cuando llega al borde."
                    checked={prefs.autoScrollDuringPlayback}
                    onChange={(v) => update({ autoScrollDuringPlayback: v })}
                    accentColor={primary}
                    isLight={isLight}
                  />
                  <SettingsCheckCard
                    label="Ajuste a fotogramas (Snap)"
                    description="Facilita alinear cortes y transiciones con precisión."
                    checked={prefs.snapEnabledByDefault}
                    onChange={(v) => update({ snapEnabledByDefault: v })}
                    accentColor={primary}
                    isLight={isLight}
                  />
                  <SettingsCheckCard
                    label="Mostrar formas de onda de audio"
                    description="Dibuja la envolvente de sonido sobre los clips de audio."
                    checked={prefs.showAudioWaveforms}
                    onChange={(v) => update({ showAudioWaveforms: v })}
                    accentColor={primary}
                    isLight={isLight}
                  />
                  <SettingsCheckCard
                    label="Colores identificativos de pista"
                    description="Distingue visualmente vídeo, audio, texto y formas."
                    checked={prefs.showTrackColors}
                    onChange={(v) => update({ showTrackColors: v })}
                    accentColor={primary}
                    isLight={isLight}
                  />
                </div>
              </section>
            )}

            {/* ======================= REPRODUCCIÓN Y AUDIO ======================= */}
            {section === 'playback' && (
              <>
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                  <div>
                    <h2 className="text-[15.5px] font-bold inline-flex items-center gap-2">
                      <Play className="w-4 h-4" style={{ color: primary }} />
                      <span>Reproducción y visor</span>
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <SettingsCheckCard
                      label="Reproducción en bucle"
                      description="Vuelve automáticamente al inicio al terminar la secuencia."
                      checked={prefs.loopPlayback}
                      onChange={(v) => update({ loopPlayback: v })}
                      accentColor={primary}
                      isLight={isLight}
                    />
                    <SettingsCheckCard
                      label="Pausar al cambiar de ventana"
                      description="Detiene la vista previa cuando sales de BreatheCut."
                      checked={prefs.pauseOnWindowBlur}
                      onChange={(v) => update({ pauseOnWindowBlur: v })}
                      accentColor={primary}
                      isLight={isLight}
                    />
                  </div>
                  <label className="space-y-1.5 block max-w-xs">
                    <span className="text-[12px] font-semibold">Calidad objetivo de vista previa</span>
                    <select
                      value={prefs.previewQuality}
                      onChange={(e) => update({ previewQuality: e.target.value as PreviewQuality })}
                      className={`w-full h-10 px-3 rounded-xl border text-[12.5px] outline-none ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                      }`}
                    >
                      <option value="full">Completa (100%)</option>
                      <option value="balanced">Equilibrada</option>
                      <option value="fast">Rápida</option>
                    </select>
                  </label>
                </section>

                <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                  <div>
                    <h2 className="text-[15.5px] font-bold inline-flex items-center gap-2">
                      <Volume2 className="w-4 h-4" style={{ color: primary }} />
                      <span>Audio y monitorización</span>
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-end">
                    <label className="space-y-1.5 block">
                      <span className="text-[12px] font-semibold">Frecuencia de muestreo predeterminada</span>
                      <select
                        value={prefs.defaultAudioSampleRate}
                        onChange={(e) =>
                          update({ defaultAudioSampleRate: Number(e.target.value) as 44100 | 48000 | 96000 })
                        }
                        className={`w-full h-10 px-3 rounded-xl border text-[12.5px] font-mono tabular-nums outline-none ${
                          isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                        }`}
                      >
                        <option value={44100}>44.1 kHz</option>
                        <option value={48000}>48 kHz</option>
                        <option value={96000}>96 kHz</option>
                      </select>
                    </label>
                    <label className="space-y-2 block">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold">Volumen maestro</span>
                        <span
                          style={{ color: 'var(--bc-accent-text)' }}
                          className="font-mono font-bold tabular-nums"
                        >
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
                        style={{ accentColor: primary }}
                        className="w-full h-1.5 rounded-full cursor-pointer"
                      />
                    </label>
                  </div>
                </section>
              </>
            )}

            {/* ======================= RENDIMIENTO ======================= */}
            {section === 'performance' && (
              <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                <div>
                  <h2 className="text-[15.5px] font-bold">Rendimiento y aceleración</h2>
                  <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                    Optimiza la fluidez de decodificación y previsualización en tiempo real.
                  </p>
                </div>
                <SettingsCheckCard
                  label="Preferir aceleración por hardware"
                  description="Permite usar decodificación y composición acelerada cuando el sistema lo admita."
                  checked={prefs.hardwareAcceleration}
                  onChange={(v) => update({ hardwareAcceleration: v })}
                  accentColor={primary}
                  isLight={isLight}
                />
                <div
                  className={`rounded-xl border p-4 text-[12px] leading-relaxed text-[var(--bc-text-secondary)] ${
                    isLight ? 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                  }`}
                >
                  Los recursos multimedia se mantienen vinculados en su ubicación original sin copiarlos al
                  archivo .bcut. La lectura de metadatos ISO BMFF se ejecuta en un Worker en segundo plano.
                </div>
              </section>
            )}

            {/* ======================= ALMACENAMIENTO ======================= */}
            {section === 'storage' && (
              <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
                <div>
                  <h2 className="text-[15.5px] font-bold">Almacenamiento y recuperación local</h2>
                  <p className="text-[12px] text-[var(--bc-text-muted)] mt-0.5">
                    Protege tu trabajo automáticamente con borradores locales y rutas de referencia.
                  </p>
                </div>
                <SettingsCheckCard
                  label="Guardado automático de recuperación"
                  description="Crea un borrador local para proteger tus cambios ante cierres inesperados."
                  checked={prefs.autosaveEnabled}
                  onChange={(v) => update({ autosaveEnabled: v })}
                  accentColor={primary}
                  isLight={isLight}
                />
                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-3.5">
                  <label className="space-y-1.5 block">
                    <span className="text-[12px] font-semibold">Intervalo (segundos)</span>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={prefs.autosaveIntervalSec}
                      onChange={(e) =>
                        update({ autosaveIntervalSec: Math.max(1, Number(e.target.value) || 3) })
                      }
                      className={`w-full h-10 px-3 rounded-xl border text-[13px] font-mono tabular-nums outline-none ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                      }`}
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-[12px] font-semibold">Carpeta predeterminada de referencia</span>
                    <input
                      type="text"
                      value={prefs.defaultProjectDirectoryLabel}
                      onChange={(e) => update({ defaultProjectDirectoryLabel: e.target.value })}
                      placeholder="Ej. D:\\Videos\\BreatheCut"
                      className={`w-full h-10 px-3 rounded-xl border text-[12.5px] outline-none ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)]'
                      }`}
                    />
                  </label>
                </div>
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={resetPreferences}
                    className={`h-9 px-3.5 ${cornerCls} border text-[12px] font-semibold inline-flex items-center gap-2 transition-colors ${
                      isLight
                        ? 'bg-white border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)]'
                        : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border-strong)] hover:bg-white/[0.08]'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restablecer preferencias</span>
                  </button>
                </div>
              </section>
            )}

            {/* ======================= ATAJOS Y AYUDA ======================= */}
            {section === 'shortcuts' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {SHORTCUT_GROUPS.map((group) => (
                  <section key={group.title} className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
                    <h2
                      style={{ color: 'var(--bc-accent-text)' }}
                      className="text-[12px] font-extrabold tracking-wide uppercase"
                    >
                      {group.title}
                    </h2>
                    <div className="space-y-3.5">
                      {group.items.map((item) => (
                        <div key={item.keys} className="space-y-1">
                          <kbd
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg border font-mono text-[11px] font-bold ${
                              isLight
                                ? 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border-strong)] text-[var(--bc-text-primary)]'
                                : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border-strong)] text-[var(--bc-text-primary)]'
                            }`}
                          >
                            {item.keys}
                          </kbd>
                          <p className="text-[11.5px] leading-snug text-[var(--bc-text-muted)]">
                            {item.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {/* ======================= ACTUALIZACIONES E INSTALADOR ======================= */}
            {section === 'updates' && (
              <>
                <section className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${cardSurface}`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-[16px] font-bold">Centro de actualizaciones</h2>
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-400">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Aplicación de escritorio Windows</span>
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--bc-text-muted)]">
                        Canal de escritorio conectado a GitHub Releases para BreatheCut.
                      </p>
                      <p className="text-[11px] text-[var(--bc-text-muted)] inline-flex items-center gap-1.5 pt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>Todos tus proyectos se guardan localmente en tu equipo.</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setChangelogOpen(true)}
                        className={`h-9 px-3.5 ${cornerCls} border text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                          isLight
                            ? 'bg-white border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)]'
                            : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border-strong)] hover:bg-white/[0.08]'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Ver novedades</span>
                      </button>
                      <a
                        href={RELEASES_URL}
                        target="_blank"
                        rel="noreferrer"
                        style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                        className={`h-9 px-4 ${cornerCls} text-[12px] font-bold inline-flex items-center gap-1.5 shadow-lg hover:brightness-110 transition-all`}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Descargar .exe</span>
                      </a>
                    </div>
                  </div>

                  {/* Version Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div
                      className={`rounded-xl border p-4 space-y-1 ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <p className="text-[11px] text-[var(--bc-text-muted)]">Versión instalada</p>
                      <p className="font-mono text-[22px] font-extrabold">v{INSTALLED_VERSION}</p>
                      <p className="text-[11px] text-[var(--bc-text-muted)]">
                        Esquema de proyecto .bcut v1
                      </p>
                    </div>
                    <div
                      className={`rounded-xl border p-4 space-y-1 ${
                        isLight ? 'bg-white border-[var(--bc-border)]' : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)]'
                      }`}
                    >
                      <p className="text-[11px] text-[var(--bc-text-muted)]">Canal oficial</p>
                      <p
                        style={{ color: 'var(--bc-accent-text)' }}
                        className="font-mono text-[22px] font-extrabold"
                      >
                        GitHub Releases
                      </p>
                      <p className="text-[11px] text-[var(--bc-text-muted)]">
                        Instalador Windows x64 (NSIS)
                      </p>
                    </div>
                  </div>

                  {/* 4-Step Pipeline Visual */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {['01 Comprobar', '02 Disponible', '03 Descargando', '04 Lista para instalar'].map(
                      (step, idx) => (
                        <div
                          key={step}
                          style={
                            idx === 0
                              ? { borderColor: `${primary}66`, color: 'var(--bc-accent-text)' }
                              : undefined
                          }
                          className={`h-10 px-3 rounded-xl border text-[11.5px] font-medium flex items-center ${
                            idx === 0
                              ? 'bg-[var(--bc-accent-soft)]'
                              : isLight
                                ? 'bg-white border-[var(--bc-border)] text-[var(--bc-text-muted)]'
                                : 'bg-[var(--bc-bg-input)] border-[var(--bc-border)] text-[var(--bc-text-muted)]'
                          }`}
                        >
                          {step}
                        </div>
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setChangelogOpen(true)}
                    style={{ color: 'var(--bc-accent-text)' }}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-bold hover:underline"
                  >
                    <ChevronDown className="w-4 h-4" />
                    <span>Ver notas de la publicación</span>
                  </button>
                </section>

                <section className={`rounded-2xl border p-5 sm:p-6 space-y-3 ${cardSurface}`}>
                  <h3 className="text-[14.5px] font-bold">
                    Actualización ligera por bloques y respaldo automático de tema
                  </h3>
                  <p className="text-[12px] leading-relaxed text-[var(--bc-text-muted)]">
                    En Windows se conservan tus proyectos locales, tu tema, tus colores y tu configuración en
                    la carpeta de usuario sin sobrescribir tu trabajo.
                  </p>
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2 h-9 px-4 ${cornerCls} border text-[12px] font-semibold transition-colors ${
                      isLight
                        ? 'bg-white border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)]'
                        : 'bg-[var(--bc-bg-input)] border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)]'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ver publicaciones en GitHub</span>
                  </a>
                </section>
              </>
            )}
          </div>
        </main>
      </div>

      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
    </div>
  );
}
