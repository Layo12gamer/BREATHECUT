import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  Code2,
  ExternalLink,
  Layers,
  Play,
  Quote,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import changelogHeroSketchImg from '../assets/images/changelog_hero_sketch_1798658971229.jpg';
import layoAvatarSketchImg from '../assets/images/layo_avatar_sketch_1798658971814.jpg';
import layoBannerSketchImg from '../assets/images/layo_banner_sketch_1798658971920.jpg';

type ChangelogModalProps = { open: boolean; onClose: () => void };

type InfoTab = 'app' | 'layo' | 'updates';
type ChangeKind = 'added' | 'improved' | 'fixed';
type ChangeFilter = 'all' | ChangeKind;

interface ChangeEntry {
  kind: ChangeKind;
  module: string;
  title: string;
  description: string;
}

interface ReleaseEntry {
  version: string;
  stageId: string;
  title: string;
  date: string;
  isCurrent?: boolean;
  summary: string;
  layoNote: string;
  changes: ReadonlyArray<ChangeEntry>;
}

interface StageEntry {
  id: string;
  rangeLabel: string;
  shortLabel: string;
  title: string;
  description: string;
  isCurrent: boolean;
}

const GITHUB_URL = 'https://github.com/Layo12gamer/BREATHECUT';
const RELEASES_URL = 'https://github.com/Layo12gamer/BREATHECUT/releases';
const CURRENT_VERSION = '2.0.5';

const STAGES: ReadonlyArray<StageEntry> = [
  {
    id: '2.0',
    rangeLabel: '2.0.0 → 2.0.5',
    shortLabel: '2.0.0 → 2.0.5 — Motion Graphics, Composiciones, Créditos y Exportación',
    title: 'Motion Graphics avanzados, créditos automáticos y exportación real',
    description:
      'Convierte BreatheCut en un estudio completo de composición y motion graphics: 12 categorías de transiciones personalizables, Credits Designer, End Sequence Designer, secuenciador de animaciones, editor nodal, capas de ajuste, partículas y exportación WebM fiel a la previsualización.',
    isCurrent: true,
  },
  {
    id: '1.5',
    rangeLabel: '1.5.0',
    shortLabel: '1.5.0 — Plantillas editables, Voz TTS, Beats y Separador de audio',
    title: 'Sistema de plantillas virales y audio inteligente',
    description:
      'Centro de Plantillas con 16 categorías animadas, estética Acid Pop editable, analizador musical BPM, generador TTS offline con subtítulos sincronizados, separador de stems y SFX procedurales.',
    isCurrent: false,
  },
  {
    id: '1.0',
    rangeLabel: '1.0.0 → 1.0.1',
    shortLabel: '1.0.0 → 1.0.1 — Identidad layCO, editor completo y experiencia renovada',
    title: 'Identidad layCO, edición profesional y experiencia renovada',
    description:
      'Reúne las publicaciones desde la 1.0.0 hasta la 1.0.1: base estable de escritorio con proyectos locales .bcut, menú principal renovado, menú contextual con submenús, inspector avanzado de propiedades, animaciones por keyframes, máscaras, Corner Pin y ventana de novedades integrada.',
    isCurrent: false,
  },
];

