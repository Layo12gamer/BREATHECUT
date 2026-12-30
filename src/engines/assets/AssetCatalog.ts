export type BuiltInAssetCategory =
  | 'stickers'
  | 'icons'
  | 'backgrounds'
  | 'templates'
  | 'overlays';

export interface BuiltInAssetItem {
  readonly id: string;
  readonly name: string;
  readonly category: BuiltInAssetCategory;
  readonly description: string;
  readonly packId: string;
  readonly width: number;
  readonly height: number;
  readonly svgMarkup: string;
}

export interface AssetPackDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: BuiltInAssetCategory;
  readonly version: string;
  readonly isFree: true;
  readonly itemCount: number;
  readonly builtIn?: boolean;
  readonly previewColor: string;
}

const INSTALLED_PACKS_KEY = 'breathecut.installed_asset_packs.v1';

export const ASSET_PACKS: ReadonlyArray<AssetPackDefinition> = [
  {
    id: 'core-creators',
    name: 'Esenciales para Creadores',
    description: 'Botón de suscripción, campanita, me gusta, compartir y comentario en vectores nítidos.',
    category: 'stickers',
    version: '1.0',
    isFree: true,
    itemCount: 5,
    builtIn: true,
    previewColor: '#E11D48',
  },
  {
    id: 'pack-arrows-ui',
    name: 'Flechas e Indicadores',
    description: 'Señaladores, estrellas, checks y alertas para destacar zonas del vídeo.',
    category: 'icons',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#0EA5E9',
  },
  {
    id: 'pack-studio-bg',
    name: 'Fondos de Estudio',
    description: 'Degradados limpios 16:9 listos para títulos, gráficas y pantallas finales.',
    category: 'backgrounds',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#6D28D9',
  },
  {
    id: 'pack-social-cards',
    name: 'Etiquetas y Callouts',
    description: 'Marcos y tarjetas promocionales listas para personalizar encima de tu vídeo.',
    category: 'templates',
    version: '1.0',
    isFree: true,
    itemCount: 3,
    previewColor: '#14B8A6',
  },
  {
    id: 'pack-cinema-overlays',
    name: 'Marcos y Visor de Cine',
    description: 'Barras Cinemascope, visor REC de cámara, marcas de enfoque y regla de tercios.',
    category: 'overlays',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#F59E0B',
  },
  {
    id: 'pack-gaming-hud',
    name: 'HUD para Gaming y Stream',
    description: 'Insignia EN DIRECTO, barra de energía/XP, marco webcam neón y sello GG.',
    category: 'overlays',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#8B5CF6',
  },
  {
    id: 'pack-kinetic-badges',
    name: 'Capítulos y Títulos Rápidos',
    description: 'Separadores de capítulo, pasos numerados, comparativa antes/después y aviso.',
    category: 'templates',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#EC4899',
  },
  {
    id: 'pack-podcast-edu',
    name: 'Podcast y Educación',
    description: 'Micrófono de estudio, tarjeta de cita, marcador de minuto y bloque de pregunta.',
    category: 'templates',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#3B82F6',
  },
  {
    id: 'pack-transitions-shapes',
    name: 'Cortinillas y Formas Pro',
    description: 'Barridos diagonales, destello dorado y marcos geométricos para transiciones.',
    category: 'overlays',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#10B981',
  },
  {
    id: 'pack-neon-glow',
    name: 'Fondos Neón y Gradientes Pro',
    description: 'Aurora boreal, cyber magenta, bosque místico y pizarra limpia en 16:9.',
    category: 'backgrounds',
    version: '1.0',
    isFree: true,
    itemCount: 4,
    previewColor: '#A855F7',
  },
];

