import { createId } from '../../core/utils/id';
import type {
  EffectInstance,
  VisualNode,
  VisualNodeEdge,
  VisualNodeGraph,
} from '../../types/timeline';

export interface EffectChainPreset {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly description: string;
  readonly favorite?: boolean;
  readonly builtin?: boolean;
  readonly effects: ReadonlyArray<Omit<EffectInstance, 'id'>>;
}

const PRESET_STORAGE_KEY = 'breathecut:effect_presets:v2';

export const BUILTIN_EFFECT_PRESETS: ReadonlyArray<EffectChainPreset> = [
  {
    id: 'preset-vhs-nostalgia',
    name: 'VHS Nostalgia 1998',
    category: 'Retro',
    description: 'Cinta VHS con sangrado cromático, grano suave y viñeta cálida.',
    builtin: true,
    effects: [
      {
        effectId: 'vhs-tape',
        enabled: true,
        parameters: { intensity: 0.72, trackingNoise: 0.4, colorBleed: 0.65, showHud: true, hudText: 'REC 1998-08-14' },
      },
      {
        effectId: 'film-grain',
        enabled: true,
        parameters: { amount: 0.25, size: 1.3 },
      },
      {
        effectId: 'vignette',
        enabled: true,
        parameters: { style: 'circular', strength: 0.48, radius: 0.58, softness: 0.6, color: '#000000' },
      },
    ],
  },
  {
    id: 'preset-cine-anamorfico',
    name: 'Cine Anamórfico',
    category: 'Cinematográfico',
    description: 'Barras cinematográficas, destello sutil, contraste y grano fílmico.',
    builtin: true,
    effects: [
      {
        effectId: 'filter-preset',
        enabled: true,
        parameters: { preset: 'cinematic', intensity: 0.85 },
      },
      {
        effectId: 'lens-flare',
        enabled: true,
        parameters: { intensity: 0.55, x: 0.72, y: 0.24, streakLength: 0.7, tintColor: '#38BDF8' },
      },
      {
        effectId: 'vignette',
        enabled: true,
        parameters: { style: 'cinematic', strength: 0.6, radius: 0.6, softness: 0.5, color: '#000000' },
      },
    ],
  },
  {
    id: 'preset-cyber-glitch',
    name: 'Cyber Glitch Neón',
    category: 'Glitch',
    description: 'Aberración cromática, desplazamiento glitch y resplandor eléctrico.',
    builtin: true,
    effects: [
      {
        effectId: 'digital-glitch',
        enabled: true,
        parameters: { intensity: 0.65, blockSize: 18, colorShift: 0.8, frequency: 12 },
      },
      {
        effectId: 'chromatic-aberration',
        enabled: true,
        parameters: { shiftPx: 6, angleDeg: 15, redCyan: true },
      },
      {
        effectId: 'bloom',
        enabled: true,
        parameters: { threshold: 0.55, intensity: 0.75, radius: 20 },
      },
    ],
  },
  {
    id: 'preset-super8',
    name: 'Super-8 Vintage',
    category: 'Retro',
    description: 'Película 8mm con parpadeo orgánico, rayas y tono sepia.',
    builtin: true,
    effects: [
      {
        effectId: 'vintage-film',
        enabled: true,
        parameters: { scratches: 0.55, flicker: 0.45, sepiaMix: 0.6, vignette: 0.65 },
      },
    ],
  },
  {
    id: 'preset-night-ops',
    name: 'Visión Táctica Nocturna',
    category: 'HUD & Cámara',
    description: 'Fósforo verde militar con retícula HUD y líneas de escaneo.',
    builtin: true,
    effects: [
      {
        effectId: 'night-vision',
        enabled: true,
        parameters: { gain: 0.82, noise: 0.35, showReticle: true, tintColor: '#22C55E' },
      },
    ],
  },
];