const RELEASES: ReadonlyArray<ReleaseEntry> = [
  {
    version: '2.0.5',
    stageId: '2.0',
    title: 'Biblioteca de 12 categorías de transiciones, Credits Designer, Cierre y Secuenciador',
    date: '30 dic 2026',
    isCurrent: true,
    summary:
      'Actualización 2.0.5: añade más de 40 transiciones personalizables en 12 categorías con cadenas y presets propios, Credits Designer automático, diseñador de secuencias de cierre, secuenciador temporal de animaciones, tipografía con fuentes personalizadas y exportación WebM fiel cuadro a cuadro.',
    layoNote:
      'En la 2.0.5 quería que intros, outros y créditos cinematográficos salieran listos dentro del mismo editor, sin tener que cambiar de programa ni perder editabilidad.',
    changes: [
      {
        kind: 'added',
        module: 'Transiciones',
        title: '12 categorías de transiciones con parámetros avanzados y presets',
        description:
          'Controles de duración, curva, dirección, intensidad, velocidad, origen, escala, rotación, desenfoque, distorsión, color y cadenas guardables.',
      },
      {
        kind: 'added',
        module: 'Créditos',
        title: 'Credits Designer automático con bloques y estilos cinematográficos',
        description:
          '8 diseños y 6 estilos de movimiento en vivo que generan bloques editables sincronizados en vista previa y exportación.',
      },
      {
        kind: 'added',
        module: 'Cierres',
        title: 'End Sequence Designer y Secuenciador de animaciones',
        description:
          'Crea outros completos como composiciones anidadas editables y ajusta retrasos, repeticiones y bucles desde una vista unificada.',
      },
      {
        kind: 'improved',
        module: 'Exportación y Motor',
        title: 'Renderizado real WebM con motor compartido y física de partículas',
        description:
          'Exportación directa en formato WebM combinando vídeo cuadro a cuadro y mezcla WebAudio, junto con fuerzas orbitales y fuentes externas TTF/OTF.',
      },
    ],
  },
  {
    version: '2.0.0',
    stageId: '2.0',
    title: 'Motion Graphics, Composiciones anidadas, Capas de ajuste y Editor Nodal',
    date: '30 dic 2026',
    summary:
      'Evolución a estudio de composición visual con composiciones editables anidadas, capas de ajuste, cámara virtual 2D, partículas, editor nodal y seguimiento automático de máscaras.',
    layoNote:
      'Con la 2.0.0 el objetivo fue que cada elemento —texto, forma, fondo, partícula o composición— pueda animarse, combinarse y deformarse con libertad.',
    changes: [
      {
        kind: 'added',
        module: 'Composiciones',
        title: 'Composiciones anidadas con edición interna y prefabs',
        description:
          'Agrupa selecciones en composiciones independientes, navega con migas de pan y reutiliza gráficos animados.',
      },
      {
        kind: 'added',
        module: 'Efectos y Nodos',
        title: 'Capas de ajuste, Efectos globales A/B y Editor Nodal visual',
        description:
          'Aplica efectos a capas inferiores o al proyecto completo con comparativa original/procesado y flujos por nodos.',
      },
      {
        kind: 'added',
        module: 'Audio Reactivo',
        title: 'Enlaces audio-reactivos por banda de frecuencia',
        description:
          'Vincula graves, medios, agudos, energía o pulsos a escala, posición, rotación, desenfoque u opacidad.',
      },
    ],
  },
  {
    version: '1.5.0',
    stageId: '1.5',
    title: 'Centro de Plantillas virales, Voz TTS, Separador de audio y Beats',
    date: '30 dic 2026',
    summary:
      'Llega el Centro de Plantillas editables con 16 categorías animadas, plantilla Acid Pop, análisis BPM automático, locución TTS offline y separación de pistas de audio.',
    layoNote:
      'Las plantillas no tenían sentido si cerraban el resultado: por eso cada plantilla crea un proyecto abierto con todas sus capas editables.',
    changes: [
      {
        kind: 'added',
        module: 'Plantillas',
        title: 'Centro de Plantillas con previsualización animada y asistente',
        description:
          '16 categorías, búsqueda, etiquetas, favoritas, recientes y asistente rápido para personalizar letra, música, fotos y tipografía.',
      },
      {
        kind: 'added',
        module: 'Audio Inteligente',
        title: 'Detector BPM, Voz TTS WAV, Separador de stems y Pack SFX',
        description:
          'Genera marcadores al ritmo del audio, locuciones con subtítulos word-by-word, separa voz/instrumental/bajo y sintetiza efectos de sonido.',
      },
      {
        kind: 'improved',
        module: 'Línea de tiempo',
        title: 'Fondo inicial como capa editable y flujo limpio sin avisos invasivos',
        description:
          'El fondo inicial se crea directamente como capa modificable en F1 · Fondo, con mejora ergonómica de zoom y pistas.',
      },
    ],
  },
  {
    version: '1.0.1',
    stageId: '1.0',
    title: 'Identidad visual layCO, menú principal, menú contextual y mejoras de edición',
    date: '30 dic 2026',
    isCurrent: true,
    summary:
      'Actualización 1.0.1: BreatheCut adopta el lenguaje visual de la familia layCO junto con un menú principal rediseñado, menú contextual completo con submenús (orden, alineación, animación, efectos, transiciones, máscara y Corner Pin), inspector avanzado y panel de Información y Actualizaciones.',
    layoNote:
      'En la 1.0.1 quise que abrir BreatheCut se sintiera como entrar a una herramienta seria pero cómoda, hermana de Print App. Rehice el menú principal, añadí el menú contextual con accesos reales a cada motor de edición, organicé el historial de versiones en este formato cercano y pulí los detalles de la interfaz oscura y clara.',
    changes: [
      {
        kind: 'added',
        module: 'Menú principal',
        title: 'Nuevo Hub de proyectos con barra lateral y hero ilustrado',
        description:
          'Pantalla de inicio con accesos directos a Inicio, Proyectos, Plantillas, Tienda de Assets gratuita, Changelog, Configuración y Acerca de, además de interruptor de Modo Oscuro y Claro.',
      },
      {
        kind: 'added',
        module: 'Menú contextual',
        title: 'Menú con clic derecho y submenús reales',
        description:
          'Copiar, Pegar, Duplicar, Eliminar, Agrupar, Desagrupar, Ordenar, Alinear, Animación, Efectos, Transiciones, Recortar, Máscara, Corner Pin e Información del archivo en clips, pistas y visor.',
      },
      {
        kind: 'added',
        module: 'Novedades',
        title: 'Panel Información y Actualizaciones estilo wiki layCO',
        description:
          'Tres pestañas integradas (La App, Sobre Layo y Actualizaciones) con selector de versiones, buscador, filtros por tipo de cambio y comparativa entre publicaciones.',
      },
      {
        kind: 'improved',
        module: 'Edición y visor',
        title: 'Línea de tiempo adaptable, visor desacoplable e Inspector avanzado',
        description:
          'Separador redimensionable, modo compacto/maximizado, ventana de previsualización independiente, keyframes con curvas de aceleración, máscaras y Corner Pin directo sobre el lienzo.',
      },
      {
        kind: 'improved',
        module: 'Interfaz',
        title: 'Temas Obsidian/Diurno, acentos y atajos unificados',
        description:
          'Modos Obsidian y Diurno nítidos, fondos personalizables, color independiente para botones y atajos Ctrl+G, Ctrl+Shift+G y Ctrl+K operativos.',
      },
      {
        kind: 'fixed',
        module: 'Línea de tiempo',
        title: 'Clic derecho ya no inicia arrastre accidental de clips',
        description:
          'El arrastre y recorte de clips en la línea de tiempo se limita al botón principal del ratón para abrir el menú contextual con precisión.',
      },
    ],
  },
  {
    version: '1.0.0',
    stageId: '1.0',
    title: 'Primera versión oficial de BreatheCut',
    date: '30 dic 2026',
    summary:
      'Inicio de la línea estable de BreatheCut como editor de vídeo de escritorio para Windows, con arquitectura modular en React, TypeScript, Electron y soporte de proyectos locales .bcut.',
    layoNote:
      'Esta primera versión 1.0.0 sienta la base técnica de BreatheCut: separar claramente el motor de edición, la línea de tiempo y los procesos de escritorio en Electron para poder crecer hacia efectos avanzados, audio y exportación profesional sin rehacer la aplicación.',
    changes: [
      {
        kind: 'added',
        module: 'Proyectos',
        title: 'Gestión de proyectos locales en formato .bcut',
        description:
          'Crea, abre, importa, guarda y organiza proyectos locales en tu equipo con referencias a los medios originales sin duplicar archivos pesados.',
      },
      {
        kind: 'added',
        module: 'Escritorio',
        title: 'Empaquetado Windows con instalador NSIS y actualizaciones',
        description:
          'Distribución preparada para Windows 10 y 11 (x64) con canal de actualizaciones integrado mediante GitHub Releases.',
      },
      {
        kind: 'improved',
        module: 'Arquitectura',
        title: 'Versionado semántico y procesos Electron separados',
        description:
          'Separación limpia entre proceso principal, preload y renderizador, adoptando el esquema semántico MAJOR.MINOR.PATCH desde el primer lanzamiento.',
      },
      {
        kind: 'improved',
        module: 'Motor multimedia',
        title: 'Estructura escalable de pistas, efectos y exportación',
        description:
          'Base preparada para composición en tiempo real, gestión de medios, capas de texto/formas/gráficos y plan de exportación hacia FFmpeg.',
      },
    ],
  },
];

