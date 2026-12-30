import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Download,
  FileText,
  Film,
  Folder,
  FolderInput,
  FolderOpen,
  History,
  Home,
  Info,
  LayoutGrid,
  Moon,
  MoreVertical,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDuration } from '../core/timeline/timebase';
import {
  ASSET_PACKS,
  BUILT_IN_ASSETS,
  svgToDataUrl,
  type BuiltInAssetCategory,
} from '../engines/assets/AssetCatalog';
import { VIRAL_TEMPLATE_CATALOG } from '../engines/templates/TemplateCatalog';
import type { SavedProjectSummary } from '../services/projectLibrary';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { FrameRate, Resolution } from '../types/time';
import { AppLogo } from './AppLogo';
import { ChangelogModal } from './ChangelogModal';
import { HeroIllustrationCarousel } from './hub/HeroIllustrations';
import { TemplatesCenter } from './templates/TemplatesCenter';

type HubSection = 'home' | 'projects' | 'templates' | 'store';

interface ProjectTemplate {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly resolution: Resolution;
  readonly frameRate: FrameRate;
  readonly aspectLabel: string;
  readonly audioSampleRate: 44100 | 48000 | 96000;
  readonly gradient: string;
}

const PROJECT_TEMPLATES: ReadonlyArray<ProjectTemplate> = [
  {
    id: 'tpl-yt-1080',
    name: 'YouTube Full HD',
    subtitle: 'Horizontal panorámico ideal para vlogs, reseñas y tutoriales.',
    resolution: { width: 1920, height: 1080 },
    frameRate: { numerator: 30, denominator: 1, label: '30 fps' },
    aspectLabel: '16:9',
    audioSampleRate: 48000,
    gradient: 'from-[#1E293B] via-[#151D2B] to-[#0B0E14]',
  },
  {
    id: 'tpl-short-vertical',
    name: 'Short / Reels / TikTok',
    subtitle: 'Formato vertical optimizado para móvil y contenido rápido.',
    resolution: { width: 1080, height: 1920 },
    frameRate: { numerator: 60, denominator: 1, label: '60 fps' },
    aspectLabel: '9:16',
    audioSampleRate: 48000,
    gradient: 'from-[#1A2433] via-[#121924] to-[#0B0D12]',
  },
  {
    id: 'tpl-square',
    name: 'Publicación Cuadrada',
    subtitle: 'Equilibrado para redes sociales, anuncios y carruseles.',
    resolution: { width: 1080, height: 1080 },
    frameRate: { numerator: 30, denominator: 1, label: '30 fps' },
    aspectLabel: '1:1',
    audioSampleRate: 48000,
    gradient: 'from-[#222938] via-[#161B24] to-[#0C0F14]',
  },
  {
    id: 'tpl-tutorial-60',
    name: 'Tutorial 60 fps',
    subtitle: 'Alta fluidez para capturas de pantalla, software y gaming.',
    resolution: { width: 1920, height: 1080 },
    frameRate: { numerator: 60, denominator: 1, label: '60 fps' },
    aspectLabel: '16:9',
    audioSampleRate: 48000,
    gradient: 'from-[#1E3A5F] via-[#132238] to-[#0B101A]',
  },
  {
    id: 'tpl-cinema-4k',
    name: 'Cine 4K UHD',
    subtitle: 'Resolución máxima a 24 fotogramas para acabado cinematográfico.',
    resolution: { width: 3840, height: 2160 },
    frameRate: { numerator: 24, denominator: 1, label: '24 fps' },
    aspectLabel: '16:9',
    audioSampleRate: 48000,
    gradient: 'from-[#1F242D] via-[#12151C] to-[#08090C]',
  },
  {
    id: 'tpl-podcast',
    name: 'Podcast y Audio',
    subtitle: 'Base ligera enfocada en entrevistas, voz y subtítulos.',
    resolution: { width: 1280, height: 720 },
    frameRate: { numerator: 25, denominator: 1, label: '25 fps' },
    aspectLabel: '16:9',
    audioSampleRate: 48000,
    gradient: 'from-[#132A24] via-[#0D1E19] to-[#08100E]',
  },
];

const FALLBACK_CARD_GRADIENTS = [
  'from-[#1E293B] via-[#273549] to-[#334155]',
  'from-[#161D29] via-[#1F2937] to-[#2D3A4F]',
  'from-[#122620] via-[#1B3A31] to-[#244D40]',
  'from-[#182234] via-[#23324D] to-[#2F4568]',
];

