import { useMemo, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  Circle,
  Clapperboard,
  Download,
  Film,
  FolderPlus,
  Hexagon,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Mic,
  Minus,
  Music,
  PenTool,
  Play,
  Plus,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Store,
  Trash2,
  Triangle,
  Type,
  UploadCloud,
  Volume2,
  Wand2,
} from 'lucide-react';
import { HelpButton } from '../components/help/InteractiveHelp';
import { formatShortDuration } from '../core/timeline/timebase';
import {
  ASSET_PACKS,
  BUILT_IN_ASSETS,
  svgToDataUrl,
  type BuiltInAssetCategory,
} from '../engines/assets/AssetCatalog';
import { BUILTIN_SFX_PACK, synthesizeSfxWavFile, type SfxKind } from '../engines/audio/SfxGenerator';
import {
  getAllTransitionPresets,
  type TransitionPresetItem,
} from '../engines/effects/EffectPresets';
import {
  EFFECT_CATEGORIES,
  EFFECTS_CATALOG,
  type EffectCategoryId,
} from '../engines/effects/EffectsEngine';
import { MOTION_GRAPHICS_CATALOG } from '../engines/templates/MotionGraphicsCatalog';
import { useEditorStore, type LeftPanelTab } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { MediaReference, MediaType } from '../types/media';
import type { ChartKind, MotionPresetId, ShapeKind } from '../types/timeline';

const NAV_TABS: ReadonlyArray<{ id: LeftPanelTab; label: string; icon: typeof Film }> = [
  { id: 'media', label: 'Recursos', icon: Film },
  { id: 'library', label: 'Biblioteca', icon: Sparkles },
  { id: 'charts', label: 'Gráficas', icon: BarChart3 },
  { id: 'effects', label: 'Efectos', icon: SlidersHorizontal },
  { id: 'transitions', label: 'Transic.', icon: Layers },
  { id: 'animations', label: 'Animac.', icon: Wand2 },
  { id: 'text', label: 'Texto', icon: Type },
  { id: 'shapes', label: 'Formas', icon: Shapes },
  { id: 'store', label: 'Tienda', icon: Store },
];

const CHART_TEMPLATES: ReadonlyArray<{ kind: ChartKind; label: string; desc: string }> = [
  { kind: 'bar', label: 'Barras', desc: 'Comparar categorías con crecimiento animado' },
  { kind: 'line', label: 'Línea', desc: 'Evolución continua en el tiempo' },
  { kind: 'area', label: 'Área', desc: 'Tendencia con relleno degradado suave' },
  { kind: 'pie', label: 'Pastel', desc: 'Porcentajes en sectores circulares' },
  { kind: 'donut', label: 'Dona', desc: 'Distribución moderna con centro libre' },
  { kind: 'progress-bar', label: 'Barra de progreso', desc: 'Avance horizontal de una meta' },
  { kind: 'progress-ring', label: 'Anillo de progreso', desc: 'Porcentaje circular animado' },
  { kind: 'gauge', label: 'Medidor (Gauge)', desc: 'Indicador tipo velocímetro' },
  { kind: 'counter', label: 'Contador numérico', desc: 'Número que sube desde 0 al valor final' },
  { kind: 'comparison', label: 'Comparativa', desc: 'Dos series lado a lado por categoría' },
];

const MOTION_CARDS: ReadonlyArray<{
  id: MotionPresetId;
  label: string;
  slot: 'in' | 'out' | 'loop';
  desc: string;
}> = [
  { id: 'fade', label: 'Fundido', slot: 'in', desc: 'Aparece suavemente' },
  { id: 'zoom-in', label: 'Zoom In', slot: 'in', desc: 'Se acerca al entrar' },
  { id: 'zoom-out', label: 'Zoom Out', slot: 'in', desc: 'Se encuadra desde lejos' },
  { id: 'slide', label: 'Deslizar', slot: 'in', desc: 'Entra desde un lateral' },
  { id: 'scale-in', label: 'Escala suave', slot: 'in', desc: 'Crece desde pequeño' },
  { id: 'bounce', label: 'Rebote', slot: 'in', desc: 'Impacto con rebote' },
  { id: 'elastic', label: 'Elástico', slot: 'in', desc: 'Entrada con muelle' },
  { id: 'pop', label: 'Pop', slot: 'in', desc: 'Salto rápido llamativo' },
  { id: 'blur-reveal', label: 'Desenfoque', slot: 'in', desc: 'Se enfoca al aparecer' },
  { id: 'pulse', label: 'Pulso', slot: 'loop', desc: 'Late suavemente' },
  { id: 'float', label: 'Flotar', slot: 'loop', desc: 'Sube y baja despacio' },
  { id: 'swing', label: 'Balanceo', slot: 'loop', desc: 'Oscila como péndulo' },
  { id: 'shake', label: 'Vibración', slot: 'loop', desc: 'Sacudida sutil' },
  { id: 'orbit', label: 'Órbita', slot: 'loop', desc: 'Recorrido circular suave' },
];