const KIND_META: Record<ChangeKind, { label: string; badgeCls: string }> = {
  added: {
    label: 'Novedad',
    badgeCls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  },
  improved: {
    label: 'Mejora',
    badgeCls: 'bg-[#FACC15]/15 text-[#FDE047] border-[#FACC15]/30',
  },
  fixed: {
    label: 'Corrección',
    badgeCls: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  },
};

const PILLARS_TOP = [
  {
    title: 'Control',
    desc: 'Cada pista, capa, máscara, recorte y curva de animación permanece bajo tu decisión directa, sin resultados inesperados.',
  },
  {
    title: 'Automatización',
    desc: 'Plantillas de proyecto, presets de animación, transiciones rápidas y paquetes gratuitos ahorran trabajo repetitivo.',
  },
  {
    title: 'Precisión',
    desc: 'Base temporal exacta en ticks, alineación fotograma a fotograma, coordenadas claras y exportación preparada para FFmpeg.',
  },
  {
    title: 'Libertad creativa',
    desc: 'Combina vídeo, imagen, audio, texto, formas, gráficos vectoriales y efectos en una sola línea de tiempo sin encajonarte.',
  },
];

const PILLARS_BOTTOM = [
  {
    title: 'Simplicidad visual',
    desc: 'Superficies limpias y contraste oscuro confortable para que el protagonismo siempre sea tu edición.',
  },
  {
    title: 'Profundidad funcional',
    desc: 'Herramientas potentes cuando las necesitas: keyframes con curvas, Corner Pin, máscaras de lazo y ecualización de audio.',
  },
  {
    title: 'Fluidez',
    desc: 'Interacciones inmediatas, línea de tiempo redimensionable, visor desacoplable y menú contextual instantáneo.',
  },
];

