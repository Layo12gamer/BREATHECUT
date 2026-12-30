import type { EffectDefinition, IEffectsEngine } from '../../types/engines';

export type EffectCategoryId =
  | 'color'
  | 'filters'
  | 'camera'
  | 'vhs'
  | 'glitch'
  | 'blur'
  | 'distortion'
  | 'visual'
  | 'transform'
  | 'mask'
  | 'transition'
  | 'audio';

export interface EffectParamSchema {
  readonly key: string;
  readonly label: string;
  readonly type: 'range' | 'select' | 'color' | 'boolean' | 'text';
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly unit?: string;
  readonly defaultValue: number | string | boolean;
  readonly options?: ReadonlyArray<{ label: string; value: string }>;
  readonly animatable?: boolean;
}

export type EffectTargetType =
  | 'video'
  | 'image'
  | 'text'
  | 'shape'
  | 'caption'
  | 'audio'
  | 'background'
  | 'visualizer'
  | 'adjustment'
  | 'particle'
  | 'composition';

export interface CatalogEffectItem {
  readonly id: string;
  readonly name: string;
  readonly category: EffectCategoryId;
  readonly subcategory?: string;
  readonly description: string;
  readonly implemented: boolean;
  readonly kind: 'effect' | 'transition';
  readonly targetTypes: ReadonlyArray<EffectTargetType>;
  readonly params: ReadonlyArray<EffectParamSchema>;
  readonly supportsMask?: boolean;
  readonly supportsGlobal?: boolean;
  readonly demoHint?: string;
}

export const EFFECT_CATEGORIES: ReadonlyArray<{ id: EffectCategoryId; label: string }> = [
  { id: 'color', label: 'Color y LUTs' },
  { id: 'camera', label: 'Cámara y lentes' },
  { id: 'vhs', label: 'VHS, retro y nocturna' },
  { id: 'glitch', label: 'Glitch y digital' },
  { id: 'blur', label: 'Desenfoques' },
  { id: 'filters', label: 'Filtros y estilos' },
  { id: 'distortion', label: 'Viñeta y distorsión' },
  { id: 'visual', label: 'Luz, glow, contorno y croma' },
  { id: 'transform', label: 'Transformaciones' },
  { id: 'mask', label: 'Máscaras rápidas' },
  { id: 'transition', label: 'Transiciones' },
  { id: 'audio', label: 'Efectos de audio' },
];

export const FILTER_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  group: string;
  css: string;
  tintColor?: string;
  tintAlpha?: number;
}> = [
  { id: 'cinematic', label: 'Cinematográfico', group: 'Cinematográficos', css: 'contrast(1.18) saturate(0.92) brightness(0.96)', tintColor: '#1E3A5F', tintAlpha: 0.14 },
  { id: 'vintage', label: 'Vintage cálido', group: 'Vintage', css: 'sepia(0.38) contrast(0.96) brightness(1.03) saturate(0.85)', tintColor: '#8B5A2B', tintAlpha: 0.1 },
  { id: 'analog', label: 'Analógico 35mm', group: 'Analógicos', css: 'contrast(1.08) brightness(1.04) saturate(0.88) sepia(0.18)', tintColor: '#2B213A', tintAlpha: 0.1 },
  { id: 'bw-noir', label: 'Blanco y negro Noir', group: 'Blanco y negro', css: 'grayscale(1) contrast(1.42) brightness(0.94)' },
  { id: 'retro', label: 'Retro VHS', group: 'Retro', css: 'contrast(1.12) saturate(1.28) hue-rotate(-10deg) sepia(0.14)' },
  { id: 'cool', label: 'Frío nórdico', group: 'Fríos', css: 'contrast(1.06) saturate(0.84) brightness(1.02) hue-rotate(8deg)', tintColor: '#0EA5E9', tintAlpha: 0.15 },
  { id: 'warm', label: 'Cálido dorado', group: 'Cálidos', css: 'contrast(1.05) saturate(1.18) sepia(0.22)', tintColor: '#F59E0B', tintAlpha: 0.12 },
  { id: 'dramatic', label: 'Dramático alto contraste', group: 'Dramáticos', css: 'contrast(1.38) saturate(0.75) brightness(0.92)' },
  { id: 'creative', label: 'Creativo neón', group: 'Creativos', css: 'contrast(1.25) saturate(1.65) hue-rotate(22deg)', tintColor: '#A855F7', tintAlpha: 0.14 },
];