function formatRelativeSpanishDate(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Hace un momento';
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? 'Hace 1 hora' : `Hace ${hours} horas`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Hace 1 día';
  if (days < 7) return `Hace ${days} días`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return weeks === 1 ? 'Hace 1 semana' : `Hace ${weeks} semanas`;
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function ProjectHub() {
  const savedProjects = useEditorStore((s) => s.savedProjects);
  const currentProjectName = useEditorStore((s) => s.project.metadata.name);
  const currentClipCount = useEditorStore((s) => s.project.timeline.items.length);
  const installedAssetPacks = useEditorStore((s) => s.installedAssetPacks);

  const setNewProjectModalOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const setSettingsModalOpen = useEditorStore((s) => s.setSettingsModalOpen);
  const setCurrentView = useEditorStore((s) => s.setCurrentView);
  const createProject = useEditorStore((s) => s.createProject);
  const openProject = useEditorStore((s) => s.openProject);
  const importProjectToLibrary = useEditorStore((s) => s.importProjectToLibrary);
  const openSavedProject = useEditorStore((s) => s.openSavedProject);
  const deleteProjectFromLibrary = useEditorStore((s) => s.deleteProjectFromLibrary);
  const installAssetPack = useEditorStore((s) => s.installAssetPack);
  const uninstallAssetPack = useEditorStore((s) => s.uninstallAssetPack);
  const setTemplateWizardTemplateId = useEditorStore((s) => s.setTemplateWizardTemplateId);

  const theme = usePreferencesStore((s) => s.preferences.theme);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const isDark = theme !== 'light' && theme !== 'paper';

  const [section, setSection] = useState<HubSection>('home');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'duration'>('recent');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SavedProjectSummary | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  // Store filters
  const [storeQuery, setStoreQuery] = useState('');
  const [storeCategory, setStoreCategory] = useState<'all' | BuiltInAssetCategory>('all');
  const [storeOnlyInstalled, setStoreOnlyInstalled] = useState(false);

  const STORE_CATEGORIES: ReadonlyArray<{ id: 'all' | BuiltInAssetCategory; label: string }> = [
    { id: 'all', label: 'Todos' },
    { id: 'stickers', label: 'Stickers' },
    { id: 'icons', label: 'Iconos' },
    { id: 'backgrounds', label: 'Fondos' },
    { id: 'templates', label: 'Plantillas' },
    { id: 'overlays', label: 'Marcos y HUD' },
  ];

  const CATEGORY_LABELS: Record<BuiltInAssetCategory, string> = {
    stickers: 'Stickers',
    icons: 'Iconos',
    backgrounds: 'Fondos',
    templates: 'Plantillas',
    overlays: 'Marcos y HUD',
  };

  const uninstalledPackIds = useMemo(
    () => ASSET_PACKS.filter((p) => !installedAssetPacks.includes(p.id)).map((p) => p.id),
    [installedAssetPacks]
  );

  const filteredStorePacks = useMemo(() => {
    const q = storeQuery.trim().toLowerCase();
    return ASSET_PACKS.filter((pack) => {
      if (storeOnlyInstalled && !installedAssetPacks.includes(pack.id)) return false;
      if (storeCategory !== 'all' && pack.category !== storeCategory) return false;
      if (!q) return true;
      const inPack =
        pack.name.toLowerCase().includes(q) ||
        pack.description.toLowerCase().includes(q) ||
        CATEGORY_LABELS[pack.category].toLowerCase().includes(q);
      if (inPack) return true;
      return BUILT_IN_ASSETS.some(
        (a) => a.packId === pack.id && (a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q))
      );
    });
  }, [storeQuery, storeCategory, storeOnlyInstalled, installedAssetPacks]);

  const sortedRecent = useMemo(
    () =>
      [...savedProjects].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    [savedProjects]
  );

  const filteredProjects = useMemo(() => {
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

  const recentPreviewCards = sortedRecent.slice(0, 4);

  const startFromTemplate = (tpl: ProjectTemplate) => {
    createProject({
      name: tpl.name,
      resolution: tpl.resolution,
      frameRate: tpl.frameRate,
      audioSampleRate: tpl.audioSampleRate,
      aspectRatioLabel: tpl.aspectLabel,
    });
  };

  return (
    <div
      className="h-screen w-screen flex overflow-hidden bc-ambient-surface text-[var(--bc-text-primary)]"
      onClick={() => openMenuId && setOpenMenuId(null)}
    >
      {/* Left Sidebar harmonized with global theme & crisp border */}
      <aside
        aria-label="Menú principal"
        className="relative w-[228px] shrink-0 flex flex-col border-r border-[var(--bc-border)] bg-[var(--bc-bg-rail)]/92 backdrop-blur-md overflow-hidden select-none shadow-[var(--bc-inner-highlight)]"
      >
        {/* Decorative subtle bottom wave glow reacting to active accent */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 240"
          className={`pointer-events-none absolute -bottom-8 -left-6 w-[260px] h-[220px] ${
            isDark ? 'opacity-35' : 'opacity-18'
          }`}
        >
          <path
            d="M0,120 C70,80 120,165 240,105 L240,240 L0,240 Z"
            fill="url(#bcHubWave)"
          />
          <defs>
            <linearGradient id="bcHubWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--bc-accent)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--bc-bg-rail)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
        </svg>

        {/* Centered mandatory app logo */}
        <div className="relative pt-8 pb-6 flex flex-col items-center justify-center gap-2 shrink-0">
          <div
            className="p-1.5 border border-white/20"
            style={{
              background: 'var(--bc-accent-fill)',
              borderRadius: 'calc(var(--bc-radius-card) + 2px)',
              boxShadow: '0 10px 30px -8px color-mix(in srgb, var(--bc-accent) 65%, transparent)',
            }}
          >
            <AppLogo size={46} className="rounded-xl ring-0" />
          </div>
          <span className="text-[11px] font-medium tracking-wide text-[var(--bc-text-muted)]">
            BreatheCut · by layCO
          </span>
        </div>

        {/* Navigation links cleanly grouped */}
        <nav className="relative flex-1 min-h-0 overflow-y-auto px-3.5 space-y-5">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--bc-text-muted)]">
              Principal
            </p>
            {([
              { id: 'home' as const, label: 'Inicio', icon: Home },
              {
                id: 'projects' as const,
                label: 'Proyectos',
                icon: Folder,
                badge: savedProjects.length > 0 ? String(savedProjects.length) : undefined,
              },
              { id: 'templates' as const, label: 'Plantillas', icon: LayoutGrid },
            ]).map(({ id, label, icon: Icon, badge }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  aria-current={active ? 'page' : undefined}
                  style={
                    active
                      ? {
                          background: 'var(--bc-accent-fill)',
                          color: 'var(--bc-accent-contrast)',
                          borderRadius: 'var(--bc-radius-btn)',
                          boxShadow:
                            '0 8px 20px -10px color-mix(in srgb, var(--bc-accent) 75%, transparent), inset 0 1px 0 rgba(255,255,255,0.2)',
                        }
                      : { borderRadius: 'var(--bc-radius-btn)' }
                  }
                  className={`w-full h-10 px-3 border flex items-center justify-between gap-2 text-[13px] font-medium transition-all ${
                    active
                      ? 'border-white/15'
                      : 'border-transparent text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)] hover:border-[var(--bc-border)]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                        active
                          ? 'bg-black/20 text-current'
                          : 'bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[var(--bc-text-secondary)]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setSection('store')}
              aria-current={section === 'store' ? 'page' : undefined}
              style={
                section === 'store'
                  ? {
                      background: 'var(--bc-accent-fill)',
                      color: 'var(--bc-accent-contrast)',
                      borderRadius: 'var(--bc-radius-btn)',
                      boxShadow:
                        '0 8px 20px -10px color-mix(in srgb, var(--bc-accent) 75%, transparent), inset 0 1px 0 rgba(255,255,255,0.2)',
                    }
                  : { borderRadius: 'var(--bc-radius-btn)' }
              }
              className={`w-full h-10 px-3 border flex items-center justify-between gap-2 text-[13px] font-medium transition-all ${
                section === 'store'
                  ? 'border-white/15'
                  : 'border-transparent text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)] hover:border-[var(--bc-border)]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <ShoppingBag className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
                <span className="truncate">Tienda</span>
              </span>
              <span
                style={
                  section === 'store'
                    ? undefined
                    : {
                        background: 'var(--bc-accent-fill)',
                        color: 'var(--bc-accent-contrast)',
                      }
                }
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 tabular-nums ${
                  section === 'store' ? 'bg-black/20 text-current' : ''
                }`}
              >
                {ASSET_PACKS.length}
              </span>
            </button>
          </div>

          <div className="h-px mx-2 bg-[var(--bc-border-subtle)]" />

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--bc-text-muted)]">
              Sistema
            </p>
            <button
              type="button"
              onClick={() => setChangelogOpen(true)}
              style={{ borderRadius: 'var(--bc-radius-btn)' }}
              className={`w-full h-10 px-3 border flex items-center justify-between gap-2 text-[13px] font-medium transition-all ${
                isDark
                  ? 'bg-amber-500/10 border-amber-400/30 text-[#F6F1DE] hover:border-amber-400/60 hover:bg-amber-500/15'
                  : 'bg-amber-50 border-amber-400/50 text-amber-950 hover:bg-amber-100'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <FileText className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
                <span className="truncate">Changelog</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 tabular-nums ${
                  isDark
                    ? 'border-amber-400/60 text-amber-200 bg-amber-400/15'
                    : 'border-amber-500/60 text-amber-900 bg-amber-200/60'
                }`}
              >
                v2.0.5
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              style={{ borderRadius: 'var(--bc-radius-btn)' }}
              className="w-full h-10 px-3 border border-transparent flex items-center gap-3 text-[13px] font-medium text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)] hover:border-[var(--bc-border)] transition-all"
            >
              <Settings className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
              <span className="truncate">Configuración</span>
            </button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              style={{ borderRadius: 'var(--bc-radius-btn)' }}
              className="w-full h-10 px-3 border border-transparent flex items-center gap-3 text-[13px] font-medium text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)] hover:border-[var(--bc-border)] transition-all"
            >
              <Info className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
              <span className="truncate">Acerca de</span>
            </button>
          </div>
        </nav>

        {/* Bottom Dark/Light Mode Switch */}
        <div className="relative p-3.5 shrink-0">
          <div
            style={{ borderRadius: 'var(--bc-radius-btn)' }}
            className="h-11 px-3 border border-[var(--bc-border)] bg-[var(--bc-bg-panel)]/90 flex items-center justify-between gap-2 shadow-[var(--bc-inner-highlight)]"
          >
            <div className="flex items-center gap-2 text-[12.5px] font-medium min-w-0">
              {isDark ? (
                <Moon className="w-4 h-4 shrink-0" style={{ color: 'var(--bc-accent-text)' }} />
              ) : (
                <Sun className="w-4 h-4 shrink-0" style={{ color: 'var(--bc-accent-text)' }} />
              )}
              <span className="truncate">{isDark ? 'Modo Oscuro' : 'Modo Claro'}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isDark}
              aria-label="Cambiar entre modo oscuro y claro"
              onClick={() => setTheme(isDark ? 'light' : 'obsidian')}
              style={isDark ? { background: 'var(--bc-accent-fill)' } : undefined}
              className={`relative w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                isDark ? '' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
                  isDark ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Subtle top bar when a project is active in editor */}
        {currentClipCount > 0 && (
          <div className="h-11 shrink-0 px-6 flex items-center justify-end border-b border-[var(--bc-border)] bg-[var(--bc-bg-rail)]/80 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setCurrentView('editor')}
              style={{
                backgroundColor: 'var(--bc-accent-soft)',
                borderColor: 'var(--bc-accent-border)',
                color: 'var(--bc-accent-text)',
                borderRadius: 'var(--bc-radius-btn)',
              }}
              className="flex items-center gap-1.5 h-7 px-3 border text-[12px] font-semibold hover:brightness-110 transition-all"
            >
              <span>Volver a {currentProjectName}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-6 lg:px-8 py-6 lg:py-8">
          <div className="max-w-[1160px] mx-auto space-y-8">
            {/* HOME VIEW */}
            {section === 'home' && (
              <>
                {/* Hero Banner with rotating transparent 2D vector illustrations */}
                <section
                  style={{ borderRadius: 'var(--bc-radius-panel)' }}
                  className="relative overflow-hidden border border-[var(--bc-border-strong)] bc-family-panel px-7 py-7 lg:px-10 lg:py-9 min-h-[298px] grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] items-center gap-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.65)]"
                >
                  {/* Soft ambient glow synced with active theme & accent */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-20 -top-24 w-96 h-96 rounded-full blur-3xl ${
                      isDark ? 'opacity-30' : 'opacity-18'
                    }`}
                    style={{ background: 'radial-gradient(circle, var(--bc-accent) 0%, transparent 70%)' }}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -left-20 -bottom-24 w-80 h-80 rounded-full blur-3xl ${
                      isDark ? 'opacity-18' : 'opacity-12'
                    }`}
                    style={{ background: 'radial-gradient(circle, var(--bc-accent-secondary) 0%, transparent 70%)' }}
                  />

                  {/* Left Copy & Buttons */}
                  <div className="relative z-10 max-w-[540px] space-y-4">
                    <div
                      style={{
                        borderColor: 'var(--bc-accent-border)',
                        backgroundColor: 'var(--bc-accent-soft)',
                        color: 'var(--bc-accent-text)',
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-semibold tracking-wide"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Estudio creativo de vídeo · v2.0.5</span>
                    </div>

                    <div className="space-y-2">
                      <h1 className="font-display text-[36px] lg:text-[46px] font-bold tracking-tight leading-[1.08]">
                        Da vida a tus{' '}
                        <span
                          className="bg-clip-text text-transparent"
                          style={{
                            backgroundImage:
                              'linear-gradient(120deg, var(--bc-accent-text), var(--bc-accent))',
                          }}
                        >
                          ideas
                        </span>
                      </h1>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 240 16"
                        className="w-[210px] h-3"
                        fill="none"
                      >
                        <path
                          d="M3 12C62 3 142 2 237 11"
                          stroke="url(#bcHeroUnderline)"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                        <defs>
                          <linearGradient
                            id="bcHeroUnderline"
                            x1="0"
                            y1="0"
                            x2="240"
                            y2="0"
                            gradientUnits="userSpaceOnUse"
                          >
                            <stop offset="0%" stopColor="var(--bc-accent-secondary)" />
                            <stop offset="100%" stopColor="var(--bc-accent)" stopOpacity="0.15" />
                          </linearGradient>
                        </defs>
                      </svg>
                    </div>

                    <p className="text-[15.5px] lg:text-[17px] leading-relaxed max-w-[460px] text-[var(--bc-text-secondary)]">
                      Edita tus vídeos de forma fácil y profesional con herramientas potentes y una interfaz intuitiva.
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setNewProjectModalOpen(true)}
                        className="h-11 px-5 bc-family-accent-button text-[13.5px] font-semibold flex items-center gap-2 whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Nuevo proyecto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void openProject()}
                        style={{ borderRadius: 'var(--bc-radius-btn)' }}
                        className="h-11 px-5 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)]/85 hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-primary)] text-[13.5px] font-medium flex items-center gap-2 transition-colors whitespace-nowrap shadow-[var(--bc-inner-highlight)]"
                      >
                        <FolderOpen className="w-4 h-4" />
                        <span>Abrir proyecto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSection('templates')}
                        style={{ borderRadius: 'var(--bc-radius-btn)' }}
                        className="h-11 px-5 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)]/85 hover:bg-[var(--bc-bg-hover)] text-[var(--bc-text-primary)] text-[13.5px] font-medium flex items-center gap-2 transition-colors whitespace-nowrap shadow-[var(--bc-inner-highlight)]"
                      >
                        <LayoutGrid className="w-4 h-4" />
                        <span>Plantillas</span>
                      </button>
                    </div>
                  </div>

                  {/* Right Rotating 2D Vector Illustration (true transparent background) */}
                  <div className="relative z-10 flex items-center justify-center md:justify-end">
                    <HeroIllustrationCarousel isDark={isDark} />
                  </div>
                </section>

                {/* Recent Projects Section */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <History
                          className="w-5 h-5"
                          style={{ color: 'var(--bc-accent-text)' }}
                        />
                        <h2 className="font-display text-[20px] font-bold tracking-tight">
                          Proyectos recientes
                        </h2>
                      </div>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border border-[var(--bc-border)] bg-[var(--bc-bg-panel)]/85 text-[var(--bc-text-secondary)]">
                        {savedProjects.length} {savedProjects.length === 1 ? 'proyecto' : 'proyectos'} ·{' '}
                        {installedAssetPacks.length} {installedAssetPacks.length === 1 ? 'complemento activo' : 'complementos activos'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSection('projects')}
                      style={{ color: 'var(--bc-accent-text)' }}
                      className="flex items-center gap-1.5 text-[13px] font-semibold hover:brightness-110 transition-all"
                    >
                      <span>Ver todos</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                    {/* First card: Dashed Create New Project */}
                    <button
                      type="button"
                      onClick={() => setNewProjectModalOpen(true)}
                      style={{
                        borderColor: 'var(--bc-accent-border)',
                        borderRadius: 'var(--bc-radius-card)',
                      }}
                      className="group border-2 border-dashed bg-[var(--bc-bg-panel)]/80 hover:bg-[var(--bc-bg-elevated)] min-h-[196px] p-5 flex flex-col items-center justify-center gap-3 text-center transition-all shadow-[var(--bc-inner-highlight)]"
                    >
                      <span
                        style={{
                          background: 'var(--bc-button-fill)',
                          color: 'var(--bc-button-contrast)',
                        }}
                        className="w-11 h-11 rounded-full flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform"
                      >
                        <Plus className="w-5 h-5 stroke-[2.5]" />
                      </span>
                      <span className="text-[13.5px] font-semibold leading-snug max-w-[140px]">
                        Crear un nuevo proyecto
                      </span>
                    </button>

                    {/* Real Recent Project Cards */}
                    {recentPreviewCards.map((proj, idx) => {
                      const fallbackGrad = FALLBACK_CARD_GRADIENTS[idx % FALLBACK_CARD_GRADIENTS.length];
                      const menuOpen = openMenuId === proj.id;

                      return (
                        <article
                          key={proj.id}
                          onClick={() => void openSavedProject(proj)}
                          className="group relative cursor-pointer bc-family-card hover:border-[var(--bc-accent-border)] overflow-hidden flex flex-col transition-all"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden relative bg-[var(--bc-bg-stage)] border-b border-[var(--bc-border-subtle)]">
                            {proj.thumbnailDataUrl ? (
                              <img
                                src={proj.thumbnailDataUrl}
                                alt={proj.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className={`w-full h-full bg-gradient-to-br ${fallbackGrad} flex flex-col items-center justify-center text-white/85`}>
                                <Film className="w-6 h-6 opacity-85 mb-1" />
                                <span className="text-[10px] font-mono-tabular opacity-80">
                                  {proj.resolutionLabel}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="p-3.5 flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <h3 className="text-[14px] font-semibold truncate">{proj.name}</h3>
                              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--bc-text-muted)]">
                                <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                <span className="truncate">
                                  {formatRelativeSpanishDate(proj.updatedAt)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              aria-label={`Opciones de ${proj.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(menuOpen ? null : proj.id);
                              }}
                              className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)] transition-colors"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>

                          {menuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              style={{ borderRadius: 'var(--bc-radius-btn)' }}
                              className="absolute right-2.5 bottom-12 z-30 w-40 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] text-[var(--bc-text-primary)] p-1.5 shadow-2xl text-[12px] space-y-0.5"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void openSavedProject(proj);
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-left hover:bg-[var(--bc-bg-hover)]"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>Abrir</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmDelete(proj);
                                }}
                                className="w-full px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-left text-red-400 hover:bg-red-500/15"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  {savedProjects.length === 0 && (
                    <div className="text-[12.5px] flex flex-wrap items-center gap-2 text-[var(--bc-text-muted)]">
                      <span>Aún no hay proyectos guardados. Puedes crear uno nuevo o</span>
                      <button
                        type="button"
                        onClick={() => void importProjectToLibrary()}
                        style={{ color: 'var(--bc-accent-text)' }}
                        className="hover:underline font-medium"
                      >
                        importar un archivo .bcut
                      </button>
                      <span>o</span>
                      <button
                        type="button"
                        onClick={() => setCurrentView('editor')}
                        style={{ color: 'var(--bc-accent-text)' }}
                        className="hover:underline font-medium"
                      >
                        abrir el editor vacío
                      </button>
                      <span>.</span>
                    </div>
                  )}
                </section>

                {/* Quick Templates Section on Home */}
                <section className="space-y-3.5 pt-1">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <LayoutGrid
                        className="w-4.5 h-4.5"
                        style={{ color: 'var(--bc-accent-text)' }}
                      />
                      <h2 className="font-display text-[17px] font-bold tracking-tight">
                        Plantillas destacadas y formatos rápidos
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('templates')}
                      style={{ color: 'var(--bc-accent-text)' }}
                      className="flex items-center gap-1.5 text-[12.5px] font-semibold hover:brightness-110 transition-all"
                    >
                      <span>Ver centro de plantillas</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {VIRAL_TEMPLATE_CATALOG.slice(0, 3).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplateWizardTemplateId(tpl.id)}
                        className="group bc-family-card hover:border-[var(--bc-accent-border)] p-4 text-left flex items-center gap-4 transition-all"
                      >
                        <div
                          style={{
                            borderRadius: 'var(--bc-radius-btn)',
                            background:
                              tpl.previewStyle.bgKind === 'linear'
                                ? `linear-gradient(135deg, ${tpl.previewStyle.primaryColor}, ${tpl.previewStyle.secondaryColor})`
                                : tpl.previewStyle.primaryColor,
                            color: tpl.previewStyle.textColor,
                          }}
                          className="w-14 h-14 shrink-0 border border-white/10 flex flex-col items-center justify-center shadow-inner group-hover:scale-105 transition-transform"
                        >
                          <span className="text-[12px] font-bold tracking-tight">{tpl.aspectRatio}</span>
                          <span className="text-[9.5px] opacity-85">{tpl.recommendedDurationSec}s</span>
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-[13.5px] font-semibold truncate">{tpl.name}</h3>
                          <p className="text-[11.5px] leading-snug line-clamp-2 text-[var(--bc-text-muted)]">
                            {tpl.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    {PROJECT_TEMPLATES.slice(0, 3).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => startFromTemplate(tpl)}
                        className="group bc-family-card hover:border-[var(--bc-accent-border)] p-3 text-left flex items-center gap-3 transition-all"
                      >
                        <div
                          style={{ borderRadius: 'var(--bc-radius-btn)' }}
                          className={`w-10 h-10 shrink-0 bg-gradient-to-br ${tpl.gradient} border border-white/10 flex flex-col items-center justify-center text-white`}
                        >
                          <span className="text-[10.5px] font-bold">{tpl.aspectLabel}</span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[12.5px] font-semibold truncate">{tpl.name}</h3>
                          <p className="text-[10.5px] text-[var(--bc-text-muted)] truncate">
                            {tpl.resolution.width}×{tpl.resolution.height} · {tpl.frameRate.label}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* ALL PROJECTS VIEW */}
            {section === 'projects' && (
              <section className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--bc-border)]">
                  <div>
                    <h1 className="font-display text-[28px] font-bold tracking-tight">Proyectos</h1>
                    <p className="text-[13.5px] mt-1 text-[var(--bc-text-secondary)]">
                      Gestiona, busca y abre tus proyectos locales guardados en formato .bcut.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewProjectModalOpen(true)}
                      className="h-9 px-4 bc-family-accent-button text-[12.5px] font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Nuevo proyecto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void importProjectToLibrary()}
                      style={{ borderRadius: 'var(--bc-radius-btn)' }}
                      className="h-9 px-3.5 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] hover:bg-[var(--bc-bg-hover)] text-[12.5px] font-medium flex items-center gap-1.5 shadow-[var(--bc-inner-highlight)]"
                    >
                      <FolderInput className="w-4 h-4" />
                      <span>Importar .bcut</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-[var(--bc-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Buscar por nombre, ruta o resolución…"
                      style={{ borderRadius: 'var(--bc-radius-btn)' }}
                      className="w-full h-9 pl-9 pr-3 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-input)] text-[13px] text-[var(--bc-text-primary)] placeholder:text-[var(--bc-text-muted)] focus:outline-none focus:border-[var(--bc-accent)]"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px]">
                    {([
                      ['recent', 'Recientes'],
                      ['name', 'Nombre'],
                      ['duration', 'Duración'],
                    ] as const).map(([key, lbl]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSortBy(key)}
                        style={
                          sortBy === key
                            ? {
                                background: 'var(--bc-accent-fill)',
                                color: 'var(--bc-accent-contrast)',
                                borderRadius: 'var(--bc-radius-btn)',
                              }
                            : { borderRadius: 'var(--bc-radius-btn)' }
                        }
                        className={`h-8 px-3 font-medium transition-colors border ${
                          sortBy === key
                            ? 'border-white/15'
                            : 'border-[var(--bc-border)] bg-[var(--bc-bg-panel)]/70 text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredProjects.length === 0 ? (
                  <div
                    style={{ borderRadius: 'var(--bc-radius-card)' }}
                    className="border border-dashed border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)]/70 py-16 px-6 text-center space-y-3"
                  >
                    <Film className="w-9 h-9 mx-auto text-[var(--bc-text-muted)]" />
                    <p className="text-[14px] font-medium">
                      {savedProjects.length === 0
                        ? 'Todavía no has guardado proyectos.'
                        : `Ningún proyecto coincide con «${query}».`}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredProjects.map((proj, idx) => (
                      <article
                        key={proj.id}
                        onClick={() => void openSavedProject(proj)}
                        className="group cursor-pointer bc-family-card hover:border-[var(--bc-accent-border)] overflow-hidden flex flex-col transition-all"
                      >
                        <div className="aspect-video w-full overflow-hidden bg-[var(--bc-bg-stage)] border-b border-[var(--bc-border-subtle)]">
                          {proj.thumbnailDataUrl ? (
                            <img src={proj.thumbnailDataUrl} alt={proj.name} className="w-full h-full object-cover" />
                          ) : (
                            <div
                              className={`w-full h-full bg-gradient-to-br ${FALLBACK_CARD_GRADIENTS[idx % FALLBACK_CARD_GRADIENTS.length]} flex flex-col items-center justify-center text-white/85`}
                            >
                              <Film className="w-7 h-7 opacity-80 mb-1" />
                              <span className="text-[11px] font-mono-tabular">
                                {proj.resolutionLabel} · {proj.aspectRatio}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-4 flex-1 flex flex-col gap-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[14.5px] font-semibold truncate">{proj.name}</h3>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete(proj);
                              }}
                              aria-label={`Eliminar ${proj.name}`}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-[var(--bc-text-muted)] hover:text-red-400 hover:bg-red-500/15"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="text-[11.5px] tabular-nums text-[var(--bc-text-secondary)]">
                            {proj.resolutionLabel} · {proj.frameRateLabel} · {proj.clipCount} clip
                            {proj.clipCount === 1 ? '' : 's'}
                          </div>
                          <div className="mt-auto pt-2 border-t border-[var(--bc-border-subtle)] flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
                            <span className="flex items-center gap-1 truncate">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{formatRelativeSpanishDate(proj.updatedAt)}</span>
                            </span>
                            <span className="font-mono-tabular">{formatShortDuration(proj.durationTicks)}</span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TEMPLATES VIEW */}
            {section === 'templates' && (
              <section className="space-y-6">
                <TemplatesCenter />
              </section>
            )}

            {/* CREATOR STORE — DIRECT INSTALL ADDONS */}
            {section === 'store' && (
              <section className="space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--bc-border)]">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h1 className="font-display text-[28px] font-bold tracking-tight">
                        Tienda de Creadores
                      </h1>
                      <span
                        style={{
                          backgroundColor: 'var(--bc-accent-soft)',
                          borderColor: 'var(--bc-accent-border)',
                          color: 'var(--bc-accent-text)',
                        }}
                        className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tabular-nums"
                      >
                        {ASSET_PACKS.length} complementos · {BUILT_IN_ASSETS.length} recursos ·{' '}
                        {installedAssetPacks.length} instalados
                      </span>
                    </div>
                    <p className="text-[13.5px] text-[var(--bc-text-secondary)] max-w-2xl">
                      Complementos gratuitos de instalación directa. Cada paquete añade gráficos, marcos, HUD y fondos vectoriales directamente a la Biblioteca del editor.
                    </p>
                  </div>

                  {uninstalledPackIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => uninstalledPackIds.forEach((id) => installAssetPack(id))}
                      className="h-9 px-4 bc-family-accent-button text-[12.5px] font-semibold flex items-center gap-2 shrink-0 self-start lg:self-auto"
                    >
                      <Download className="w-4 h-4" />
                      <span>Instalar todos ({uninstalledPackIds.length})</span>
                    </button>
                  )}
                </div>

                {/* Search & Category Filter Toolbar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-[var(--bc-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={storeQuery}
                      onChange={(e) => setStoreQuery(e.target.value)}
                      placeholder="Buscar complementos, marcos, títulos…"
                      style={{ borderRadius: 'var(--bc-radius-btn)' }}
                      className="w-full h-9 pl-9 pr-3 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-input)] text-[13px] text-[var(--bc-text-primary)] placeholder:text-[var(--bc-text-muted)] focus:outline-none focus:border-[var(--bc-accent)]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {STORE_CATEGORIES.map((cat) => {
                      const active = storeCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setStoreCategory(cat.id)}
                          style={
                            active
                              ? {
                                  background: 'var(--bc-accent-fill)',
                                  color: 'var(--bc-accent-contrast)',
                                  borderRadius: 'var(--bc-radius-btn)',
                                }
                              : { borderRadius: 'var(--bc-radius-btn)' }
                          }
                          className={`h-8 px-3 border text-[12px] font-medium transition-all ${
                            active
                              ? 'border-white/15'
                              : 'border-[var(--bc-border)] bg-[var(--bc-bg-panel)]/80 text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] hover:text-[var(--bc-text-primary)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setStoreOnlyInstalled((v) => !v)}
                      style={
                        storeOnlyInstalled
                          ? {
                              borderColor: 'rgba(16, 185, 129, 0.55)',
                              backgroundColor: 'rgba(16, 185, 129, 0.14)',
                              color: isDark ? '#6EE7B7' : '#047857',
                              borderRadius: 'var(--bc-radius-btn)',
                            }
                          : { borderRadius: 'var(--bc-radius-btn)' }
                      }
                      className={`h-8 px-3 border text-[12px] font-medium flex items-center gap-1.5 transition-all ${
                        storeOnlyInstalled
                          ? ''
                          : 'border-[var(--bc-border)] bg-[var(--bc-bg-panel)]/80 text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Solo instalados</span>
                    </button>
                  </div>
                </div>

                {filteredStorePacks.length === 0 ? (
                  <div
                    style={{ borderRadius: 'var(--bc-radius-card)' }}
                    className="border border-dashed border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)]/70 py-14 px-6 text-center space-y-3"
                  >
                    <ShoppingBag className="w-8 h-8 mx-auto text-[var(--bc-text-muted)]" />
                    <p className="text-[14px] font-medium">
                      No encontramos complementos que coincidan con los filtros actuales.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStoreQuery('');
                        setStoreCategory('all');
                        setStoreOnlyInstalled(false);
                      }}
                      style={{
                        borderColor: 'var(--bc-accent-border)',
                        color: 'var(--bc-accent-text)',
                        borderRadius: 'var(--bc-radius-btn)',
                      }}
                      className="h-8 px-3.5 border text-[12px] font-semibold hover:bg-[var(--bc-accent-soft)] transition-colors"
                    >
                      Limpiar filtros
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredStorePacks.map((pack) => {
                      const installed = installedAssetPacks.includes(pack.id);
                      const previewAssets = BUILT_IN_ASSETS.filter((a) => a.packId === pack.id).slice(0, 4);

                      return (
                        <article
                          key={pack.id}
                          className="bc-family-card hover:border-[var(--bc-accent-border)] p-5 flex flex-col gap-4 transition-all"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                style={{
                                  backgroundColor: pack.previewColor,
                                  borderRadius: 'var(--bc-radius-btn)',
                                }}
                                className="w-10 h-10 flex items-center justify-center text-white font-bold shrink-0 shadow-sm border border-white/15 tabular-nums"
                              >
                                {pack.itemCount}
                              </span>
                              <div className="min-w-0">
                                <h3 className="text-[15px] font-semibold truncate">{pack.name}</h3>
                                <p className="text-[11.5px] text-[var(--bc-text-muted)]">
                                  {CATEGORY_LABELS[pack.category]} · {pack.itemCount} SVG · Gratis · v{pack.version}
                                </p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-[10px] font-semibold text-[var(--bc-text-secondary)] shrink-0">
                              Directo
                            </span>
                          </div>

                          <p className="text-[12.5px] leading-relaxed text-[var(--bc-text-secondary)]">
                            {pack.description}
                          </p>

                          <div className="grid grid-cols-4 gap-2">
                            {previewAssets.map((asset) => (
                              <div
                                key={asset.id}
                                title={asset.name}
                                style={{ borderRadius: 'calc(var(--bc-radius-btn) - 2px)' }}
                                className="h-14 bg-[var(--bc-bg-stage)] border border-[var(--bc-border)] p-1.5 flex items-center justify-center overflow-hidden"
                              >
                                <img
                                  src={svgToDataUrl(asset.svgMarkup)}
                                  alt={asset.name}
                                  className="max-w-full max-h-full object-contain"
                                />
                              </div>
                            ))}
                          </div>

                          <div className="mt-auto flex items-center gap-2 pt-1">
                            {installed ? (
                              <>
                                <span
                                  style={{ borderRadius: 'var(--bc-radius-btn)' }}
                                  className={`flex-1 h-9 border text-[12.5px] font-semibold flex items-center justify-center gap-1.5 ${
                                    isDark
                                      ? 'bg-emerald-500/14 border-emerald-500/35 text-emerald-300'
                                      : 'bg-emerald-50 border-emerald-400/50 text-emerald-800'
                                  }`}
                                >
                                  <Check className="w-4 h-4" />
                                  <span>Instalado en Biblioteca</span>
                                </span>
                                {!pack.builtIn && (
                                  <button
                                    type="button"
                                    onClick={() => uninstallAssetPack(pack.id)}
                                    style={{ borderRadius: 'var(--bc-radius-btn)' }}
                                    className="h-9 px-3.5 border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] text-[12px] font-medium text-[var(--bc-text-secondary)] hover:text-red-400 hover:border-red-400/50 transition-colors"
                                  >
                                    Quitar
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => installAssetPack(pack.id)}
                                className="w-full h-9 bc-family-accent-button text-[12.5px] font-semibold flex items-center justify-center gap-2"
                              >
                                <Download className="w-4 h-4" />
                                <span>Instalar gratis</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{ borderRadius: 'var(--bc-radius-panel)' }}
            className="w-full max-w-sm border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] text-[var(--bc-text-primary)] p-5 shadow-2xl space-y-4"
          >
            <h3 className="font-display text-[16px] font-semibold">
              ¿Eliminar «{confirmDelete.name}»?
            </h3>
            <p className="text-[12.5px] leading-relaxed text-[var(--bc-text-secondary)]">
              Se eliminará del registro de proyectos recientes y guardados de BreatheCut. Tus archivos originales de vídeo, audio e imagen no se modificarán.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                style={{ borderRadius: 'var(--bc-radius-btn)' }}
                className="h-8 px-3 text-[12.5px] border border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProjectFromLibrary(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                style={{ borderRadius: 'var(--bc-radius-btn)' }}
                className="h-8 px-4 text-[12.5px] font-semibold bg-red-600 text-white hover:bg-red-700"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* About Modal */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setAboutOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ borderRadius: 'var(--bc-radius-panel)' }}
            className="w-full max-w-md border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] text-[var(--bc-text-primary)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="p-1.5 border border-white/20"
                  style={{
                    background: 'var(--bc-accent-fill)',
                    borderRadius: 'var(--bc-radius-btn)',
                  }}
                >
                  <AppLogo size={40} className="rounded-lg ring-0" />
                </div>
                <div>
                  <h3 className="font-display text-[17px] font-bold">BreatheCut</h3>
                  <p className="text-[12px] text-[var(--bc-text-muted)]">
                    Versión 2.0.5 · by layCO Software
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setAboutOpen(false)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] leading-relaxed text-[var(--bc-text-secondary)]">
              Editor de vídeo multipista diseñado bajo el principio de que la complejidad pertenece al motor, no al trabajo del usuario.
            </p>
            <div
              style={{ borderRadius: 'var(--bc-radius-btn)' }}
              className="border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] p-3 text-[12px] space-y-1.5 text-[var(--bc-text-secondary)]"
            >
              <div>Vista previa en tiempo real: Canvas2D / WebGL2</div>
              <div>Formato de proyecto: local .bcut v2</div>
              <div>Codificación final: requiere ejecutable externo de FFmpeg</div>
            </div>
          </div>
        </div>
      )}

      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
    </div>
  );
}