export function ChangelogModal({ open, onClose }: ChangelogModalProps) {
  const [activeTab, setActiveTab] = useState<InfoTab>('updates');
  const [selectedStageId, setSelectedStageId] = useState<string>('2.0');
  const [selectedVersion, setSelectedVersion] = useState<string>('2.0.5');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ChangeFilter>('all');
  const [compareMode, setCompareMode] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const currentStage = useMemo(
    () => STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0],
    [selectedStageId]
  );

  const stageReleases = useMemo(
    () => RELEASES.filter((r) => r.stageId === currentStage.id),
    [currentStage.id]
  );

  const visibleReleases = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      selectedVersion === 'all'
        ? stageReleases
        : stageReleases.filter((r) => r.version === selectedVersion);

    return base
      .map((release) => {
        const filteredChanges = release.changes.filter((ch) => {
          if (filter !== 'all' && ch.kind !== filter) return false;
          if (!q) return true;
          return (
            ch.title.toLowerCase().includes(q) ||
            ch.module.toLowerCase().includes(q) ||
            ch.description.toLowerCase().includes(q) ||
            release.title.toLowerCase().includes(q) ||
            release.version.toLowerCase().includes(q)
          );
        });
        return { ...release, filteredChanges };
      })
      .filter((r) => (q || filter !== 'all' ? r.filteredChanges.length > 0 : true));
  }, [stageReleases, selectedVersion, filter, search]);

  const totalStageChanges = useMemo(
    () => stageReleases.reduce((acc, r) => acc + r.changes.length, 0),
    [stageReleases]
  );

  if (!open) return null;

  const heroMeta: Record<InfoTab, { eyebrow: string; title: string; subtitle: string }> = {
    app: {
      eyebrow: 'Sobre BreatheCut · Filosofía y propósito',
      title: 'BreatheCut · Estudio layCO',
      subtitle: 'Todo lo necesario para editar vídeo, audio, animaciones y gráficos desde una sola aplicación.',
    },
    layo: {
      eyebrow: 'Espacio del creador · layCO',
      title: 'layo · layCO',
      subtitle: 'Estudiante · Artista e ilustrador digital · Desarrollador independiente y fundador principal',
    },
    updates: {
      eyebrow: 'Registro cercano de versiones y mejoras',
      title: `Actualizaciones · v${CURRENT_VERSION}`,
      subtitle: 'Aquí te cuento qué cambié en cada versión y por qué pensé que te vendría bien.',
    },
  };

  const hero = heroMeta[activeTab];

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="breathecut-info-title"
        className="w-full max-w-[1180px] h-[94vh] max-h-[900px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B101A] text-[#F1F5F9] shadow-[0_32px_90px_-12px_rgba(0,0,0,0.85)] flex flex-col"
      >
        {/* Top bar matching layCO sibling modal */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/[0.08] bg-[#0F1420]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-[#13182A] border border-white/[0.1] flex items-center justify-center overflow-hidden shadow-inner">
              <AppLogo size={26} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="breathecut-info-title" className="text-[14.5px] font-bold tracking-tight text-white truncate">
                  BreatheCut · Información y Actualizaciones
                </h2>
                <span className="font-mono text-[11.5px] font-bold text-[#FACC15]">
                  · v{CURRENT_VERSION}
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] truncate">
                La aplicación, su creador y el registro cercano de cambios
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <nav
              aria-label="Secciones de información"
              className="flex items-center gap-1 p-1 rounded-xl border border-white/[0.09] bg-[#141926]"
            >
              {(
                [
                  { id: 'app', label: 'La App', icon: Sparkles },
                  { id: 'layo', label: 'Sobre Layo', icon: User },
                  { id: 'updates', label: 'Actualizaciones', icon: BookOpen },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#FACC15] text-[#0B101A] shadow-[0_6px_18px_-6px_rgba(250,204,21,0.65)]'
                        : 'text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ventana"
              className="w-9 h-9 rounded-xl border border-white/[0.09] bg-[#141926] hover:bg-white/[0.09] text-[#CBD5E1] hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable body */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* Illustrated Monochrome Hero Banner */}
          <div className="relative h-[220px] sm:h-[250px] overflow-hidden border-b border-white/[0.07] bg-[#C8C8C8]">
            <img
              src={changelogHeroSketchImg}
              alt="Ilustración de BreatheCut"
              className="w-full h-full object-cover object-center sm:object-[center_35%] grayscale contrast-[1.06]"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,16,26,0.08) 0%, rgba(11,16,26,0.28) 46%, rgba(36,34,18,0.82) 78%, #0B101A 100%)',
              }}
            />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:px-8 sm:pb-6 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-white/90 drop-shadow">
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>{hero.eyebrow}</span>
                </p>
                <h1 className="text-[28px] sm:text-[34px] leading-tight font-extrabold tracking-tight text-white drop-shadow">
                  {hero.title}
                </h1>
                <p className="text-[12.5px] sm:text-[13.5px] text-white/85 drop-shadow">
                  {hero.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-3.5 rounded-xl border border-white/15 bg-[#111722]/90 hover:bg-[#1B2333] text-white text-[12px] font-semibold inline-flex items-center gap-2 backdrop-blur-sm transition-colors"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>GitHub</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-4 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#0B101A] text-[12px] font-bold inline-flex items-center gap-2 shadow-[0_8px_20px_-8px_rgba(250,204,21,0.75)] transition-colors"
                >
                  <span>Releases escritorio</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Content Container */}
          <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-6 space-y-5">
            {/* ======================= TAB: ACTUALIZACIONES ======================= */}
            {activeTab === 'updates' && (
              <>
                {/* Wiki Version Selector Card */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <BookOpen className="w-4 h-4 text-[#FACC15]" />
                      <span className="font-bold text-white">Wiki de versiones</span>
                      <span className="text-white/25">/</span>
                      <span className="font-mono font-semibold text-[#FACC15]">
                        {currentStage.rangeLabel}
                      </span>
                      <span className="text-white/25">/</span>
                      <span className="font-mono font-semibold text-white">
                        {selectedVersion === 'all' ? 'Todas' : `v${selectedVersion}`}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#94A3B8]">
                      Elige una versión mayor y luego una sub-versión para leer su ficha
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <label className="space-y-1.5 block">
                      <span className="text-[10px] font-bold tracking-wider uppercase text-[#94A3B8]">
                        1. Versión / Etapa mayor
                      </span>
                      <select
                        value={selectedStageId}
                        onChange={(e) => {
                          setSelectedStageId(e.target.value);
                          setSelectedVersion('all');
                        }}
                        className="w-full h-10 px-3 rounded-xl border border-white/[0.1] bg-[#0B101A] text-[12.5px] font-medium text-white outline-none focus:border-[#FACC15]/60"
                      >
                        {STAGES.map((stage) => (
                          <option key={stage.id} value={stage.id}>
                            {stage.shortLabel}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1.5 block">
                      <span className="text-[10px] font-bold tracking-wider uppercase text-[#94A3B8]">
                        2. Sub-versión / Publicación
                      </span>
                      <select
                        value={selectedVersion}
                        onChange={(e) => setSelectedVersion(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-white/[0.1] bg-[#0B101A] text-[12.5px] font-medium text-white outline-none focus:border-[#FACC15]/60"
                      >
                        <option value="all">Todas las publicaciones ({stageReleases.length})</option>
                        {stageReleases.map((rel) => (
                          <option key={rel.version} value={rel.version}>
                            v{rel.version} · {rel.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedVersion('all')}
                      className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold border transition-all ${
                        selectedVersion === 'all'
                          ? 'bg-[#FACC15] text-[#0B101A] border-[#FACC15]'
                          : 'bg-[#0B101A] text-[#CBD5E1] border-white/[0.1] hover:border-white/25'
                      }`}
                    >
                      Todas ({stageReleases.length})
                    </button>
                    {stageReleases.map((rel) => {
                      const active = selectedVersion === rel.version;
                      return (
                        <button
                          key={rel.version}
                          type="button"
                          onClick={() => setSelectedVersion(rel.version)}
                          className={`h-8 px-3 rounded-lg font-mono text-[11.5px] font-bold border transition-all ${
                            active
                              ? 'bg-[#FACC15] text-[#0B101A] border-[#FACC15] shadow-[0_6px_14px_-6px_rgba(250,204,21,0.65)]'
                              : 'bg-[#0B101A] text-[#CBD5E1] border-white/[0.1] hover:border-white/25'
                          }`}
                        >
                          v{rel.version}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Search & Filters */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-3 flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar novedades (ej. menú, timeline, máscaras, proyectos)..."
                      className="w-full h-9 pl-9 pr-3 rounded-xl border border-white/[0.08] bg-[#0B101A] text-[12px] text-white placeholder:text-[#64748B] outline-none focus:border-[#FACC15]/50"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'all', label: 'Todo' },
                        { id: 'added', label: 'Novedad' },
                        { id: 'improved', label: 'Mejora' },
                        { id: 'fixed', label: 'Corrección' },
                      ] as const
                    ).map((f) => {
                      const active = filter === f.id && !compareMode;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setCompareMode(false);
                            setFilter(f.id);
                          }}
                          className={`h-9 px-3 rounded-xl border text-[11.5px] font-semibold transition-all ${
                            active
                              ? 'border-[#FACC15]/70 bg-[#FACC15]/15 text-[#FDE047]'
                              : 'border-white/[0.09] bg-[#0B101A] text-[#CBD5E1] hover:bg-white/[0.05]'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setCompareMode((v) => !v)}
                      className={`h-9 px-3 rounded-xl border text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-all ${
                        compareMode
                          ? 'border-[#FACC15]/70 bg-[#FACC15]/15 text-[#FDE047]'
                          : 'border-white/[0.09] bg-[#0B101A] text-[#CBD5E1] hover:bg-white/[0.05]'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Comparativa</span>
                    </button>
                  </div>
                </div>

                {/* Stage Summary Heading */}
                <div className="pt-2 flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1 max-w-3xl">
                    <p className="text-[11.5px] text-[#94A3B8] flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[#FACC15]">{currentStage.rangeLabel}</span>
                      <span>·</span>
                      <span>{currentStage.isCurrent ? 'Etapa actual' : 'Etapa anterior'}</span>
                      <span>·</span>
                      <span>{stageReleases.length} publicaciones</span>
                      <span>·</span>
                      <span>{totalStageChanges} cambios</span>
                    </p>
                    <h3 className="text-[22px] sm:text-[25px] font-extrabold tracking-tight text-white">
                      {currentStage.title}
                    </h3>
                    <p className="text-[12.5px] leading-relaxed text-[#94A3B8]">
                      {currentStage.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 px-3.5 rounded-xl border border-white/[0.12] bg-[#141926] hover:bg-white/[0.08] text-[12px] font-semibold text-white inline-flex items-center gap-2 shrink-0 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Probar esta versión</span>
                  </button>
                </div>

                {/* Comparativa table */}
                {compareMode ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111622] overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                      <h4 className="text-[13.5px] font-bold text-white">
                        Comparativa entre publicaciones
                      </h4>
                      <span className="text-[11px] text-[#94A3B8]">
                        Resumen real de cambios registrados
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[12px]">
                        <thead>
                          <tr className="border-b border-white/[0.08] text-[#94A3B8] text-[11px]">
                            <th className="py-3 px-5 font-semibold">Aspecto</th>
                            {stageReleases.map((rel) => (
                              <th key={rel.version} className="py-3 px-5 font-mono font-bold text-white">
                                v{rel.version} {rel.isCurrent ? '(Actual)' : ''}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          <tr>
                            <td className="py-3 px-5 text-[#94A3B8]">Fecha</td>
                            {stageReleases.map((rel) => (
                              <td key={rel.version} className="py-3 px-5 text-white">
                                {rel.date}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-3 px-5 text-[#94A3B8]">Total de cambios</td>
                            {stageReleases.map((rel) => (
                              <td key={rel.version} className="py-3 px-5 font-bold text-[#FACC15]">
                                {rel.changes.length}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-3 px-5 text-[#94A3B8]">Novedades</td>
                            {stageReleases.map((rel) => (
                              <td key={rel.version} className="py-3 px-5 text-emerald-300 font-semibold">
                                {rel.changes.filter((c) => c.kind === 'added').length}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-3 px-5 text-[#94A3B8]">Mejoras</td>
                            {stageReleases.map((rel) => (
                              <td key={rel.version} className="py-3 px-5 text-[#FDE047] font-semibold">
                                {rel.changes.filter((c) => c.kind === 'improved').length}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-3 px-5 text-[#94A3B8]">Correcciones</td>
                            {stageReleases.map((rel) => (
                              <td key={rel.version} className="py-3 px-5 text-sky-300 font-semibold">
                                {rel.changes.filter((c) => c.kind === 'fixed').length}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-3 px-5 text-[#94A3B8]">Módulos principales</td>
                            {stageReleases.map((rel) => (
                              <td key={rel.version} className="py-3 px-5 text-[#CBD5E1]">
                                {Array.from(new Set(rel.changes.map((c) => c.module))).join(', ')}
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : visibleReleases.length === 0 ? (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-10 text-center space-y-2">
                    <p className="text-[14px] font-semibold text-white">
                      No hay cambios que coincidan con tu búsqueda
                    </p>
                    <p className="text-[12px] text-[#94A3B8]">
                      Prueba con otra palabra o restablece los filtros.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {visibleReleases.map((release) => (
                      <article
                        key={release.version}
                        className="rounded-2xl border border-white/[0.09] bg-[#111622] p-5 sm:p-6 space-y-5"
                      >
                        {/* Post-style Header */}
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[#94A3B8]">r/BreatheCut · Wiki</span>
                              <span className="text-white/25">/</span>
                              <span className="font-mono font-bold text-white">v{release.version}</span>
                              <span className="font-bold text-[#FACC15]">{release.title}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] text-[#94A3B8]">{release.date}</span>
                              {release.isCurrent && (
                                <span className="px-2 py-0.5 rounded-md border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 text-[10.5px] font-bold">
                                  Actual
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-[13px] leading-relaxed text-[#CBD5E1]">
                            {release.summary}
                          </p>
                        </div>

                        <div className="h-px bg-white/[0.07]" />

                        {/* Nota de Layo */}
                        <div className="rounded-xl border border-[#FACC15]/25 border-l-4 border-l-[#FACC15] bg-[#FACC15]/[0.07] px-4 py-3.5 space-y-1.5">
                          <p className="text-[11.5px] font-bold text-[#FACC15]">Nota de Layo</p>
                          <p className="text-[12.5px] italic leading-relaxed text-[#F8FAFC]/90">
                            «{release.layoNote}»
                          </p>
                        </div>

                        {/* Structured Table */}
                        <div className="rounded-xl border border-white/[0.08] overflow-hidden bg-[#0D121D]">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-[11px] text-[#94A3B8]">
                                  <th className="py-2.5 px-4 font-semibold w-[116px]">Tipo</th>
                                  <th className="py-2.5 px-4 font-semibold w-[170px]">Módulo</th>
                                  <th className="py-2.5 px-4 font-semibold">Detalle del cambio</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/[0.06]">
                                {release.filteredChanges.map((entry, idx) => {
                                  const meta = KIND_META[entry.kind];
                                  return (
                                    <tr key={`${entry.title}-${idx}`} className="hover:bg-white/[0.02]">
                                      <td className="py-3.5 px-4 align-top">
                                        <span
                                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[10.5px] font-bold ${meta.badgeCls}`}
                                        >
                                          {meta.label}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-4 align-top text-[12px] font-semibold text-[#E2E8F0]">
                                        {entry.module}
                                      </td>
                                      <td className="py-3.5 px-4 align-top space-y-0.5">
                                        <p className="text-[12.5px] font-bold text-white">
                                          {entry.title}
                                        </p>
                                        <p className="text-[11.5px] leading-relaxed text-[#94A3B8]">
                                          {entry.description}
                                        </p>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ======================= TAB: SOBRE LAYO ======================= */}
            {activeTab === 'layo' && (
              <div className="space-y-5">
                {/* Personal Greeting Card */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-5">
                  <div className="space-y-1 max-w-xl">
                    <p className="text-[11.5px] font-semibold text-[#FACC15]">
                      Hola, gracias por usar BreatheCut
                    </p>
                    <h3 className="text-[20px] sm:text-[22px] font-extrabold tracking-tight text-white">
                      Un espacio más personal sobre quién hace esta app y por qué
                    </h3>
                    <p className="text-[12.5px] leading-relaxed text-[#94A3B8]">
                      Cada función que agrego nace de cosas reales que veo cuando alguien edita un vídeo,
                      recorta clips, prepara contenido o anima gráficos con prisa. Aquí comparto notas,
                      avances y lo que voy aprendiendo en el camino.
                    </p>
                  </div>
                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right">
                      <p className="font-mono text-[26px] font-extrabold text-white leading-none">
                        v{CURRENT_VERSION}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-1">Versión actual</p>
                    </div>
                    <div className="h-9 w-px bg-white/[0.1]" />
                    <div className="text-right">
                      <p className="text-[26px] font-extrabold text-white leading-none">
                        {RELEASES.length}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-1">Publicaciones</p>
                    </div>
                  </div>
                </div>

                {/* 2-Column Creator Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-5 items-start">
                  {/* Left Profile Card */}
                  <aside className="rounded-2xl border border-white/[0.08] bg-[#111622] overflow-hidden">
                    <div className="relative h-[126px] bg-white overflow-hidden">
                      <img
                        src={layoBannerSketchImg}
                        alt="LAYO a tu servicio cuando quieras"
                        className="w-full h-full object-cover object-left"
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-right leading-tight">
                        <p className="text-[20px] font-black tracking-tight text-[#0F172A]">LAYO</p>
                        <p className="text-[10px] font-bold text-[#0F172A]/85">a tu servicio</p>
                        <p className="text-[10px] font-bold text-[#0F172A]/85">cuando quieras</p>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <div className="flex items-end justify-between -mt-9 mb-3 relative z-10">
                        <div className="w-[72px] h-[72px] rounded-2xl bg-white p-1 border-2 border-[#111622] shadow-lg overflow-hidden">
                          <img
                            src={layoAvatarSketchImg}
                            alt="Avatar de Layo"
                            className="w-full h-full object-cover rounded-xl"
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[#FACC15]">
                          Fundador · 17 años
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <h4 className="text-[17px] font-extrabold text-white">
                          layo <span className="text-[#FACC15] font-semibold">· LayCO</span>
                        </h4>
                        <p className="text-[11.5px] font-mono text-[#94A3B8]">
                          @layo_dev · u/layo_dev
                        </p>
                      </div>

                      <p className="mt-3 text-[12px] leading-relaxed text-[#CBD5E1]">
                        Construyo BreatheCut (layCO) para reunir edición de vídeo, línea de tiempo
                        intuitiva, animaciones, máscaras, audio y exportación en un solo lugar, con una
                        experiencia clara y profesional.
                      </p>

                      <div className="my-4 h-px bg-white/[0.08]" />

                      <div className="space-y-2">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                          Lo que me mueve
                        </p>
                        <p className="text-[12px] italic font-medium text-white leading-relaxed">
                          «El aprendizaje y la creación pueden desarrollarse simultáneamente.»
                        </p>
                        <p className="text-[11.5px] italic text-[#94A3B8] leading-relaxed">
                          «Las ideas se convierten en herramientas cuando decides construirlas.»
                        </p>
                      </div>

                      <div className="mt-4 space-y-2">
                        <a
                          href={GITHUB_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full h-9 rounded-xl border border-white/[0.1] bg-[#0B101A] hover:bg-white/[0.06] text-[12px] font-semibold text-white flex items-center justify-center gap-2 transition-colors"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>Repositorio GitHub</span>
                          <ExternalLink className="w-3 h-3 opacity-65" />
                        </a>
                        <a
                          href={RELEASES_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full h-9 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#0B101A] text-[12px] font-bold flex items-center justify-center gap-2 transition-colors"
                        >
                          <span>Versiones de escritorio</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </aside>

                  {/* Right Story Card */}
                  <article className="rounded-2xl border border-white/[0.08] bg-[#111622] p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={layoAvatarSketchImg}
                          alt="Layo"
                          className="w-6 h-6 rounded-full bg-white object-cover border border-white/20"
                        />
                        <span className="font-bold text-white">layo</span>
                        <span className="font-mono text-[#94A3B8]">· v1.0.0 → v{CURRENT_VERSION}</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#FACC15]">Historia</span>
                    </div>

                    <h3 className="text-[20px] font-extrabold text-white">
                      Por qué nació BreatheCut (layCO)
                    </h3>

                    <p className="text-[13px] leading-relaxed text-[#CBD5E1]">
                      Como estudiante, ilustrador digital y desarrollador independiente, me cansé de
                      saltar entre programas complicados y pesados solo para recortar un clip, ajustar
                      un efecto, animar un texto y exportar bien un vídeo. Así nació BreatheCut: una
                      mesa de trabajo audiovisual inspirada en la misma filosofía de Print App, donde la
                      complejidad vive dentro del motor y no en el esfuerzo que tú tienes que hacer.
                    </p>

                    <div className="rounded-xl border border-[#FACC15]/25 border-l-4 border-l-[#FACC15] bg-[#FACC15]/[0.07] px-4 py-3.5">
                      <p className="text-[12.5px] italic font-medium text-[#F8FAFC]/95">
                        «BreatheCut surge de una necesidad práctica: tener las herramientas necesarias
                        para editar vídeos con calidad sin perder tiempo peleando con interfaces
                        abrumadoras.»
                      </p>
                    </div>

                    <div className="rounded-xl bg-white p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 overflow-hidden">
                      <img
                        src={layoBannerSketchImg}
                        alt="Ilustración de Layo trabajando en su portátil"
                        className="w-full sm:w-[68%] max-h-[220px] object-contain"
                      />
                      <div className="text-center sm:text-left pr-2">
                        <p className="text-[36px] font-black tracking-tight text-[#0F172A] leading-none">
                          LAYO
                        </p>
                        <p className="text-[15px] font-bold text-[#0F172A]/85 leading-snug mt-1">
                          a tu servicio
                          <br />
                          cuando quieras
                        </p>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            )}

            {/* ======================= TAB: LA APP ======================= */}
            {activeTab === 'app' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-[1.9fr_1fr] gap-4">
                  <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-6 space-y-3">
                    <p className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#FACC15]">
                      <Quote className="w-3.5 h-3.5" />
                      <span>Origen del proyecto</span>
                    </p>
                    <h3 className="text-[20px] sm:text-[22px] font-extrabold leading-snug text-white">
                      «BreatheCut nace de una idea simple: que la complejidad esté dentro del motor, no
                      en el trabajo que tú tienes que hacer.»
                    </h3>
                    <p className="text-[12.5px] leading-relaxed text-[#94A3B8]">
                      BreatheCut (layCO) evoluciona pensando en quien necesita editar vídeos, animar
                      textos y formas, aplicar máscaras y gestionar proyectos locales todos los días sin
                      pelear con menús eternos. Consulta las publicaciones de Windows en{' '}
                      <a
                        href={RELEASES_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#FACC15] font-semibold underline underline-offset-2 hover:text-[#FDE047]"
                      >
                        GitHub Releases
                      </a>
                      .
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-6 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-[76px] h-[76px] rounded-2xl bg-[#141026] border border-white/[0.12] flex items-center justify-center shadow-xl">
                      <AppLogo size={54} />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[14px] font-bold text-white">Ecosistema layCO</p>
                      <p className="text-[11.5px] leading-relaxed text-[#94A3B8] max-w-[240px]">
                        «Las ideas se convierten en herramientas cuando decides construirlas.»
                      </p>
                    </div>
                  </div>
                </div>

                {/* Pilares */}
                <div className="space-y-3">
                  <h3 className="inline-flex items-center gap-2 text-[14.5px] font-bold text-white">
                    <Layers className="w-4 h-4 text-[#FACC15]" />
                    <span>Pilares de filosofía y experiencia de uso</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {PILLARS_TOP.map((item) => (
                      <div
                        key={item.title}
                        className="rounded-2xl border border-white/[0.08] bg-[#111622] p-4 space-y-2"
                      >
                        <h4 className="text-[13.5px] font-bold text-white">{item.title}</h4>
                        <p className="text-[12px] leading-relaxed text-[#94A3B8]">{item.desc}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {PILLARS_BOTTOM.map((item) => (
                      <div
                        key={item.title}
                        className="rounded-2xl border border-white/[0.08] bg-[#111622] p-4 space-y-2"
                      >
                        <h4 className="inline-flex items-center gap-2 text-[13.5px] font-bold text-white">
                          <CheckCircle2 className="w-4 h-4 text-[#FACC15] shrink-0" />
                          <span>{item.title}</span>
                        </h4>
                        <p className="text-[12px] leading-relaxed text-[#94A3B8]">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom CTA */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <h4 className="text-[15px] font-bold text-white">
                      Explora el historial completo de mejoras
                    </h4>
                    <p className="text-[12px] text-[#94A3B8]">
                      Versión actual:{' '}
                      <span className="font-mono font-bold text-white">v{CURRENT_VERSION}</span> · Todos
                      tus proyectos se guardan localmente en tu equipo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('updates')}
                    className="h-10 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#0B101A] text-[12.5px] font-bold shadow-[0_8px_20px_-8px_rgba(250,204,21,0.75)] transition-colors"
                  >
                    Ver Actualizaciones
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