export const EFFECTS_CATALOG: ReadonlyArray<CatalogEffectItem> = [
  // ===== COLOR Y CORRECCIÓN =====
  {
    id: 'brightness',
    name: 'Brillo',
    category: 'color',
    description: 'Ajusta la luminosidad general del elemento.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape', 'caption'],
    params: [{ key: 'amount', label: 'Intensidad', type: 'range', min: 0.2, max: 2.2, step: 0.02, defaultValue: 1.15, animatable: true }],
  },
  {
    id: 'contrast',
    name: 'Contraste',
    category: 'color',
    description: 'Incrementa o reduce la separación entre luces y sombras.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape', 'caption'],
    params: [{ key: 'amount', label: 'Contraste', type: 'range', min: 0.2, max: 2.4, step: 0.02, defaultValue: 1.25, animatable: true }],
  },
  {
    id: 'saturation',
    name: 'Saturación',
    category: 'color',
    description: 'Controla la intensidad cromática.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'shape'],
    params: [{ key: 'amount', label: 'Saturación', type: 'range', min: 0, max: 2.5, step: 0.02, defaultValue: 1.3, animatable: true }],
  },
  {
    id: 'exposure',
    name: 'Exposición',
    category: 'color',
    description: 'Ajuste en pasos EV multiplicativo sobre la luminancia.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [{ key: 'ev', label: 'EV', type: 'range', min: -2, max: 2, step: 0.05, defaultValue: 0.25, animatable: true }],
  },
  {
    id: 'gamma',
    name: 'Gamma',
    category: 'color',
    description: 'Curva de medios tonos no destructiva.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [{ key: 'gamma', label: 'Gamma', type: 'range', min: 0.4, max: 2.4, step: 0.02, defaultValue: 1.0, animatable: true }],
  },
  {
    id: 'shadows-highlights',
    name: 'Sombras e iluminaciones',
    category: 'color',
    description: 'Ajuste selectivo de zonas oscuras y claras.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [
      { key: 'shadows', label: 'Sombras', type: 'range', min: -1, max: 1, step: 0.02, defaultValue: 0, animatable: true },
      { key: 'highlights', label: 'Iluminaciones', type: 'range', min: -1, max: 1, step: 0.02, defaultValue: 0, animatable: true },
    ],
  },
  {
    id: 'color-balance',
    name: 'Balance de color y tinte',
    category: 'color',
    description: 'Mezcla canales RGB y tinte general con intensidad configurable.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [
      { key: 'red', label: 'Rojo', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: 0 },
      { key: 'green', label: 'Verde', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: 0 },
      { key: 'blue', label: 'Azul', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: 0 },
      { key: 'tintColor', label: 'Color tinte', type: 'color', defaultValue: '#38BDF8' },
      { key: 'tintAmount', label: 'Intensidad tinte', type: 'range', min: 0, max: 0.6, step: 0.02, defaultValue: 0 },
    ],
  },
  {
    id: 'temperature',
    name: 'Temperatura y matiz',
    category: 'color',
    description: 'Desplaza tonos hacia cálido/frío y rota el matiz cromático.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [
      { key: 'shift', label: 'Matiz', type: 'range', min: -180, max: 180, step: 1, unit: '°', defaultValue: 12, animatable: true },
      { key: 'warmth', label: 'Cálido / Frío', type: 'range', min: -1, max: 1, step: 0.02, defaultValue: 0 },
    ],
  },
  {
    id: 'grayscale',
    name: 'Blanco y negro',
    category: 'color',
    description: 'Convierte la imagen a escala de grises.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [{ key: 'amount', label: 'Mezcla', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 1, animatable: true }],
  },
  {
    id: 'sepia',
    name: 'Sepia',
    category: 'color',
    description: 'Aplica una tonalidad cálida clásica.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [{ key: 'amount', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.75, animatable: true }],
  },
  {
    id: 'invert',
    name: 'Invertir color',
    category: 'color',
    description: 'Invierte los valores cromáticos.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'shape'],
    params: [{ key: 'amount', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 1 }],
  },

  // ===== FILTROS =====
  {
    id: 'filter-preset',
    name: 'Filtro de estilo',
    category: 'filters',
    description: 'Biblioteca de filtros cinematográficos, vintage, retro, fríos, cálidos y creativos.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [
      {
        key: 'preset',
        label: 'Estilo',
        type: 'select',
        defaultValue: 'cinematic',
        options: FILTER_PRESETS.map((p) => ({ label: `${p.group} — ${p.label}`, value: p.id })),
      },
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.85, animatable: true },
    ],
  },

  // ===== CÁMARA Y LENTES =====
  {
    id: 'camera-shake',
    name: 'Temblor de cámara (Shake / Handheld)',
    category: 'camera',
    description: 'Simula cámara en mano, impacto o vibración dinámica sincrónica.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    demoHint: 'Aplica desplazamiento y rotación orgánica continua sin alterar tus keyframes.',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'adjustment', 'composition', 'visualizer'],
    params: [
      {
        key: 'style',
        label: 'Modo',
        type: 'select',
        defaultValue: 'handheld',
        options: [
          { label: 'Cámara en mano', value: 'handheld' },
          { label: 'Impacto rápido', value: 'impact' },
          { label: 'Cinematográfico suave', value: 'cinematic' },
          { label: 'Terremoto intenso', value: 'earthquake' },
        ],
      },
      { key: 'amplitude', label: 'Amplitud', type: 'range', min: 1, max: 60, step: 1, unit: 'px', defaultValue: 14, animatable: true },
      { key: 'frequency', label: 'Frecuencia', type: 'range', min: 0.5, max: 18, step: 0.5, unit: 'Hz', defaultValue: 4.5, animatable: true },
      { key: 'rotation', label: 'Giro máx.', type: 'range', min: 0, max: 12, step: 0.5, unit: '°', defaultValue: 2 },
    ],
  },
  {
    id: 'lens-flare',
    name: 'Reflejo de lente (Lens Flare)',
    category: 'camera',
    description: 'Destellos ópticos anamórficos y halos de luz en cámara.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#FBBF24' },
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0, max: 1.5, step: 0.05, defaultValue: 0.7, animatable: true },
      { key: 'x', label: 'Origen X', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: -0.25 },
      { key: 'y', label: 'Origen Y', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: -0.25 },
      { key: 'anamorphic', label: 'Estela horizontal', type: 'boolean', defaultValue: true },
    ],
  },
  {
    id: 'lens-distortion',
    name: 'Distorsión de lente (Ojo de pez / Barril)',
    category: 'camera',
    description: 'Simula gran angular extremo o cojín óptico.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'strength', label: 'Curvatura', type: 'range', min: -0.8, max: 0.8, step: 0.02, defaultValue: 0.3, animatable: true },
    ],
  },

  // ===== VHS, CÁMARA ANTIGUA Y VISIÓN NOCTURNA =====
  {
    id: 'vhs-tape',
    name: 'VHS y cinta analógica',
    category: 'vhs',
    description: 'Tracking, scanlines, aberración RGB, ruido analógico e interfaz REC opcional.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    demoHint: 'Recrea vídeo analógico con líneas de seguimiento, parpadeo y texto de cámara editable.',
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0.1, max: 1, step: 0.02, defaultValue: 0.7, animatable: true },
      { key: 'noise', label: 'Ruido / Grano', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.35 },
      { key: 'tracking', label: 'Distorsión Tracking', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.45, animatable: true },
      { key: 'scanlines', label: 'Scanlines', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.4 },
      { key: 'chromaShift', label: 'Desfase RGB', type: 'range', min: 0, max: 18, step: 1, unit: 'px', defaultValue: 5 },
      { key: 'showHud', label: 'Mostrar HUD cámara (REC)', type: 'boolean', defaultValue: true },
      { key: 'hudText', label: 'Texto cámara', type: 'text', defaultValue: 'PLAY ►  1998-08-24' },
      { key: 'hudColor', label: 'Color HUD', type: 'color', defaultValue: '#F8FAFC' },
      { key: 'showBattery', label: 'Indicador batería', type: 'boolean', defaultValue: true },
    ],
  },
  {
    id: 'vintage-film',
    name: 'Cámara antigua (Película 8mm)',
    category: 'vhs',
    description: 'Película envejecida con rayaduras verticales, polvo, parpadeo, sepia y viñeta.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'sepia', label: 'Tinte cálido / Sepia', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.65, animatable: true },
      { key: 'scratches', label: 'Rayaduras y polvo', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.55 },
      { key: 'flicker', label: 'Parpadeo de lámpara', type: 'range', min: 0, max: 0.5, step: 0.02, defaultValue: 0.16 },
      { key: 'vignette', label: 'Viñeta antigua', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.6 },
      { key: 'jitter', label: 'Inestabilidad cuadro', type: 'range', min: 0, max: 12, step: 0.5, unit: 'px', defaultValue: 2.5 },
    ],
  },
  {
    id: 'night-vision',
    name: 'Visión nocturna',
    category: 'vhs',
    description: 'Amplificación verde/fósforo con grano, scanlines, viñeta e interfaz óptica.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'tintColor', label: 'Color fósforo', type: 'color', defaultValue: '#22C55E' },
      { key: 'intensity', label: 'Amplificación', type: 'range', min: 0.2, max: 2, step: 0.05, defaultValue: 1.25, animatable: true },
      { key: 'noise', label: 'Ruido térmico', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.4 },
      { key: 'scanlines', label: 'Líneas de barrido', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.45 },
      { key: 'showHud', label: 'Retícula e indicadores', type: 'boolean', defaultValue: true },
    ],
  },

  // ===== GLITCH Y DISTORSIÓN DIGITAL =====
  {
    id: 'digital-glitch',
    name: 'Glitch digital / Fragmentación',
    category: 'glitch',
    description: 'Desplazamiento horizontal de bloques, RGB Split e interferencia sincronizable.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'visualizer', 'adjustment', 'composition'],
    params: [
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0.05, max: 1, step: 0.02, defaultValue: 0.55, animatable: true },
      { key: 'speed', label: 'Frecuencia', type: 'range', min: 1, max: 30, step: 1, defaultValue: 12 },
      { key: 'blocks', label: 'Bloques / Slices', type: 'range', min: 2, max: 24, step: 1, defaultValue: 8 },
      { key: 'rgbSplit', label: 'Separación RGB', type: 'range', min: 0, max: 24, step: 1, unit: 'px', defaultValue: 8 },
    ],
  },
  {
    id: 'wave-distortion',
    name: 'Ondulación / Wave Warp',
    category: 'distortion',
    description: 'Ondas fluidas horizontales o verticales animadas en el tiempo.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'amplitude', label: 'Amplitud', type: 'range', min: 1, max: 40, step: 1, unit: 'px', defaultValue: 10, animatable: true },
      { key: 'frequency', label: 'Ondas', type: 'range', min: 1, max: 16, step: 0.5, defaultValue: 4 },
      { key: 'speed', label: 'Velocidad', type: 'range', min: 0, max: 10, step: 0.2, defaultValue: 3 },
    ],
  },
  {
    id: 'mosaic-tiles',
    name: 'Mosaico / Kaleido Grid',
    category: 'distortion',
    description: 'Replica el contenido en una cuadrícula de mosaico simétrico.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'tiles', label: 'Subdivisiones', type: 'range', min: 2, max: 6, step: 1, defaultValue: 2 },
    ],
  },

  // ===== DESENFOQUES AMPLIADOS =====
  {
    id: 'blur',
    name: 'Desenfoque gaussiano',
    category: 'blur',
    description: 'Suaviza el elemento con radio configurable.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'text', 'shape', 'caption', 'background', 'visualizer', 'adjustment', 'particle', 'composition'],
    params: [{ key: 'radius', label: 'Radio', type: 'range', min: 0, max: 32, step: 0.5, unit: 'px', defaultValue: 6, animatable: true }],
  },
  {
    id: 'directional-blur',
    name: 'Desenfoque direccional / Motion Blur',
    category: 'blur',
    description: 'Estela de movimiento óptica en el ángulo seleccionado.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'distance', label: 'Longitud', type: 'range', min: 2, max: 48, step: 1, unit: 'px', defaultValue: 16, animatable: true },
      { key: 'angle', label: 'Ángulo', type: 'range', min: 0, max: 360, step: 5, unit: '°', defaultValue: 0 },
    ],
  },
  {
    id: 'radial-zoom-blur',
    name: 'Desenfoque radial / Zoom Blur',
    category: 'blur',
    description: 'Rayos de velocidad desde el centro hacia los bordes.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'strength', label: 'Intensidad', type: 'range', min: 0.05, max: 1, step: 0.02, defaultValue: 0.45, animatable: true },
      { key: 'mode', label: 'Tipo', type: 'select', defaultValue: 'zoom', options: [{ label: 'Zoom hacia centro', value: 'zoom' }, { label: 'Giro radial', value: 'spin' }] },
    ],
  },
  {
    id: 'tilt-shift',
    name: 'Tilt-Shift / Profundidad de campo',
    category: 'blur',
    description: 'Mantiene nítida una franja focal y desenfoca el resto como maqueta o lente.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'focusY', label: 'Posición enfoque', type: 'range', min: 0.1, max: 0.9, step: 0.02, defaultValue: 0.5, animatable: true },
      { key: 'bandHeight', label: 'Amplitud nítida', type: 'range', min: 0.1, max: 0.6, step: 0.02, defaultValue: 0.28 },
      { key: 'blur', label: 'Desenfoque', type: 'range', min: 2, max: 28, step: 1, unit: 'px', defaultValue: 12 },
    ],
  },
  {
    id: 'sharpen',
    name: 'Enfoque / Nitidez',
    category: 'filters',
    description: 'Realza el detalle y microcontraste del elemento.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [{ key: 'amount', label: 'Nitidez', type: 'range', min: 0, max: 1.5, step: 0.05, defaultValue: 0.55, animatable: true }],
  },
  {
    id: 'duotone',
    name: 'Duotono artístico',
    category: 'filters',
    description: 'Mapea luces y sombras a dos colores personalizables.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'shadowColor', label: 'Sombras', type: 'color', defaultValue: '#1E1B4B' },
      { key: 'highlightColor', label: 'Luces', type: 'color', defaultValue: '#8ACE00' },
      { key: 'mix', label: 'Mezcla', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.85, animatable: true },
    ],
  },
  {
    id: 'light-leak',
    name: 'Fuga de luz cálida',
    category: 'visual',
    description: 'Destello cinematográfico lateral con mezcla aditiva.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#F97316' },
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.45, animatable: true },
      { key: 'angle', label: 'Posición', type: 'range', min: 0, max: 360, step: 5, unit: '°', defaultValue: 35 },
    ],
  },
  {
    id: 'bloom',
    name: 'Bloom cinematográfico',
    category: 'visual',
    description: 'Halo luminoso suave sobre altas luces y colores brillantes.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'text', 'shape', 'visualizer', 'particle', 'adjustment', 'composition'],
    params: [
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0, max: 1.5, step: 0.05, defaultValue: 0.55, animatable: true },
      { key: 'radius', label: 'Radio', type: 'range', min: 4, max: 48, step: 2, unit: 'px', defaultValue: 18 },
    ],
  },

  // ===== VIÑETA Y DISTORSIÓN =====
  {
    id: 'vignette',
    name: 'Viñeta avanzada',
    category: 'distortion',
    description: 'Viñeta circular, ovalada, rectangular, cinematográfica o invertida.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [
      {
        key: 'style',
        label: 'Estilo',
        type: 'select',
        defaultValue: 'circular',
        options: [
          { label: 'Circular', value: 'circular' },
          { label: 'Ovalada', value: 'oval' },
          { label: 'Rectangular', value: 'rectangular' },
          { label: 'Cinematográfica', value: 'cinematic' },
          { label: 'Suave', value: 'soft' },
          { label: 'Intensa', value: 'intense' },
        ],
      },
      { key: 'strength', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.55, animatable: true },
      { key: 'radius', label: 'Radio', type: 'range', min: 0.15, max: 1, step: 0.02, defaultValue: 0.55 },
      { key: 'softness', label: 'Suavidad', type: 'range', min: 0.05, max: 1, step: 0.02, defaultValue: 0.55 },
      { key: 'roundness', label: 'Redondez', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.8 },
      { key: 'offsetX', label: 'Centro X', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: 0 },
      { key: 'offsetY', label: 'Centro Y', type: 'range', min: -0.5, max: 0.5, step: 0.02, defaultValue: 0 },
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#000000' },
      { key: 'invert', label: 'Invertir', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'chromatic-aberration',
    name: 'Aberración cromática (RGB)',
    category: 'glitch',
    description: 'Separa los canales rojo y azul para estética musical, gaming o VHS.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'text', 'shape', 'visualizer', 'adjustment', 'composition'],
    params: [
      { key: 'offsetPx', label: 'Desplazamiento', type: 'range', min: 1, max: 28, step: 1, unit: 'px', defaultValue: 6, animatable: true },
      { key: 'angle', label: 'Ángulo', type: 'range', min: 0, max: 360, step: 5, unit: '°', defaultValue: 0 },
    ],
  },
  {
    id: 'pixelate',
    name: 'Pixelado retro',
    category: 'glitch',
    description: 'Reduce la resolución a bloques nítidos de estilo retro/arcade.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [{ key: 'size', label: 'Tamaño de bloque', type: 'range', min: 2, max: 48, step: 1, unit: 'px', defaultValue: 10, animatable: true }],
  },
  {
    id: 'posterize',
    name: 'Posterización pop',
    category: 'color',
    description: 'Cuantiza los niveles de color para look de cómic o póster.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    supportsMask: true,
    targetTypes: ['video', 'image', 'background', 'adjustment', 'composition'],
    params: [{ key: 'levels', label: 'Niveles', type: 'range', min: 2, max: 16, step: 1, defaultValue: 5 }],
  },
  {
    id: 'scanlines',
    name: 'Líneas CRT / Scanlines',
    category: 'vhs',
    description: 'Superposición animada de líneas de monitor retro o gaming.',
    implemented: true,
    kind: 'effect',
    supportsGlobal: true,
    targetTypes: ['video', 'image', 'background', 'visualizer', 'adjustment', 'composition'],
    params: [
      { key: 'opacity', label: 'Opacidad', type: 'range', min: 0.05, max: 0.75, step: 0.02, defaultValue: 0.28 },
      { key: 'spacing', label: 'Separación', type: 'range', min: 3, max: 16, step: 1, unit: 'px', defaultValue: 6 },
    ],
  },

  // ===== EFECTOS VISUALES: OUTLINE, CHROMA KEY, SOMBRA, GLOW =====
  {
    id: 'outline',
    name: 'Contorno (Outline)',
    category: 'visual',
    description: 'Modo A: marco completo. Modo B: silueta real por canal alfa (PNG transparente).',
    implemented: true,
    kind: 'effect',
    targetTypes: ['image', 'video', 'text', 'shape'],
    params: [
      {
        key: 'mode',
        label: 'Modo',
        type: 'select',
        defaultValue: 'alpha',
        options: [
          { label: 'B — Silueta visible (Alfa)', value: 'alpha' },
          { label: 'A — Imagen completa (Borde)', value: 'full' },
        ],
      },
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#FFFFFF' },
      { key: 'thickness', label: 'Grosor', type: 'range', min: 1, max: 32, step: 1, unit: 'px', defaultValue: 6, animatable: true },
      { key: 'softness', label: 'Suavidad', type: 'range', min: 0, max: 16, step: 0.5, unit: 'px', defaultValue: 0 },
      { key: 'opacity', label: 'Opacidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 1 },
      {
        key: 'position',
        label: 'Posición',
        type: 'select',
        defaultValue: 'outside',
        options: [
          { label: 'Exterior', value: 'outside' },
          { label: 'Centrado', value: 'center' },
          { label: 'Interior', value: 'inside' },
        ],
      },
      {
        key: 'quality',
        label: 'Calidad',
        type: 'select',
        defaultValue: 'balanced',
        options: [
          { label: 'Rápida (8 muestras)', value: 'fast' },
          { label: 'Equilibrada (12)', value: 'balanced' },
          { label: 'Alta (16 muestras)', value: 'high' },
        ],
      },
    ],
  },
  {
    id: 'chroma-key',
    name: 'Chroma Key (Fondo verde/azul)',
    category: 'visual',
    description: 'Elimina fondos por color con tolerancia, suavizado y descontaminación de bordes.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [
      { key: 'color', label: 'Color clave', type: 'color', defaultValue: '#00FF00' },
      { key: 'tolerance', label: 'Tolerancia', type: 'range', min: 0.01, max: 0.85, step: 0.01, defaultValue: 0.28 },
      { key: 'smoothness', label: 'Suavizado', type: 'range', min: 0, max: 0.35, step: 0.01, defaultValue: 0.08 },
      { key: 'spill', label: 'Reducción derrame', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.4 },
      { key: 'invert', label: 'Invertir máscara', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'drop-shadow',
    name: 'Sombra paralela',
    category: 'visual',
    description: 'Sombra proyectada con color, distancia, ángulo, desenfoque y extensión.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape', 'caption'],
    params: [
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#000000' },
      { key: 'opacity', label: 'Opacidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.65, animatable: true },
      { key: 'distance', label: 'Distancia', type: 'range', min: 0, max: 80, step: 1, unit: 'px', defaultValue: 16 },
      { key: 'angle', label: 'Ángulo', type: 'range', min: -180, max: 180, step: 1, unit: '°', defaultValue: 135 },
      { key: 'blur', label: 'Desenfoque', type: 'range', min: 0, max: 60, step: 1, unit: 'px', defaultValue: 20 },
    ],
  },
  {
    id: 'glow',
    name: 'Resplandor (Glow)',
    category: 'visual',
    description: 'Glow multicapa configurable alrededor del elemento o su silueta.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape', 'caption'],
    params: [
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#38BDF8' },
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0, max: 2, step: 0.05, defaultValue: 1, animatable: true },
      { key: 'radius', label: 'Radio', type: 'range', min: 2, max: 64, step: 1, unit: 'px', defaultValue: 22 },
      { key: 'opacity', label: 'Opacidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.85 },
      { key: 'layers', label: 'Capas', type: 'range', min: 1, max: 3, step: 1, defaultValue: 2 },
    ],
  },
  {
    id: 'film-grain',
    name: 'Grano de película',
    category: 'visual',
    description: 'Textura orgánica animada de cine analógico con intensidad ajustable.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'background'],
    params: [
      { key: 'amount', label: 'Intensidad', type: 'range', min: 0.02, max: 0.65, step: 0.02, defaultValue: 0.18, animatable: true },
      { key: 'size', label: 'Tamaño de grano', type: 'range', min: 1, max: 4, step: 0.5, unit: 'px', defaultValue: 1.5 },
    ],
  },

  // ===== TRANSFORMACIONES =====
  {
    id: 'flip-h',
    name: 'Voltear horizontal',
    category: 'transform',
    description: 'Invierte el clip en el eje horizontal.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },
  {
    id: 'flip-v',
    name: 'Voltear vertical',
    category: 'transform',
    description: 'Invierte el clip en el eje vertical.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },

  // ===== MÁSCARAS =====
  {
    id: 'circle-mask',
    name: 'Máscara circular',
    category: 'mask',
    description: 'Recorta el contenido en un círculo centrado.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'shape'],
    params: [{ key: 'size', label: 'Tamaño', type: 'range', min: 0.2, max: 1, step: 0.02, defaultValue: 0.8 }],
  },
  {
    id: 'rounded-mask',
    name: 'Máscara redondeada',
    category: 'mask',
    description: 'Recorta el clip con esquinas redondeadas.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'shape'],
    params: [{ key: 'radius', label: 'Radio', type: 'range', min: 0, max: 240, step: 4, unit: 'px', defaultValue: 48 }],
  },
  {
    id: 'bezier-mask',
    name: 'Máscara vectorial libre',
    category: 'mask',
    description: 'Trazado por nodos Bézier. Pendiente de editor de rutas.',
    implemented: false,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [],
  },

  // ===== TRANSICIONES 2.0.5 (12 Categorías personalizables) =====
  {
    id: 'cross-dissolve',
    name: 'Fundido suave',
    category: 'transition',
    subcategory: 'Cinemáticas',
    description: 'Transición progresiva de opacidad al entrar o salir.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'caption', 'composition'],
    params: [],
  },
  {
    id: 'fade-black',
    name: 'Fundido a negro',
    category: 'transition',
    subcategory: 'Cinemáticas',
    description: 'Fundido gradual pasando por negro.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'color', label: 'Color de paso', type: 'color', defaultValue: '#000000' }],
  },
  {
    id: 'fade-white',
    name: 'Fundido a blanco',
    category: 'transition',
    subcategory: 'Luz y destellos',
    description: 'Fundido gradual pasando por blanco luminoso.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'color', label: 'Color de destello', type: 'color', defaultValue: '#FFFFFF' }],
  },
  {
    id: 'cinema-bars',
    name: 'Apertura cinematográfica',
    category: 'transition',
    subcategory: 'Cinemáticas',
    description: 'Barras horizontales anamórficas que se abren o cierran sobre la toma.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'composition'],
    params: [{ key: 'color', label: 'Color barras', type: 'color', defaultValue: '#000000' }],
  },
  {
    id: 'slide-left',
    name: 'Deslizamiento direccional',
    category: 'transition',
    subcategory: 'Desplazamiento y movimiento',
    description: 'Desplaza el elemento desde izquierda, derecha, arriba o abajo.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [],
  },
  {
    id: 'push-slide',
    name: 'Empuje rápido (Whip Pan)',
    category: 'transition',
    subcategory: 'Desplazamiento y movimiento',
    description: 'Movimiento lateral o vertical enérgico con desenfoque de barrido.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'visualizer', 'composition'],
    params: [{ key: 'blurPx', label: 'Desenfoque barrido', type: 'range', min: 0, max: 32, step: 1, unit: 'px', defaultValue: 14 }],
  },
  {
    id: 'zoom-in',
    name: 'Acercamiento (Zoom In)',
    category: 'transition',
    subcategory: 'Zoom y cámara',
    description: 'Escala progresivamente el elemento hacia el punto de origen.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'scale', label: 'Escala inicial', type: 'range', min: 0.1, max: 2, step: 0.05, defaultValue: 0.65 }],
  },
  {
    id: 'zoom-out',
    name: 'Alejamiento (Zoom Out)',
    category: 'transition',
    subcategory: 'Zoom y cámara',
    description: 'Reduce desde un primer plano hasta el encuadre final.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'visualizer', 'composition'],
    params: [{ key: 'scale', label: 'Zoom origen', type: 'range', min: 1.1, max: 3, step: 0.05, defaultValue: 1.65 }],
  },
  {
    id: 'spiral-zoom',
    name: 'Zoom Espiral Dinámico',
    category: 'transition',
    subcategory: 'Zoom y cámara',
    description: 'Combina acercamiento de cámara con giro progresivo.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'rotationDeg', label: 'Giro máximo', type: 'range', min: 15, max: 360, step: 5, unit: '°', defaultValue: 120 }],
  },
  {
    id: 'spin-in',
    name: 'Rotación dinámica',
    category: 'transition',
    subcategory: 'Transiciones creativas',
    description: 'Giro suave con desvanecimiento hacia su ángulo final.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'rotationDeg', label: 'Ángulo', type: 'range', min: 15, max: 360, step: 5, unit: '°', defaultValue: 90 }],
  },
  {
    id: 'blur-dissolve',
    name: 'Fundido desenfocado',
    category: 'transition',
    subcategory: 'Desenfoque',
    description: 'Combina desenfoque óptico progresivo con disolvencia.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'blurPx', label: 'Radio máx.', type: 'range', min: 4, max: 48, step: 2, unit: 'px', defaultValue: 24 }],
  },
  {
    id: 'ripple-warp',
    name: 'Onda líquida (Ripple Warp)',
    category: 'transition',
    subcategory: 'Distorsión',
    description: 'Distorsión ondulatoria progresiva que estabiliza el encuadre.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'distortion', label: 'Distorsión', type: 'range', min: 0.1, max: 2, step: 0.05, defaultValue: 1 }],
  },
  {
    id: 'pixel-dissolve',
    name: 'Disolución pixelada',
    category: 'transition',
    subcategory: 'Distorsión',
    description: 'Transición retro por bloques que convergen a imagen nítida.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'composition'],
    params: [{ key: 'elementCount', label: 'Resolución bloques', type: 'range', min: 4, max: 40, step: 2, defaultValue: 14 }],
  },
  {
    id: 'glitch-cut',
    name: 'Corte Glitch digital',
    category: 'transition',
    subcategory: 'Glitch digital',
    description: 'Desplazamientos rápidos de contraste y posición al cortar.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'visualizer', 'composition'],
    params: [{ key: 'speed', label: 'Frecuencia', type: 'range', min: 1, max: 3, step: 0.1, defaultValue: 1.5 }],
  },
  {
    id: 'rgb-split-cut',
    name: 'Separación RGB Pulse',
    category: 'transition',
    subcategory: 'Glitch digital',
    description: 'Destello con aberración cromática digital en entrada o salida.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'distortion', label: 'Separación RGB', type: 'range', min: 0.2, max: 2, step: 0.05, defaultValue: 1 }],
  },
  {
    id: 'wipe-linear',
    name: 'Barrido lineal',
    category: 'transition',
    subcategory: 'Geométricas',
    description: 'Cortinilla limpia que revela el plano según dirección.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [],
  },
  {
    id: 'diamond-wipe',
    name: 'Barrido rombo',
    category: 'transition',
    subcategory: 'Geométricas',
    description: 'Apertura geométrica en forma de diamante centrado.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [],
  },
  {
    id: 'clock-wipe',
    name: 'Barrido reloj',
    category: 'transition',
    subcategory: 'Geométricas',
    description: 'Revelado radial giratorio en sentido horario.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'composition'],
    params: [],
  },
  {
    id: 'blinds',
    name: 'Persianas (Venetian)',
    category: 'transition',
    subcategory: 'Geométricas',
    description: 'Franjas paralelas que se abren progresivamente.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'composition'],
    params: [{ key: 'elementCount', label: 'Número de franjas', type: 'range', min: 3, max: 24, step: 1, defaultValue: 8 }],
  },
  {
    id: 'split-curtain',
    name: 'Cortina dividida',
    category: 'transition',
    subcategory: 'Máscaras y revelados',
    description: 'Apertura simétrica desde el centro hacia los extremos.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'composition'],
    params: [],
  },
  {
    id: 'iris-circle',
    name: 'Máscara Iris circular',
    category: 'transition',
    subcategory: 'Máscaras y revelados',
    description: 'Apertura o cierre circular tipo iris de cine.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [
      { key: 'originX', label: 'Origen X', type: 'range', min: 0, max: 1, step: 0.05, defaultValue: 0.5 },
      { key: 'originY', label: 'Origen Y', type: 'range', min: 0, max: 1, step: 0.05, defaultValue: 0.5 },
    ],
  },
  {
    id: 'ink-reveal',
    name: 'Revelado orgánico (Ink)',
    category: 'transition',
    subcategory: 'Máscaras y revelados',
    description: 'Expansión orgánica de bordes ondulados desde el centro.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'elementCount', label: 'Lóbulos', type: 'range', min: 4, max: 16, step: 1, defaultValue: 8 }],
  },
  {
    id: 'particle-burst',
    name: 'Explosión de partículas',
    category: 'transition',
    subcategory: 'Partículas',
    description: 'Ráfaga de partículas coloridas sincronizada con la aparición.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [
      { key: 'elementCount', label: 'Partículas', type: 'range', min: 10, max: 80, step: 5, defaultValue: 32 },
      { key: 'color', label: 'Color', type: 'color', defaultValue: '#38BDF8' },
    ],
  },
  {
    id: 'flash-cut',
    name: 'Destello musical (Flash)',
    category: 'transition',
    subcategory: 'Luz y destellos',
    description: 'Golpe luminoso de brillo para cortes al ritmo de la música.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'background', 'visualizer', 'composition'],
    params: [{ key: 'color', label: 'Color destello', type: 'color', defaultValue: '#FFFFFF' }],
  },
  {
    id: 'flare-wipe',
    name: 'Barrido de luz anamórfica',
    category: 'transition',
    subcategory: 'Luz y destellos',
    description: 'Haz luminoso horizontal que barre el plano al entrar o salir.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'color', label: 'Color luz', type: 'color', defaultValue: '#F59E0B' }],
  },
  {
    id: 'type-sweep',
    name: 'Barrido tipográfico',
    category: 'transition',
    subcategory: 'Transiciones tipográficas',
    description: 'Bloque acentuado deslizante que revela títulos y lower thirds.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['text', 'shape', 'caption', 'composition'],
    params: [{ key: 'color', label: 'Color bloque', type: 'color', defaultValue: '#38BDF8' }],
  },
  {
    id: 'bounce-drop',
    name: 'Rebote elástico (Drop)',
    category: 'transition',
    subcategory: 'Transiciones creativas',
    description: 'Entrada con rebote gravitacional suave ideal para piezas dinámicas.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape', 'composition'],
    params: [{ key: 'scale', label: 'Amplitud', type: 'range', min: 0.4, max: 2, step: 0.05, defaultValue: 1 }],
  },

  // ===== EFECTOS DE AUDIO =====
  {
    id: 'audio-fade',
    name: 'Fundido de audio',
    category: 'audio',
    description: 'Aplica ganancia progresiva en entrada o salida del clip.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['audio', 'video'],
    params: [
      { key: 'fadeInSec', label: 'Entrada', type: 'range', min: 0, max: 5, step: 0.1, unit: 's', defaultValue: 0.8 },
      { key: 'fadeOutSec', label: 'Salida', type: 'range', min: 0, max: 5, step: 0.1, unit: 's', defaultValue: 0.8 },
    ],
  },
];