const SHAPE_CARDS: ReadonlyArray<{ kind: ShapeKind; label: string; icon: typeof Square }> = [
  { kind: 'rectangle', label: 'Rectángulo', icon: Square },
  { kind: 'rounded-rect', label: 'Tarjeta', icon: Square },
  { kind: 'ellipse', label: 'Círculo / Elipse', icon: Circle },
  { kind: 'triangle', label: 'Triángulo', icon: Triangle },
  { kind: 'polygon', label: 'Polígono', icon: Hexagon },
  { kind: 'star', label: 'Estrella', icon: Star },
  { kind: 'arrow', label: 'Flecha', icon: ArrowRight },
  { kind: 'line', label: 'Línea', icon: Minus },
  { kind: 'custom-path', label: 'Trazo libre', icon: PenTool },
];

function MediaTypeIcon({ type }: { type: MediaType }) {
  if (type === 'audio') return <Music className="w-4 h-4 text-[#10B981]" />;
  if (type === 'image') return <ImageIcon className="w-4 h-4 text-sky-400" />;
  return <Film className="w-4 h-4 text-[#3B82F6]" />;
}

export function LeftPanel() {
  const activeTab = useEditorStore((s) => s.activeLeftTab);
  const setActiveTab = useEditorStore((s) => s.setActiveLeftTab);
  const project = useEditorStore((s) => s.project);
  const media = project.media;
  const assetFolders = project.assetFolders ?? [];
  const installedAssetPacks = useEditorStore((s) => s.installedAssetPacks);
  const selection = useEditorStore((s) => s.selection);

  const setSelection = useEditorStore((s) => s.setSelection);
  const importMediaFromDialog = useEditorStore((s) => s.importMediaFromDialog);
  const importMediaFromFiles = useEditorStore((s) => s.importMediaFromFiles);
  const addMediaToTimeline = useEditorStore((s) => s.addMediaToTimeline);
  const addTextLayer = useEditorStore((s) => s.addTextLayer);
  const addShapeLayer = useEditorStore((s) => s.addShapeLayer);
  const addChartLayer = useEditorStore((s) => s.addChartLayer);
  const addBackgroundLayer = useEditorStore((s) => s.addBackgroundLayer);
  const addVisualizerLayer = useEditorStore((s) => s.addVisualizerLayer);
  const addAdjustmentLayer = useEditorStore((s) => s.addAdjustmentLayer);
  const addParticleLayer = useEditorStore((s) => s.addParticleLayer);
  const addCameraLayer = useEditorStore((s) => s.addCameraLayer);
  const addMotionGraphicPrefab = useEditorStore((s) => s.addMotionGraphicPrefab);
  const setTtsModalOpen = useEditorStore((s) => s.setTtsModalOpen);
  const setSeparatorModalOpen = useEditorStore((s) => s.setSeparatorModalOpen);
  const setCreditsModalClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const setEndSequenceModalClipId = useEditorStore((s) => s.setEndSequenceModalClipId);
  const setSequencerModalOpen = useEditorStore((s) => s.setSequencerModalOpen);
  const applyMotionPresetToClip = useEditorStore((s) => s.applyMotionPresetToClip);
  const createAssetFolder = useEditorStore((s) => s.createAssetFolder);
  const moveMediaToFolder = useEditorStore((s) => s.moveMediaToFolder);
  const installAssetPack = useEditorStore((s) => s.installAssetPack);
  const uninstallAssetPack = useEditorStore((s) => s.uninstallAssetPack);
  const importBuiltInAsset = useEditorStore((s) => s.importBuiltInAsset);
  const relinkMedia = useEditorStore((s) => s.relinkMedia);
  const removeMediaReference = useEditorStore((s) => s.removeMediaReference);
  const applyEffectToClip = useEditorStore((s) => s.applyEffectToClip);
  const applyTransitionToClip = useEditorStore((s) => s.applyTransitionToClip);
  const updateTransitionConfig = useEditorStore((s) => s.updateTransitionConfig);
  const notify = useEditorStore((s) => s.notify);
  const showThumbs = usePreferencesStore((s) => s.preferences.showThumbnailsInLibrary);
  const editorPanelSize = usePreferencesStore((s) => s.preferences.editorPanelSize);
  const panelWidthClass =
    editorPanelSize === 'compact'
      ? 'w-[280px]'
      : editorPanelSize === 'wide'
        ? 'w-[356px]'
        : 'w-[314px]';

  const [filterType, setFilterType] = useState<'all' | MediaType>('all');
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'duration'>('recent');
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryCat, setLibraryCat] = useState<'all' | BuiltInAssetCategory | 'motion' | 'sfx'>('all');
  const [effectCategory, setEffectCategory] = useState<EffectCategoryId | 'all'>('all');
  const [effectQuery, setEffectQuery] = useState('');
  const [transitionPlacement, setTransitionPlacement] = useState<'in' | 'out'>('in');
  const [transitionQuery, setTransitionQuery] = useState('');
  const [transitionSubcategory, setTransitionSubcategory] = useState<string>('all');
  const [motionSlotFilter, setMotionSlotFilter] = useState<'in' | 'out' | 'loop'>('in');
  const [isDragOver, setIsDragOver] = useState(false);

  const selectedClipId =
    selection.kind === 'clip' || selection.kind === 'effect' ? selection.clipId : null;

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = media.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (activeFolderId !== 'all') {
        if (activeFolderId === 'root' && item.folderId) return false;
        if (activeFolderId !== 'root' && item.folderId !== activeFolderId) return false;
      }
      if (q && !item.displayName.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.displayName.localeCompare(b.displayName));
    }
    if (sortBy === 'duration') {
      return [...list].sort((a, b) => (b.durationTicks ?? 0) - (a.durationTicks ?? 0));
    }
    return list;
  }, [media, filterType, activeFolderId, searchQuery, sortBy]);

  const filteredLibraryAssets = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return BUILT_IN_ASSETS.filter((asset) => {
      if (!installedAssetPacks.includes(asset.packId)) return false;
      if (libraryCat !== 'all' && asset.category !== libraryCat) return false;
      if (q && !asset.name.toLowerCase().includes(q) && !asset.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [installedAssetPacks, libraryCat, libraryQuery]);

  const filteredEffects = useMemo(() => {
    const q = effectQuery.trim().toLowerCase();
    return EFFECTS_CATALOG.filter((item) => {
      if (item.kind !== 'effect') return false;
      if (effectCategory !== 'all' && item.category !== effectCategory) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [effectCategory, effectQuery]);

  const transitions = useMemo(
    () => EFFECTS_CATALOG.filter((item) => item.kind === 'transition'),
    []
  );

  const transitionSubcategories = useMemo(() => {
    const set = new Set<string>();
    for (const tr of transitions) {
      if (tr.subcategory) set.add(tr.subcategory);
    }
    return Array.from(set);
  }, [transitions]);

  const filteredTransitions = useMemo(() => {
    const q = transitionQuery.trim().toLowerCase();
    return transitions.filter((tr) => {
      if (transitionSubcategory !== 'all' && tr.subcategory !== transitionSubcategory) return false;
      if (q && !tr.name.toLowerCase().includes(q) && !tr.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [transitions, transitionQuery, transitionSubcategory]);

  const transitionPresets = useMemo(
    () => getAllTransitionPresets(),
    [activeTab]
  );

  const applyTransitionPreset = (preset: TransitionPresetItem) => {
    if (!selectedClipId) return;
    applyTransitionToClip(selectedClipId, preset.transitionId, transitionPlacement, preset.durationSec);
    const tl = useEditorStore.getState().getActiveTimeline();
    const clip = tl.items.find((i) => i.id === selectedClipId);
    const tr = clip?.transitions.find((t) => t.placement === transitionPlacement && t.transitionId === preset.transitionId);
    if (tr) {
      updateTransitionConfig(selectedClipId, tr.id, {
        curve: preset.curve,
        direction: preset.direction,
        intensity: preset.intensity,
        speed: preset.speed,
        scale: preset.scale,
        rotationDeg: preset.rotationDeg,
        blurPx: preset.blurPx,
        distortion: preset.distortion,
        color: preset.color,
        elementCount: preset.elementCount,
      });
    }
    notify('info', 'Preset aplicado', `"${preset.name}" aplicado en ${transitionPlacement === 'in' ? 'entrada' : 'salida'}.`);
  };

  const handleAuditionSfx = (kind: SfxKind) => {
    const { previewUrl } = synthesizeSfxWavFile(kind);
    const audio = new Audio(previewUrl);
    audio.onended = () => URL.revokeObjectURL(previewUrl);
    void audio.play().catch(() => {});
  };

  const handleImportSfx = async (kind: SfxKind) => {
    const { file, previewUrl } = synthesizeSfxWavFile(kind);
    URL.revokeObjectURL(previewUrl);
    await importMediaFromFiles([file]);
    notify('info', 'SFX añadido', 'El sonido WAV se importó a tu carpeta de Recursos.');
  };

  const visibleMotionCards = useMemo(
    () =>
      MOTION_CARDS.filter((c) => (motionSlotFilter === 'loop' ? c.slot === 'loop' : c.slot !== 'loop')),
    [motionSlotFilter]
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
    <aside className={`${panelWidthClass} shrink-0 flex bg-[var(--bc-bg-panel)] border-r border-[var(--bc-border)] min-h-0 transition-[width] duration-150`}>
      {/* Scrollable compact navigation rail */}
      <nav
        aria-label="Herramientas"
        className="w-[68px] shrink-0 flex flex-col items-center gap-1 py-2 px-1 bg-[var(--bc-bg-rail)] border-r border-[var(--bc-border)] overflow-y-auto shadow-[inset_-1px_0_0_rgba(255,255,255,0.02)]"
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
              className="bc-family-rail-button w-[56px] min-h-[48px] shrink-0 py-1.5 flex flex-col items-center justify-center gap-1 text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-elevated)]"
            >
              <Icon className="w-[16px] h-[16px]" strokeWidth={1.8} />
              <span className="text-[9px] font-semibold leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active drawer */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {/* MEDIA / RECURSOS */}
        {activeTab === 'media' && (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0">
              <h2 className="font-display text-[13px] font-semibold">Recursos</h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowFolderInput((v) => !v)}
                  title="Crear carpeta"
                  className="h-7 w-7 flex items-center justify-center rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)]"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void importMediaFromDialog()}
                  className="flex items-center gap-1 h-7 px-2 rounded text-[11.5px] font-semibold whitespace-nowrap shrink-0"
                  style={{
                    background: 'var(--bc-button-fill)',
                    color: 'var(--bc-button-contrast)',
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Importar</span>
                </button>
              </div>
            </div>

            {showFolderInput && (
              <div className="px-3 py-2 border-b border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] flex items-center gap-1.5">
                <input
                  autoFocus
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newFolderName.trim()) {
                      createAssetFolder(newFolderName);
                      setNewFolderName('');
                      setShowFolderInput(false);
                    }
                  }}
                  placeholder="Nombre de carpeta…"
                  className="flex-1 min-w-0 h-6 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newFolderName.trim()) {
                      createAssetFolder(newFolderName);
                      setNewFolderName('');
                      setShowFolderInput(false);
                    }
                  }}
                  className="h-6 px-2 rounded text-[10.5px] font-semibold"
                  style={{
                    background: 'var(--bc-button-fill)',
                    color: 'var(--bc-button-contrast)',
                  }}
                >
                  Crear
                </button>
              </div>
            )}

            {media.length > 0 && (
              <div className="px-3 pt-2 pb-2 space-y-1.5 border-b border-[var(--bc-border-subtle)] shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--bc-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar recurso…"
                    className="w-full h-7 pl-8 pr-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px] focus:border-[var(--bc-accent)] focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    {([
                      ['all', 'Todo'],
                      ['video', 'Vídeo'],
                      ['audio', 'Audio'],
                      ['image', 'Img'],
                    ] as const).map(([kind, label]) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setFilterType(kind)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                          filterType === kind
                            ? 'bg-[var(--bc-bg-hover)] text-[var(--bc-text-primary)]'
                            : 'text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <select
                    aria-label="Ordenar recursos"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'recent' | 'name' | 'duration')}
                    className="h-5 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[9.5px]"
                  >
                    <option value="recent">Recientes</option>
                    <option value="name">Nombre</option>
                    <option value="duration">Duración</option>
                  </select>
                </div>

                {assetFolders.length > 0 && (
                  <select
                    aria-label="Filtrar por carpeta"
                    value={activeFolderId}
                    onChange={(e) => setActiveFolderId(e.target.value)}
                    className="w-full h-6 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[10.5px]"
                  >
                    <option value="all">Todas las carpetas ({media.length})</option>
                    <option value="root">Sin carpeta</option>
                    {assetFolders.map((f) => (
                      <option key={f.id} value={f.id}>
                        📁 {f.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div
              className={`flex-1 min-h-0 overflow-y-auto p-2.5 transition-colors ${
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
                  <p className="text-[12.5px] font-medium">Sin recursos importados</p>
                  <p className="text-[11px] text-[var(--bc-text-muted)] mt-1 leading-relaxed">
                    Importa vídeos, imágenes o audio, o visita la Biblioteca para añadir stickers y fondos gratis.
                  </p>
                  <button
                    type="button"
                    onClick={() => void importMediaFromDialog()}
                    className="mt-3 h-7 px-3 rounded text-[11.5px] font-medium bg-[var(--bc-bg-elevated)] border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)]"
                  >
                    Explorar archivos
                  </button>
                </div>
              ) : filteredMedia.length === 0 ? (
                <p className="text-[11.5px] text-[var(--bc-text-muted)] text-center py-8">
                  Ningún recurso coincide con el filtro.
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
                        <div className="flex items-start gap-2">
                          <div className="w-11 h-8 shrink-0 rounded overflow-hidden bg-[var(--bc-bg-stage)] border border-[var(--bc-border)] flex items-center justify-center">
                            {showThumbs && item.thumbnailDataUrl ? (
                              <img src={item.thumbnailDataUrl} alt={item.displayName} className="w-full h-full object-cover" />
                            ) : isAnalyzing ? (
                              <Loader2 className="w-3.5 h-3.5 text-[var(--bc-text-muted)] animate-spin" />
                            ) : (
                              <MediaTypeIcon type={item.type} />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11.5px] font-medium truncate" title={item.displayName}>
                              {item.displayName}
                            </p>
                            <div className="flex items-center flex-wrap gap-x-1.5 text-[10px] text-[var(--bc-text-muted)] tabular-nums mt-0.5">
                              {isAnalyzing && <span>Analizando…</span>}
                              {isMissing && (
                                <span className="inline-flex items-center gap-1" style={{ color: 'var(--bc-danger-text)' }}>
                                  <AlertTriangle className="w-3 h-3" />
                                  Sin conexión
                                </span>
                              )}
                              {isUnsupported && (
                                <span className="inline-flex items-center gap-1" style={{ color: 'var(--bc-warn-text)' }}>
                                  <AlertTriangle className="w-3 h-3" />
                                  No compatible
                                </span>
                              )}
                              {!isAnalyzing && metaParts.length > 0 && <span>{metaParts.join(' · ')}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 mt-1.5 pt-1.5 border-t border-[var(--bc-border-subtle)]">
                          {isMissing ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void relinkMedia(item.id);
                              }}
                              className="flex items-center gap-1 text-[10.5px] font-medium"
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
                              className="flex items-center gap-1 text-[10.5px] font-medium text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)]"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Añadir</span>
                            </button>
                          )}

                          <div className="flex items-center gap-1">
                            {assetFolders.length > 0 && (
                              <select
                                aria-label="Mover a carpeta"
                                value={item.folderId ?? ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => moveMediaToFolder(item.id, e.target.value || null)}
                                className="h-5 max-w-[74px] px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[9.5px]"
                              >
                                <option value="">Raíz</option>
                                {assetFolders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeMediaReference(item.id);
                              }}
                              title="Quitar del proyecto"
                              className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* INTEGRATED LIBRARY (Motion Graphics, Composition Layers, SFX, SVG Assets & Studio Launchers) */}
        {activeTab === 'library' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[13px] font-semibold">Biblioteca y estudio</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('store')}
                  className="text-[10.5px] font-medium text-[var(--bc-accent)] hover:underline"
                >
                  + Paquetes gratis
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--bc-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder="Buscar gráfico, sticker o SFX…"
                  className="w-full h-7 pl-8 pr-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px]"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {([
                  ['all', 'Todo'],
                  ['motion', 'Motion GFX'],
                  ['sfx', 'SFX Audio'],
                  ['stickers', 'Stickers'],
                  ['icons', 'Iconos'],
                  ['backgrounds', 'Fondos'],
                  ['templates', 'Tarjetas'],
                  ['overlays', 'Marcos'],
                ] as const).map(([cat, lbl]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLibraryCat(cat)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      libraryCat === cat
                        ? 'bg-[var(--bc-bg-hover)] text-[var(--bc-text-primary)]'
                        : 'text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
              {/* Studio & Motion Quick Launchers */}
              {(libraryCat === 'all' || libraryCat === 'motion') && (
                <div className="space-y-2">
                  <div className="text-[10.5px] font-semibold text-[var(--bc-text-muted)] uppercase tracking-wider">
                    Capas y diseñadores
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    <button
                      type="button"
                      onClick={() => addBackgroundLayer()}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0 text-[#8B5CF6]" />
                      <span className="truncate">+ Fondo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addVisualizerLayer('bars')}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Music className="w-3.5 h-3.5 shrink-0 text-[#10B981]" />
                      <span className="truncate">+ Visualizador</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addAdjustmentLayer()}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[#EC4899]" />
                      <span className="truncate">+ Ajuste</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addParticleLayer('sparkles')}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" />
                      <span className="truncate">+ Partículas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addCameraLayer()}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Camera className="w-3.5 h-3.5 shrink-0 text-[#22D3EE]" />
                      <span className="truncate">+ Cámara 2D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreditsModalClipId('__new__')}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Clapperboard className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />
                      <span className="truncate">Créditos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEndSequenceModalClipId('__new__')}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Film className="w-3.5 h-3.5 shrink-0 text-[#A855F7]" />
                      <span className="truncate">Cierre / End</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSequencerModalOpen(true)}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Wand2 className="w-3.5 h-3.5 shrink-0 text-[#F97316]" />
                      <span className="truncate">Secuenciador</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTtsModalOpen(true)}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Mic className="w-3.5 h-3.5 shrink-0 text-[#34D399]" />
                      <span className="truncate">Voz TTS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeparatorModalOpen(true)}
                      className="h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex items-center gap-1.5 truncate"
                    >
                      <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />
                      <span className="truncate">Separar Audio</span>
                    </button>
                  </div>

                  {/* Motion Graphics Prefabs */}
                  <div className="pt-1 space-y-1.5">
                    <div className="text-[10.5px] font-semibold text-[var(--bc-text-muted)] uppercase tracking-wider">
                      Motion Graphics ({MOTION_GRAPHICS_CATALOG.length})
                    </div>
                    <div className="space-y-1.5">
                      {MOTION_GRAPHICS_CATALOG.filter((mg) => {
                        const q = libraryQuery.trim().toLowerCase();
                        return !q || mg.name.toLowerCase().includes(q) || mg.category.toLowerCase().includes(q);
                      }).map((mg) => (
                        <button
                          key={mg.id}
                          type="button"
                          onClick={() => addMotionGraphicPrefab(mg)}
                          className="w-full p-2 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left flex items-start gap-2 transition-colors"
                        >
                          <span
                            className="w-2.5 h-7 rounded-sm shrink-0 mt-0.5"
                            style={{ backgroundColor: mg.accentColor }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-semibold truncate">{mg.name}</span>
                              <span className="text-[9.5px] text-[var(--bc-text-muted)] shrink-0">
                                {mg.durationSec}s
                              </span>
                            </div>
                            <p className="text-[10px] text-[var(--bc-text-muted)] leading-snug line-clamp-1">
                              {mg.description}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Procedural SFX Generator Pack */}
              {(libraryCat === 'all' || libraryCat === 'sfx') && (
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-semibold text-[var(--bc-text-muted)] uppercase tracking-wider">
                    Paquete SFX procedurales ({BUILTIN_SFX_PACK.length})
                  </div>
                  <div className="space-y-1.5">
                    {BUILTIN_SFX_PACK.filter((sfx) => {
                      const q = libraryQuery.trim().toLowerCase();
                      return !q || sfx.name.toLowerCase().includes(q) || sfx.category.toLowerCase().includes(q);
                    }).map((sfx) => (
                      <div
                        key={sfx.kind}
                        className="p-2 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium truncate">{sfx.name}</div>
                          <div className="text-[9.5px] text-[var(--bc-text-muted)] truncate">
                            {sfx.category} · {sfx.durationSec}s
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAuditionSfx(sfx.kind)}
                            title="Escuchar efecto"
                            className="h-6 w-6 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)] hover:border-[var(--bc-accent)] flex items-center justify-center"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleImportSfx(sfx.kind)}
                            className="h-6 px-2 rounded border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)] text-[10px] font-medium"
                          >
                            + WAV
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SVG Built-in Assets */}
              {libraryCat !== 'motion' && libraryCat !== 'sfx' && (
                filteredLibraryAssets.length === 0 ? (
                  <div className="text-center py-4 space-y-2">
                    <p className="text-[11px] text-[var(--bc-text-muted)]">
                      No hay elementos vectoriales en esta categoría.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('store')}
                      className="h-7 px-3 rounded border border-[var(--bc-accent)] text-[var(--bc-accent)] text-[11px] font-medium"
                    >
                      Ir a la Tienda gratis
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-semibold text-[var(--bc-text-muted)] uppercase tracking-wider">
                      Gráficos SVG ({filteredLibraryAssets.length})
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {filteredLibraryAssets.map((asset) => (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => void importBuiltInAsset(asset, true)}
                          title={`${asset.description} — Clic para insertar`}
                          className="group p-2 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left flex flex-col gap-1.5 transition-colors"
                        >
                          <div className="w-full h-16 rounded bg-[#0F172A] border border-[var(--bc-border-subtle)] flex items-center justify-center overflow-hidden p-1.5">
                            <img
                              src={svgToDataUrl(asset.svgMarkup)}
                              alt={asset.name}
                              className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                            />
                          </div>
                          <span className="text-[10.5px] font-medium leading-tight truncate">{asset.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </>
        )}

        {/* 10 ANIMATED CHARTS */}
        {activeTab === 'charts' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 flex items-center justify-between gap-2">
              <h2 className="font-display text-[13px] font-semibold">Gráficas animadas</h2>
              <HelpButton topicId="charts" label="Gráficas animadas" />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
              <p className="text-[10.5px] text-[var(--bc-text-muted)] pb-1 leading-snug">
                Inserta una gráfica real editable. Modifica datos, colores y animación desde el Inspector derecho.
              </p>
              {CHART_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.kind}
                  type="button"
                  onClick={() => addChartLayer(tpl.kind)}
                  className="w-full p-2.5 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left transition-colors flex items-start gap-2.5"
                >
                  <div className="w-8 h-8 rounded bg-[var(--bc-accent-soft)] text-[var(--bc-accent)] flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium">{tpl.label}</div>
                    <div className="text-[10px] text-[var(--bc-text-muted)] leading-snug">{tpl.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* EFFECTS */}
        {activeTab === 'effects' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[13px] font-semibold">Efectos</h2>
                <HelpButton topicId="chroma-key" label="Efectos y croma" />
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--bc-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={effectQuery}
                  onChange={(e) => setEffectQuery(e.target.value)}
                  placeholder="Buscar efecto…"
                  className="w-full h-7 pl-8 pr-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px]"
                />
              </div>
              <select
                value={effectCategory}
                onChange={(e) => setEffectCategory(e.target.value as EffectCategoryId | 'all')}
                className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
              >
                <option value="all">Todas las categorías</option>
                {EFFECT_CATEGORIES.filter((c) => c.id !== 'transition').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5">
              {!selectedClipId && (
                <p className="text-[10.5px] text-[var(--bc-text-muted)] pb-1">
                  Selecciona un clip o arrastra cualquier efecto disponible sobre la línea de tiempo.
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
                  className="p-2.5 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-1.5 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11.5px] font-medium leading-tight">{fx.name}</span>
                    <span
                      className="text-[10px] shrink-0"
                      style={{ color: fx.implemented ? 'var(--bc-ok-text)' : 'var(--bc-warn-text)' }}
                    >
                      {fx.implemented ? 'Listo' : 'Pendiente'}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[var(--bc-text-muted)] leading-snug">{fx.description}</p>
                  {fx.implemented && (
                    <button
                      type="button"
                      disabled={!selectedClipId}
                      onClick={() => selectedClipId && applyEffectToClip(selectedClipId, fx.id)}
                      className="h-6 px-2 rounded text-[10.5px] font-medium border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-40"
                    >
                      Aplicar al clip
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* TRANSITIONS (12 subcategories + presets + draggable to clip edges!) */}
        {activeTab === 'transitions' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[13px] font-semibold">Transiciones</h2>
                <HelpButton topicId="transitions" label="Transiciones" />
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--bc-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={transitionQuery}
                  onChange={(e) => setTransitionQuery(e.target.value)}
                  placeholder="Buscar transición…"
                  className="w-full h-7 pl-8 pr-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px]"
                />
              </div>
              <select
                value={transitionSubcategory}
                onChange={(e) => setTransitionSubcategory(e.target.value)}
                className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px]"
              >
                <option value="all">Todas las categorías ({transitions.length})</option>
                {transitionSubcategories.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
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
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
              {/* Saved / Built-in Transition Presets */}
              {transitionSubcategory === 'all' && !transitionQuery.trim() && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--bc-text-muted)]">
                    Presets configurados
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {transitionPresets.map((pr) => (
                      <div
                        key={pr.id}
                        className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium truncate">{pr.name}</div>
                          <div className="text-[9.5px] text-[var(--bc-text-muted)] tabular-nums">
                            {pr.durationSec}s · {pr.curve}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!selectedClipId}
                          onClick={() => applyTransitionPreset(pr)}
                          className="h-6 px-2 rounded border border-[var(--bc-border-strong)] hover:border-[var(--bc-accent)] text-[10px] font-medium disabled:opacity-40 shrink-0"
                        >
                          Usar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-[10px] text-[var(--bc-text-muted)]">
                Arrastra sobre el borde izquierdo (entrada) o derecho (salida) de cualquier clip, forma o composición.
              </p>

              <div className="space-y-1.5">
                {filteredTransitions.map((tr) => (
                  <div
                    key={tr.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-breathecut-transition-id', tr.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className="group p-2.5 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] space-y-1.5 cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11.5px] font-medium block truncate">{tr.name}</span>
                        {tr.subcategory && (
                          <span className="text-[9.5px] text-[var(--bc-accent-text)]">{tr.subcategory}</span>
                        )}
                      </div>
                      <div className="w-10 h-5 rounded overflow-hidden bg-[#1E293B] relative shrink-0 border border-[var(--bc-border)]">
                        <div className="absolute inset-0 bg-[#38BDF8]/80 transition-transform duration-500 ease-out -translate-x-full group-hover:translate-x-0" />
                      </div>
                    </div>
                    <p className="text-[10px] text-[var(--bc-text-muted)] leading-snug">{tr.description}</p>
                    <button
                      type="button"
                      disabled={!selectedClipId}
                      onClick={() =>
                        selectedClipId && applyTransitionToClip(selectedClipId, tr.id, transitionPlacement)
                      }
                      className="h-6 px-2 rounded text-[10.5px] font-medium border border-[var(--bc-border-strong)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-40"
                    >
                      Aplicar en {transitionPlacement === 'in' ? 'entrada' : 'salida'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* MOTION ANIMATIONS */}
        {activeTab === 'animations' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[13px] font-semibold">Animaciones</h2>
                <HelpButton topicId="curves" label="Curvas y animaciones" />
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                {([
                  ['in', 'Entrada'],
                  ['out', 'Salida'],
                  ['loop', 'Bucle'],
                ] as const).map(([slot, lbl]) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setMotionSlotFilter(slot)}
                    className={`h-6 rounded border font-medium ${
                      motionSlotFilter === slot
                        ? 'border-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                        : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
              {!selectedClipId && (
                <p className="text-[10.5px] text-[var(--bc-text-muted)] pb-2">
                  Selecciona un clip en la línea de tiempo para aplicar una animación rápida.
                </p>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                {visibleMotionCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!selectedClipId}
                    onClick={() => selectedClipId && applyMotionPresetToClip(selectedClipId, motionSlotFilter, card.id)}
                    className="group p-2 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] disabled:opacity-45 text-left space-y-1 transition-colors"
                  >
                    <div className="h-9 rounded bg-[#0F172A] border border-[var(--bc-border-subtle)] flex items-center justify-center overflow-hidden">
                      <div
                        className={`w-6 h-4 rounded-sm bg-[var(--bc-accent)] transition-transform duration-500 ${
                          card.id === 'fade'
                            ? 'opacity-40 group-hover:opacity-100'
                            : card.id === 'zoom-in' || card.id === 'scale-in'
                              ? 'scale-50 group-hover:scale-110'
                              : card.id === 'zoom-out'
                                ? 'scale-125 group-hover:scale-75'
                                : card.id === 'slide'
                                  ? '-translate-x-4 group-hover:translate-x-0'
                                  : card.id === 'bounce' || card.id === 'elastic' || card.id === 'pop'
                                    ? 'group-hover:scale-125'
                                    : card.id === 'swing'
                                      ? 'group-hover:rotate-12'
                                      : card.id === 'pulse'
                                        ? 'group-hover:scale-110'
                                        : card.id === 'float'
                                          ? 'group-hover:-translate-y-1'
                                          : 'group-hover:translate-x-1'
                        }`}
                      />
                    </div>
                    <div className="text-[11px] font-medium truncate">{card.label}</div>
                    <div className="text-[9.5px] text-[var(--bc-text-muted)] leading-tight truncate">{card.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* TEXT */}
        {activeTab === 'text' && (
          <div className="flex-1 flex flex-col">
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)]">
              <h2 className="font-display text-[13px] font-semibold">Texto y títulos</h2>
            </div>
            <div className="p-2.5 space-y-2">
              <button
                type="button"
                onClick={() => addTextLayer('Título principal')}
                className="w-full p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left transition-colors"
              >
                <div className="font-display text-[15px] font-semibold">Título principal</div>
                <div className="text-[10.5px] text-[var(--bc-text-muted)] mt-0.5">
                  Inserta una capa de texto editable en el cabezal
                </div>
              </button>
              <button
                type="button"
                onClick={() => addTextLayer('Subtítulo')}
                className="w-full p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left transition-colors"
              >
                <div className="text-[13px] font-medium">Subtítulo</div>
                <div className="text-[10.5px] text-[var(--bc-text-muted)] mt-0.5">
                  Capa ligera editable desde el inspector derecho
                </div>
              </button>
              <button
                type="button"
                onClick={() => addTextLayer('Nombre · Cargo')}
                className="w-full p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left transition-colors"
              >
                <div className="text-[12px] font-semibold tracking-wide uppercase">Rótulo inferior</div>
                <div className="text-[10.5px] text-[var(--bc-text-muted)] mt-0.5">
                  Ideal para presentar personas o secciones
                </div>
              </button>
            </div>
          </div>
        )}

        {/* 9 GEOMETRIC SHAPES */}
        {activeTab === 'shapes' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] flex items-center justify-between">
              <h2 className="font-display text-[13px] font-semibold">Formas</h2>
              <HelpButton topicId="shapes-roundness" label="Formas con redondeo animado" />
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2 content-start">
              {SHAPE_CARDS.map(({ kind, label, icon: Icon }) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => addShapeLayer(kind)}
                  className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] flex flex-col items-center gap-1.5 transition-colors"
                >
                  <Icon className={`w-5 h-5 ${kind === 'rounded-rect' ? 'rounded-md' : ''}`} />
                  <span className="text-[11px] font-medium text-center leading-tight">{label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* FREE ASSET STORE (real localStorage install/uninstall unlocking SVG packs) */}
        {activeTab === 'store' && (
          <>
            <div className="px-3 py-2.5 border-b border-[var(--bc-border)] shrink-0">
              <h2 className="font-display text-[13px] font-semibold">Tienda gratuita</h2>
              <p className="text-[10.5px] text-[var(--bc-text-muted)] mt-0.5 leading-snug">
                Instala paquetes locales gratuitos de gráficos SVG. Quedan guardados para tu Biblioteca.
              </p>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
              {ASSET_PACKS.map((pack) => {
                const installed = installedAssetPacks.includes(pack.id);
                return (
                  <div
                    key={pack.id}
                    className="p-2.5 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-7 h-7 rounded-md shrink-0 flex items-center justify-center text-white text-[11px] font-bold"
                          style={{ backgroundColor: pack.previewColor }}
                        >
                          {pack.itemCount}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-semibold truncate">{pack.name}</div>
                          <div className="text-[9.5px] text-[var(--bc-text-muted)]">
                            {pack.itemCount} recursos · Gratis · v{pack.version}
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="text-[10.5px] text-[var(--bc-text-muted)] leading-snug">
                      {pack.description}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {installed ? (
                        <>
                          <span className="flex-1 h-7 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)] text-[10.5px] font-medium flex items-center justify-center gap-1 text-[var(--bc-ok-text)]">
                            <Check className="w-3 h-3" />
                            <span>Instalado</span>
                          </span>
                          {!pack.builtIn && (
                            <button
                              type="button"
                              onClick={() => uninstallAssetPack(pack.id)}
                              className="h-7 px-2 rounded border border-[var(--bc-border)] hover:text-[var(--bc-danger-text)] text-[10.5px]"
                            >
                              Quitar
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => installAssetPack(pack.id)}
                          className="w-full h-7 px-2 rounded text-[11px] font-medium flex items-center justify-center gap-1.5"
                          style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Instalar gratis</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
