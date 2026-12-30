import type { EffectDefinition, IEffectsEngine } from '../../types/engines';

export type EffectCategoryId =
  | 'color'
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
  readonly type: 'range' | 'select';
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly unit?: string;
  readonly defaultValue: number | string;
  readonly options?: ReadonlyArray<{ label: string; value: string }>;
}

export interface CatalogEffectItem {
  readonly id: string;
  readonly name: string;
  readonly category: EffectCategoryId;
  readonly description: string;
  readonly implemented: boolean;
  readonly kind: 'effect' | 'transition';
  readonly targetTypes: ReadonlyArray<'video' | 'image' | 'text' | 'shape' | 'audio'>;
  readonly params: ReadonlyArray<EffectParamSchema>;
}

export const EFFECT_CATEGORIES: ReadonlyArray<{ id: EffectCategoryId; label: string }> = [
  { id: 'color', label: 'Color y corrección' },
  { id: 'blur', label: 'Desenfoques' },
  { id: 'distortion', label: 'Distorsiones' },
  { id: 'visual', label: 'Efectos visuales' },
  { id: 'transform', label: 'Transformaciones' },
  { id: 'mask', label: 'Máscaras' },
  { id: 'transition', label: 'Transiciones' },
  { id: 'audio', label: 'Efectos de audio' },
];

export const EFFECTS_CATALOG: ReadonlyArray<CatalogEffectItem> = [
  // Color y corrección (Implementados realmente en el compositor)
  {
    id: 'brightness',
    name: 'Brillo',
    category: 'color',
    description: 'Ajusta la luminosidad general del clip.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [{ key: 'amount', label: 'Intensidad', type: 'range', min: 0.2, max: 2.2, step: 0.02, defaultValue: 1.15 }],
  },
  {
    id: 'contrast',
    name: 'Contraste',
    category: 'color',
    description: 'Incrementa o reduce la separación entre luces y sombras.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [{ key: 'amount', label: 'Contraste', type: 'range', min: 0.2, max: 2.4, step: 0.02, defaultValue: 1.25 }],
  },
  {
    id: 'saturation',
    name: 'Saturación',
    category: 'color',
    description: 'Controla la intensidad de los colores.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'shape'],
    params: [{ key: 'amount', label: 'Saturación', type: 'range', min: 0, max: 2.5, step: 0.02, defaultValue: 1.3 }],
  },
  {
    id: 'grayscale',
    name: 'Blanco y negro',
    category: 'color',
    description: 'Convierte la imagen a escala de grises.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [{ key: 'amount', label: 'Mezcla', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 1 }],
  },
  {
    id: 'sepia',
    name: 'Sepia',
    category: 'color',
    description: 'Aplica una tonalidad cálida clásica.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [{ key: 'amount', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.75 }],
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
  {
    id: 'temperature',
    name: 'Temperatura',
    category: 'color',
    description: 'Desplaza el matiz general entre tonos cálidos y fríos.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [{ key: 'shift', label: 'Matiz', type: 'range', min: -180, max: 180, step: 1, unit: '°', defaultValue: 18 }],
  },

  // Desenfoques
  {
    id: 'blur',
    name: 'Desenfoque gaussiano',
    category: 'blur',
    description: 'Suaviza la imagen con desenfoque configurable.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [{ key: 'radius', label: 'Radio', type: 'range', min: 0, max: 32, step: 0.5, unit: 'px', defaultValue: 6 }],
  },

  // Distorsiones
  {
    id: 'vignette',
    name: 'Viñeta',
    category: 'distortion',
    description: 'Oscurece suavemente los bordes del fotograma.',
    implemented: true,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [{ key: 'strength', label: 'Intensidad', type: 'range', min: 0, max: 1, step: 0.02, defaultValue: 0.55 }],
  },
  {
    id: 'chromatic-aberration',
    name: 'Aberración cromática',
    category: 'distortion',
    description: 'Desplaza canales RGB. Pendiente de shader WebGL2.',
    implemented: false,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [],
  },

  // Efectos visuales
  {
    id: 'film-grain',
    name: 'Grano de película',
    category: 'visual',
    description: 'Textura procedural animada. Pendiente de shader WebGL2.',
    implemented: false,
    kind: 'effect',
    targetTypes: ['video', 'image'],
    params: [],
  },
  {
    id: 'glow',
    name: 'Resplandor (Glow)',
    category: 'visual',
    description: 'Bloom selectivo sobre altas luces. Pendiente de implementación.',
    implemented: false,
    kind: 'effect',
    targetTypes: ['video', 'image', 'text'],
    params: [],
  },

  // Transformaciones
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

  // Máscaras
  {
    id: 'circle-mask',
    name: 'Máscara circular',
    category: 'mask',
    description: 'Recorta el contenido en una elipse centrada.',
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

  // Transiciones (Implementadas realmente en PreviewEngine)
  {
    id: 'cross-dissolve',
    name: 'Fundido suave',
    category: 'transition',
    description: 'Transición progresiva de opacidad al entrar o salir del clip.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },
  {
    id: 'fade-black',
    name: 'Fundido a negro',
    category: 'transition',
    description: 'Fundido gradual pasando por negro.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },
  {
    id: 'fade-white',
    name: 'Fundido a blanco',
    category: 'transition',
    description: 'Fundido gradual pasando por blanco.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },
  {
    id: 'slide-left',
    name: 'Deslizamiento lateral',
    category: 'transition',
    description: 'Desplaza el clip suavemente desde un lateral.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },
  {
    id: 'zoom-in',
    name: 'Acercamiento (Zoom)',
    category: 'transition',
    description: 'Escala progresivamente el clip al entrar o salir.',
    implemented: true,
    kind: 'transition',
    targetTypes: ['video', 'image', 'text', 'shape'],
    params: [],
  },

  // Efectos de audio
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
  {
    id: 'parametric-eq',
    name: 'Ecualizador paramétrico',
    category: 'audio',
    description: 'Filtros multibanda Web Audio. Pendiente de grafo DSP.',
    implemented: false,
    kind: 'effect',
    targetTypes: ['audio', 'video'],
    params: [],
  },
  {
    id: 'compressor',
    name: 'Compresor de voz',
    category: 'audio',
    description: 'Control dinámico de picos. Pendiente de grafo DSP.',
    implemented: false,
    kind: 'effect',
    targetTypes: ['audio', 'video'],
    params: [],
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
        item.category === 'color'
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