export function getCatalogItem(id: string): CatalogEffectItem | undefined {
  return EFFECTS_CATALOG.find((item) => item.id === id);
}

export function createDefaultParams(item: CatalogEffectItem): Record<string, number | string | boolean> {
  const params: Record<string, number | string | boolean> = {};
  for (const p of item.params) {
    params[p.key] = p.defaultValue;
  }
  return params;
}

export class EffectsEngine implements IEffectsEngine {
  listEffects(): ReadonlyArray<EffectDefinition> {
    return EFFECTS_CATALOG.map((item) => {
      const category: EffectDefinition['category'] =
        item.category === 'color' || item.category === 'filters'
          ? 'color'
          : item.category === 'blur'
            ? 'blur'
            : item.category === 'transform'
              ? 'transform'
              : item.category === 'audio'
                ? 'audio'
                : 'stylize';
      return {
        id: item.id,
        name: item.name,
        category,
        implemented: item.implemented,
      };
    });
  }

  isEffectAvailable(effectId: string): boolean {
    return EFFECTS_CATALOG.some((effect) => effect.id === effectId && effect.implemented);
  }
}

export function isEffectCompatibleWithTarget(
  effect: CatalogEffectItem,
  targetType: EffectTargetType | 'global'
): boolean {
  if (targetType === 'global') {
    return Boolean(effect.supportsGlobal) || ['color', 'filters', 'blur', 'distortion', 'vhs', 'glitch', 'camera'].includes(effect.category);
  }
  if (targetType === 'adjustment' || targetType === 'composition') {
    return effect.kind === 'effect' && effect.category !== 'audio';
  }
  return effect.targetTypes.includes(targetType);
}