export const BUILT_IN_ASSETS: ReadonlyArray<BuiltInAssetItem> = [
  // Core Creators (always installed)
  {
    id: 'stk-subscribe',
    name: 'Botón Suscribirse',
    category: 'stickers',
    description: 'Llamada a la acción clásica en rojo de alta legibilidad.',
    packId: 'core-creators',
    width: 520,
    height: 150,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 150"><rect x="10" y="15" width="500" height="120" rx="60" fill="#E11D48"/><polygon points="82,48 82,102 128,75" fill="#FFFFFF"/><text x="155" y="90" font-family="sans-serif" font-weight="800" font-size="44" fill="#FFFFFF">SUSCRIBIRSE</text></svg>`,
  },
  {
    id: 'stk-bell',
    name: 'Campanita de Notificación',
    category: 'stickers',
    description: 'Icono circular de campana para recordar activar avisos.',
    packId: 'core-creators',
    width: 240,
    height: 240,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><circle cx="120" cy="120" r="108" fill="#1E1B2E" stroke="#F59E0B" stroke-width="10"/><path d="M120 52c-28 0-48 22-48 52v34l-14 20h124l-14-20v-34c0-30-20-52-48-52z" fill="#FBBF24"/><circle cx="120" cy="176" r="14" fill="#FBBF24"/><path d="M52 80c6-16 14-26 24-32M188 80c-6-16-14-26-24-32" fill="none" stroke="#FDE68A" stroke-width="8" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-like',
    name: 'Botón Me Gusta',
    category: 'stickers',
    description: 'Pulgar arriba limpio dentro de una insignia azul.',
    packId: 'core-creators',
    width: 300,
    height: 120,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><rect x="8" y="10" width="284" height="100" rx="50" fill="#2563EB"/><path d="M74 52v40H56V52h18zm10 40h46c6 0 11-4 13-10l8-28c2-7-3-14-10-14h-28l4-16c1-6-3-12-10-12h-4L84 48v44z" fill="#FFFFFF"/><text x="166" y="73" font-family="sans-serif" font-weight="800" font-size="34" fill="#FFFFFF">LIKE</text></svg>`,
  },
  {
    id: 'stk-share',
    name: 'Compartir',
    category: 'stickers',
    description: 'Botón compacto con flecha para invitar a compartir.',
    packId: 'core-creators',
    width: 320,
    height: 110,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 110"><rect x="8" y="8" width="304" height="94" rx="47" fill="#0F172A" stroke="#14B8A6" stroke-width="6"/><path d="M84 32l32 23-32 23V63c-22 0-36 7-46 21 4-24 18-40 46-40V32z" fill="#14B8A6"/><text x="134" y="66" font-family="sans-serif" font-weight="700" font-size="28" fill="#F8FAFC">COMPARTIR</text></svg>`,
  },
  {
    id: 'stk-comment',
    name: 'Comenta aquí',
    category: 'stickers',
    description: 'Burbuja de comentario moderna.',
    packId: 'core-creators',
    width: 300,
    height: 120,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120"><path d="M26 14h248a18 18 0 0 1 18 18v52a18 18 0 0 1-18 18H98l-34 16v-16H26a18 18 0 0 1-18-18V32a18 18 0 0 1 18-18z" fill="#6D28D9"/><text x="150" y="68" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="30" fill="#FFFFFF">COMENTA</text></svg>`,
  },

  // Free pack: Arrows & UI
  {
    id: 'ico-arrow-right',
    name: 'Flecha destacada',
    category: 'icons',
    description: 'Flecha de dirección de alto contraste.',
    packId: 'pack-arrows-ui',
    width: 260,
    height: 140,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 140"><path d="M16 48h140V14l88 56-88 56V92H16z" fill="#0EA5E9" stroke="#FFFFFF" stroke-width="6" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'ico-check',
    name: 'Sello Verificado',
    category: 'icons',
    description: 'Confirmación visual en verde esmeralda.',
    packId: 'pack-arrows-ui',
    width: 220,
    height: 220,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><circle cx="110" cy="110" r="96" fill="#10B981"/><path d="M66 112l30 30 58-62" fill="none" stroke="#FFFFFF" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'ico-star',
    name: 'Estrella dorada',
    category: 'icons',
    description: 'Destaca valoraciones o momentos clave.',
    packId: 'pack-arrows-ui',
    width: 220,
    height: 220,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><polygon points="110,16 138,78 206,84 154,130 170,198 110,162 50,198 66,130 14,84 82,78" fill="#FBBF24" stroke="#FEF3C7" stroke-width="6" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'ico-alert',
    name: 'Indicador Atención',
    category: 'icons',
    description: 'Triángulo de aviso para notas importantes.',
    packId: 'pack-arrows-ui',
    width: 220,
    height: 200,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200"><polygon points="110,14 206,184 14,184" fill="#F59E0B" stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round"/><rect x="100" y="66" width="20" height="62" rx="10" fill="#111827"/><circle cx="110" cy="154" r="12" fill="#111827"/></svg>`,
  },

  // Free pack: Studio Backgrounds
  {
    id: 'bg-obsidian-glow',
    name: 'Estudio Violeta',
    category: 'backgrounds',
    description: 'Fondo oscuro elegante con halo violeta.',
    packId: 'pack-studio-bg',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><radialGradient id="g1" cx="72%" cy="28%" r="70%"><stop offset="0%" stop-color="#6D28D9"/><stop offset="55%" stop-color="#1E1433"/><stop offset="100%" stop-color="#09070F"/></radialGradient></defs><rect width="1280" height="720" fill="url(#g1)"/></svg>`,
  },
  {
    id: 'bg-ocean-slate',
    name: 'Horizonte Azul',
    category: 'backgrounds',
    description: 'Degradado limpio azul profundo y cian.',
    packId: 'pack-studio-bg',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0B132B"/><stop offset="52%" stop-color="#1C2541"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g2)"/></svg>`,
  },
  {
    id: 'bg-grid-tech',
    name: 'Cuadrícula Técnica',
    category: 'backgrounds',
    description: 'Ideal para gráficas, tutoriales y explicaciones.',
    packId: 'pack-studio-bg',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><pattern id="p" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M 64 0 L 0 0 0 64" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="1.5"/></pattern></defs><rect width="1280" height="720" fill="#0D1117"/><rect width="1280" height="720" fill="url(#p)"/></svg>`,
  },
  {
    id: 'bg-sunset-editorial',
    name: 'Ámbar Editorial',
    category: 'backgrounds',
    description: 'Fondo cálido para intros y reseñas.',
    packId: 'pack-studio-bg',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><linearGradient id="g4" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#1F1016"/><stop offset="50%" stop-color="#7C2D12"/><stop offset="100%" stop-color="#D97706"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g4)"/></svg>`,
  },

  // Free pack: Social Cards / Templates
  {
    id: 'tpl-lower-third',
    name: 'Rótulo Inferior',
    category: 'templates',
    description: 'Franja para presentar nombres o temas.',
    packId: 'pack-social-cards',
    width: 680,
    height: 150,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 150"><rect x="12" y="16" width="656" height="118" rx="18" fill="rgba(15,17,26,0.92)" stroke="#14B8A6" stroke-width="4"/><rect x="12" y="16" width="16" height="118" rx="8" fill="#14B8A6"/><text x="52" y="72" font-family="sans-serif" font-weight="800" font-size="34" fill="#FFFFFF">Nombre del Presentador</text><text x="52" y="108" font-family="sans-serif" font-weight="500" font-size="22" fill="#94A3B8">Rol o subtítulo informativo</text></svg>`,
  },
  {
    id: 'tpl-callout-tip',
    name: 'Tarjeta Consejo',
    category: 'templates',
    description: 'Bloque visual limpio para resaltar tips clave.',
    packId: 'pack-social-cards',
    width: 520,
    height: 160,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 160"><rect x="10" y="12" width="500" height="136" rx="22" fill="rgba(20,16,38,0.92)" stroke="#6D28D9" stroke-width="4"/><text x="40" y="64" font-family="sans-serif" font-weight="800" font-size="24" fill="#A78BFA">CONSEJO RÁPIDO</text><text x="40" y="106" font-family="sans-serif" font-weight="600" font-size="28" fill="#F8FAFC">Combina keyframes con curvas</text></svg>`,
  },
  {
    id: 'tpl-live-badge',
    name: 'Insignia Nuevo',
    category: 'templates',
    description: 'Sello limpio para destacar lanzamientos.',
    packId: 'pack-social-cards',
    width: 280,
    height: 100,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 100"><rect x="8" y="10" width="264" height="80" rx="40" fill="#14B8A6"/><text x="140" y="62" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="34" fill="#042F2E">NUEVO</text></svg>`,
  },

  // Free pack: Cinema Overlays
  {
    id: 'ov-cinemascope',
    name: 'Barras Cinemascope 2.35:1',
    category: 'overlays',
    description: 'Bandas negras cinematográficas superiores e inferiores.',
    packId: 'pack-cinema-overlays',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect x="0" y="0" width="1280" height="88" fill="#000000"/><rect x="0" y="632" width="1280" height="88" fill="#000000"/></svg>`,
  },
  {
    id: 'ov-rec-hud',
    name: 'Visor REC de Cámara',
    category: 'overlays',
    description: 'Indicador rojo de grabación con marco y batería.',
    packId: 'pack-cinema-overlays',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><g stroke="#FFFFFF" stroke-width="5" fill="none" opacity="0.88"><path d="M56 120V56h64M1160 56h64v64M56 600v64h64M1160 664h64v-64"/></g><circle cx="110" cy="108" r="14" fill="#EF4444"/><text x="138" y="119" font-family="monospace" font-weight="800" font-size="32" fill="#FFFFFF">REC</text><rect x="1116" y="90" width="66" height="32" rx="6" stroke="#FFFFFF" stroke-width="4" fill="none"/><rect x="1182" y="100" width="8" height="12" rx="2" fill="#FFFFFF"/><rect x="1124" y="98" width="42" height="16" rx="3" fill="#22C55E"/></svg>`,
  },
  {
    id: 'ov-focus-brackets',
    name: 'Esquinas de Enfoque',
    category: 'overlays',
    description: 'Retícula central minimalista para resaltar detalles.',
    packId: 'pack-cinema-overlays',
    width: 640,
    height: 640,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><g stroke="#FACC15" stroke-width="10" stroke-linecap="round" fill="none"><path d="M90 190V90h100M450 90h100v100M90 450v100h100M450 550h100V450"/><line x1="296" y1="320" x2="344" y2="320"/><line x1="320" y1="296" x2="320" y2="344"/></g></svg>`,
  },
  {
    id: 'ov-rule-thirds',
    name: 'Guía Regla de Tercios',
    category: 'overlays',
    description: 'Cuadrícula fotográfica semitransparente para encuadre.',
    packId: 'pack-cinema-overlays',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><g stroke="rgba(255,255,255,0.45)" stroke-width="3"><line x1="426" y1="0" x2="426" y2="720"/><line x1="853" y1="0" x2="853" y2="720"/><line x1="0" y1="240" x2="1280" y2="240"/><line x1="0" y1="480" x2="1280" y2="480"/></g></svg>`,
  },

  // Free pack: Gaming HUD
  {
    id: 'gam-live',
    name: 'Insignia EN DIRECTO',
    category: 'overlays',
    description: 'Badge vibrante para transmisiones y clips de stream.',
    packId: 'pack-gaming-hud',
    width: 340,
    height: 100,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 100"><rect x="8" y="10" width="324" height="80" rx="20" fill="#DC2626"/><circle cx="52" cy="50" r="14" fill="#FFFFFF"/><text x="82" y="61" font-family="sans-serif" font-weight="900" font-size="32" fill="#FFFFFF">EN DIRECTO</text></svg>`,
  },
  {
    id: 'gam-xp-bar',
    name: 'Barra de Progreso / XP',
    category: 'overlays',
    description: 'Barra estilizada de nivel o avance para tutoriales y gaming.',
    packId: 'pack-gaming-hud',
    width: 560,
    height: 96,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 96"><rect x="8" y="12" width="544" height="72" rx="36" fill="#0F172A" stroke="#8B5CF6" stroke-width="4"/><rect x="24" y="28" width="380" height="40" rx="20" fill="#8B5CF6"/><text x="48" y="56" font-family="sans-serif" font-weight="800" font-size="22" fill="#FFFFFF">XP +120</text></svg>`,
  },
  {
    id: 'gam-webcam-frame',
    name: 'Marco Webcam Neón',
    category: 'overlays',
    description: 'Borde limpio violeta y cian listo para tu cámara frontal.',
    packId: 'pack-gaming-hud',
    width: 640,
    height: 360,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="wf" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#A855F7"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient></defs><rect x="12" y="12" width="616" height="336" rx="26" fill="none" stroke="url(#wf)" stroke-width="14"/></svg>`,
  },
  {
    id: 'gam-gg-badge',
    name: 'Sello GG / Épico',
    category: 'overlays',
    description: 'Emblema compacto para rematar jugadas destacadas.',
    packId: 'pack-gaming-hud',
    width: 240,
    height: 120,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120"><rect x="8" y="10" width="224" height="100" rx="24" fill="#1E1B4B" stroke="#38BDF8" stroke-width="6"/><text x="120" y="76" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="52" fill="#38BDF8">GG</text></svg>`,
  },

  // Free pack: Kinetic Badges / Titles
  {
    id: 'kin-chapter',
    name: 'Separador Capítulo 01',
    category: 'templates',
    description: 'Título limpio para dividir tu vídeo en secciones.',
    packId: 'pack-kinetic-badges',
    width: 640,
    height: 180,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 180"><rect x="12" y="14" width="616" height="152" rx="22" fill="#131026" stroke="#EC4899" stroke-width="4"/><text x="48" y="68" font-family="sans-serif" font-weight="800" font-size="24" fill="#F472B6">CAPÍTULO 01</text><text x="48" y="122" font-family="sans-serif" font-weight="800" font-size="42" fill="#FFFFFF">Introducción al tema</text></svg>`,
  },
  {
    id: 'kin-step',
    name: 'Etiqueta Paso 01',
    category: 'templates',
    description: 'Bloque numerado para guías y tutoriales claros.',
    packId: 'pack-kinetic-badges',
    width: 420,
    height: 120,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 120"><rect x="8" y="10" width="404" height="100" rx="20" fill="#1E1B4B"/><rect x="24" y="26" width="68" height="68" rx="14" fill="#EC4899"/><text x="58" y="72" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="34" fill="#FFFFFF">01</text><text x="116" y="71" font-family="sans-serif" font-weight="800" font-size="32" fill="#FFFFFF">Primer paso</text></svg>`,
  },
  {
    id: 'kin-before-after',
    name: 'Insignia Antes / Después',
    category: 'templates',
    description: 'Píldora dual para comparativas visuales de edición.',
    packId: 'pack-kinetic-badges',
    width: 460,
    height: 100,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 100"><rect x="8" y="10" width="214" height="80" rx="16" fill="#334155"/><text x="115" y="60" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="28" fill="#E2E8F0">ANTES</text><rect x="238" y="10" width="214" height="80" rx="16" fill="#10B981"/><text x="345" y="60" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="28" fill="#042F2E">DESPUÉS</text></svg>`,
  },
  {
    id: 'kin-important',
    name: 'Aviso Destacado',
    category: 'templates',
    description: 'Franja de énfasis para advertencias o trucos clave.',
    packId: 'pack-kinetic-badges',
    width: 520,
    height: 110,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 110"><rect x="8" y="10" width="504" height="90" rx="18" fill="#451A03" stroke="#F59E0B" stroke-width="5"/><text x="260" y="66" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="30" fill="#FDE047">¡IMPORTANTE!</text></svg>`,
  },

  // Free pack: Podcast & Edu
  {
    id: 'pod-mic',
    name: 'Insignia Micrófono Estudio',
    category: 'templates',
    description: 'Etiqueta circular para podcasts, entrevistas y voz en off.',
    packId: 'pack-podcast-edu',
    width: 240,
    height: 240,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><circle cx="120" cy="120" r="108" fill="#0F172A" stroke="#3B82F6" stroke-width="10"/><rect x="92" y="54" width="56" height="92" rx="28" fill="#60A5FA"/><path d="M72 118c0 28 21 50 48 50s48-22 48-50M120 168v26M92 194h56" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'pod-quote',
    name: 'Tarjeta Cita Destacada',
    category: 'templates',
    description: 'Bloque elegante con acento lateral para frases memorables.',
    packId: 'pack-podcast-edu',
    width: 680,
    height: 190,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 190"><rect x="12" y="14" width="656" height="162" rx="22" fill="#0F172A" stroke="#3B82F6" stroke-width="4"/><rect x="34" y="42" width="10" height="106" rx="5" fill="#60A5FA"/><text x="66" y="92" font-family="sans-serif" font-style="italic" font-weight="700" font-size="30" fill="#F8FAFC">«La idea es que sea simple.»</text><text x="66" y="134" font-family="sans-serif" font-weight="600" font-size="22" fill="#93C5FD">— Invitado del episodio</text></svg>`,
  },
  {
    id: 'pod-timestamp',
    name: 'Sello de Minuto',
    category: 'templates',
    description: 'Marca temporal limpia para resúmenes o capítulos.',
    packId: 'pack-podcast-edu',
    width: 260,
    height: 100,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 100"><rect x="8" y="10" width="244" height="80" rx="40" fill="#1E3A8A" stroke="#93C5FD" stroke-width="4"/><text x="130" y="61" text-anchor="middle" font-family="monospace" font-weight="800" font-size="34" fill="#FFFFFF">02:45</text></svg>`,
  },
  {
    id: 'pod-faq',
    name: 'Bloque Pregunta',
    category: 'templates',
    description: 'Etiqueta llamativa para sesiones de preguntas y respuestas.',
    packId: 'pack-podcast-edu',
    width: 480,
    height: 120,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 120"><rect x="8" y="10" width="464" height="100" rx="22" fill="#1E293B" stroke="#60A5FA" stroke-width="4"/><circle cx="64" cy="60" r="28" fill="#3B82F6"/><text x="64" y="72" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="34" fill="#FFFFFF">?</text><text x="114" y="70" font-family="sans-serif" font-weight="800" font-size="30" fill="#FFFFFF">Pregunta del público</text></svg>`,
  },

  // Free pack: Transitions / Shapes
  {
    id: 'trn-diag-violet',
    name: 'Cortina Diagonal Violeta',
    category: 'overlays',
    description: 'Banda diagonal limpia para cubrir cortes entre escenas.',
    packId: 'pack-transitions-shapes',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><polygon points="0,0 760,0 520,720 0,720" fill="#6D28D9" opacity="0.9"/><polygon points="760,0 820,0 580,720 520,720" fill="#C4B5FD"/></svg>`,
  },
  {
    id: 'trn-cyan-slash',
    name: 'Barrido Cian Tecnológico',
    category: 'overlays',
    description: 'Franjas angulares rápidas ideales para reviews de tech.',
    packId: 'pack-transitions-shapes',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><polygon points="1020,0 1280,0 1280,720 760,720" fill="#0F172A" opacity="0.88"/><polygon points="980,0 1020,0 760,720 720,720" fill="#2DD4BF"/></svg>`,
  },
  {
    id: 'trn-gold-spark',
    name: 'Destello Dorado Minimal',
    category: 'overlays',
    description: 'Estrella vector brillante para acentuar transiciones.',
    packId: 'pack-transitions-shapes',
    width: 400,
    height: 400,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><path d="M200 20 L234 166 L380 200 L234 234 L200 380 L166 234 L20 200 L166 166 Z" fill="#FACC15"/><path d="M200 90 L218 182 L310 200 L218 218 L200 310 L182 218 L90 200 L182 182 Z" fill="#FEF9C3"/></svg>`,
  },
  {
    id: 'trn-geo-frame',
    name: 'Marco Geométrico Esmeralda',
    category: 'overlays',
    description: 'Encuadre vector moderno con esquinas finas.',
    packId: 'pack-transitions-shapes',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect x="44" y="44" width="1192" height="632" rx="28" fill="none" stroke="#10B981" stroke-width="10" opacity="0.85"/><rect x="64" y="64" width="1152" height="592" rx="18" fill="none" stroke="#6EE7B7" stroke-width="3" opacity="0.55"/></svg>`,
  },

  // Free pack: Neon Glow Backgrounds
  {
    id: 'bg-aurora',
    name: 'Aurora Boreal',
    category: 'backgrounds',
    description: 'Gradiente turquesa, azul e índigo de alto impacto.',
    packId: 'pack-neon-glow',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><radialGradient id="au1" cx="25%" cy="20%" r="65%"><stop offset="0%" stop-color="#14B8A6"/><stop offset="100%" stop-color="#050816" stop-opacity="0"/></radialGradient><radialGradient id="au2" cx="80%" cy="75%" r="65%"><stop offset="0%" stop-color="#6366F1"/><stop offset="100%" stop-color="#050816" stop-opacity="0"/></radialGradient></defs><rect width="1280" height="720" fill="#070A16"/><rect width="1280" height="720" fill="url(#au1)"/><rect width="1280" height="720" fill="url(#au2)"/></svg>`,
  },
  {
    id: 'bg-cyber-magenta',
    name: 'Cyber Magenta',
    category: 'backgrounds',
    description: 'Ambiente neón púrpura y rosa para intros dinámicas.',
    packId: 'pack-neon-glow',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><linearGradient id="cm1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#140821"/><stop offset="50%" stop-color="#581C87"/><stop offset="100%" stop-color="#DB2777"/></linearGradient></defs><rect width="1280" height="720" fill="url(#cm1)"/></svg>`,
  },
  {
    id: 'bg-forest-mist',
    name: 'Bosque Místico',
    category: 'backgrounds',
    description: 'Fondo verde esmeralda profundo y sereno.',
    packId: 'pack-neon-glow',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><radialGradient id="fm1" cx="70%" cy="30%" r="75%"><stop offset="0%" stop-color="#059669"/><stop offset="55%" stop-color="#0B221B"/><stop offset="100%" stop-color="#040A08"/></radialGradient></defs><rect width="1280" height="720" fill="url(#fm1)"/></svg>`,
  },
  {
    id: 'bg-minimal-slate',
    name: 'Pizarra Minimal Pro',
    category: 'backgrounds',
    description: 'Fondo neutro de estudio con suave brillo superior.',
    packId: 'pack-neon-glow',
    width: 1280,
    height: 720,
    svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><radialGradient id="ms1" cx="50%" cy="0%" r="85%"><stop offset="0%" stop-color="#334155"/><stop offset="65%" stop-color="#0F172A"/><stop offset="100%" stop-color="#020617"/></radialGradient></defs><rect width="1280" height="720" fill="url(#ms1)"/></svg>`,
  },
];

export function loadInstalledAssetPacks(): string[] {
  try {
    const raw = window.localStorage.getItem(INSTALLED_PACKS_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    const base = ASSET_PACKS.filter((p) => p.builtIn).map((p) => p.id);
    return Array.from(new Set([...base, ...parsed]));
  } catch {
    return ASSET_PACKS.filter((p) => p.builtIn).map((p) => p.id);
  }
}

export function saveInstalledAssetPacks(packIds: ReadonlyArray<string>): void {
  try {
    window.localStorage.setItem(INSTALLED_PACKS_KEY, JSON.stringify(Array.from(new Set(packIds))));
  } catch {
    // Ignore quota errors
  }
}

export function svgToDataUrl(svgMarkup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}

/** Converts an inline SVG asset into a real File object that imports cleanly into project media. */
export function svgAssetToFile(asset: BuiltInAssetItem): File {
  const blob = new Blob([asset.svgMarkup], { type: 'image/svg+xml' });
  const safeName = asset.id.replace(/[^a-z0-9-_]/gi, '_');
  return new File([blob], `${safeName}.svg`, { type: 'image/svg+xml' });
}