export function loadCustomEffectPresets(): EffectChainPreset[] {
  try {
    const raw = localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as EffectChainPreset[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomEffectPresets(presets: ReadonlyArray<EffectChainPreset>): void {
  try {
    localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage errors
  }
}

export function getAllEffectPresets(): EffectChainPreset[] {
  return [...BUILTIN_EFFECT_PRESETS, ...loadCustomEffectPresets()];
}

export function instantiatePresetEffects(preset: EffectChainPreset): EffectInstance[] {
  return preset.effects.map((fx) => ({
    id: createId('fx'),
    effectId: fx.effectId,
    enabled: fx.enabled,
    parameters: { ...fx.parameters },
  }));
}

export function exportPresetsToJson(presets: ReadonlyArray<EffectChainPreset>): string {
  return JSON.stringify(presets, null, 2);
}

export function importPresetsFromJson(jsonText: string): EffectChainPreset[] {
  const parsed = JSON.parse(jsonText);
  const arr = Array.isArray(parsed) ? parsed : [parsed];
  const imported: EffectChainPreset[] = [];
  for (const item of arr) {
    if (!item || typeof item.name !== 'string' || !Array.isArray(item.effects)) continue;
    imported.push({
      id: createId('preset'),
      name: item.name,
      category: typeof item.category === 'string' ? item.category : 'Personalizado',
      description: typeof item.description === 'string' ? item.description : 'Preset importado',
      favorite: Boolean(item.favorite),
      builtin: false,
      effects: item.effects.map((e: EffectInstance) => ({
        effectId: String(e.effectId ?? 'blur'),
        enabled: e.enabled !== false,
        parameters: { ...(e.parameters ?? {}) },
      })),
    });
  }
  return imported;
}

/**
 * Validates visual node graph socket compatibility and detects cycles before rendering.
 */
export function validateVisualNodeGraph(graph: VisualNodeGraph): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const nodeMap = new Map<string, VisualNode>(graph.nodes.map((n) => [n.id, n]));
  const hasOutput = graph.nodes.some((n) => n.kind === 'output');
  if (!hasOutput) {
    errors.push('El grafo debe contener un nodo de Salida final.');
  }

  for (const edge of graph.edges) {
    const src = nodeMap.get(edge.fromNodeId);
    const dst = nodeMap.get(edge.toNodeId);
    if (!src || !dst) {
      errors.push(`Conexión inválida: nodo faltante (${edge.id}).`);
      continue;
    }
    if (src.id === dst.id) {
      errors.push(`El nodo "${src.label}" no puede conectarse consigo mismo.`);
    }
    const expectedDstSocketType = edge.toSocket === 'mask' ? 'mask' : edge.toSocket === 'factor' ? 'number' : 'image';
    if (edge.socketType !== expectedDstSocketType) {
      errors.push(
        `Incompatibilidad de puertos entre "${src.label}" (${edge.socketType}) y "${dst.label}" (${expectedDstSocketType}).`
      );
    }
  }

  // Cycle detection via DFS
  const adj = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const list = adj.get(edge.fromNodeId) ?? [];
    list.push(edge.toNodeId);
    adj.set(edge.fromNodeId, list);
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const next of adj.get(id) ?? []) {
      if (hasCycle(next)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  for (const node of graph.nodes) {
    if (hasCycle(node.id)) {
      errors.push('Ciclo detectado en el grafo de nodos. Elimina la realimentación circular.');
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

export function createDefaultNodeGraph(): VisualNodeGraph {
  const nIn: VisualNode = {
    id: createId('nd'),
    kind: 'media-in',
    label: 'Entrada Elemento',
    x: 50,
    y: 120,
    enabled: true,
    parameters: {},
  };
  const nGrade: VisualNode = {
    id: createId('nd'),
    kind: 'color-grade',
    label: 'Color & Contraste',
    x: 270,
    y: 120,
    enabled: true,
    parameters: { brightness: 1, contrast: 1.08, saturate: 1.1 },
  };
  const nOut: VisualNode = {
    id: createId('nd'),
    kind: 'output',
    label: 'Salida Final',
    x: 500,
    y: 120,
    enabled: true,
    parameters: {},
  };
  const edges: VisualNodeEdge[] = [
    {
      id: createId('ed'),
      fromNodeId: nIn.id,
      fromSocket: 'image',
      toNodeId: nGrade.id,
      toSocket: 'image',
      socketType: 'image',
    },
    {
      id: createId('ed'),
      fromNodeId: nGrade.id,
      fromSocket: 'image',
      toNodeId: nOut.id,
      toSocket: 'image',
      socketType: 'image',
    },
  ];
  return {
    enabled: false,
    nodes: [nIn, nGrade, nOut],
    edges,
  };
}

export interface TransitionPresetItem {
  readonly id: string;
  readonly name: string;
  readonly transitionId: string;
  readonly durationSec: number;
  readonly curve: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'smooth' | 'bounce' | 'elastic' | 'back';
  readonly direction: 'left' | 'right' | 'up' | 'down' | 'center';
  readonly intensity: number;
  readonly speed?: number;
  readonly scale?: number;
  readonly rotationDeg?: number;
  readonly blurPx?: number;
  readonly distortion?: number;
  readonly color?: string;
  readonly elementCount?: number;
}

const TRANSITION_PRESET_KEY = 'breathecut:transition_presets:v1';

export const BUILTIN_TRANSITION_PRESETS: ReadonlyArray<TransitionPresetItem> = [
  {
    id: 'trp-whip-cine',
    name: 'Whip Pan Cinematográfico',
    transitionId: 'push-slide',
    durationSec: 0.45,
    curve: 'ease-out',
    direction: 'left',
    intensity: 1.2,
    speed: 1.4,
    blurPx: 18,
  },
  {
    id: 'trp-flash-beat',
    name: 'Flash Musical + Zoom',
    transitionId: 'flash-cut',
    durationSec: 0.35,
    curve: 'ease-out',
    direction: 'center',
    intensity: 1.15,
    color: '#FFFFFF',
  },
  {
    id: 'trp-spiral-hype',
    name: 'Zoom Espiral Dinámico',
    transitionId: 'spiral-zoom',
    durationSec: 0.65,
    curve: 'back',
    direction: 'center',
    intensity: 1,
    rotationDeg: 145,
  },
  {
    id: 'trp-particles-pop',
    name: 'Explosión Neón Partículas',
    transitionId: 'particle-burst',
    durationSec: 0.7,
    curve: 'ease-out',
    direction: 'center',
    intensity: 1,
    color: '#38BDF8',
    elementCount: 36,
  },
];

export function loadCustomTransitionPresets(): TransitionPresetItem[] {
  try {
    const raw = localStorage.getItem(TRANSITION_PRESET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TransitionPresetItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomTransitionPresets(list: ReadonlyArray<TransitionPresetItem>): void {
  try {
    localStorage.setItem(TRANSITION_PRESET_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function getAllTransitionPresets(): TransitionPresetItem[] {
  return [...BUILTIN_TRANSITION_PRESETS, ...loadCustomTransitionPresets()];
}

