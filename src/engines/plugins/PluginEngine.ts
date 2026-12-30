import type {
  ClipMotionAnimations,
  EffectInstance,
  PluginInstance,
  TimelineItem,
  TimelineItemType,
  TransitionRef,
} from '../../types/timeline';
import { secondsToTicks } from '../../core/timeline/timebase';
import { createId } from '../../utils/id';

export interface PluginParamSchema {
  readonly key: string;
  readonly label: string;
  readonly type: 'range' | 'color' | 'select' | 'boolean';
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly defaultValue: number | string | boolean;
  readonly options?: ReadonlyArray<{ label: string; value: string }>;
}

export interface PluginDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: 'Animación' | 'Estilo' | 'Subtítulos' | 'Cine' | 'Personalizado';
  readonly compatibleTypes: ReadonlyArray<TimelineItemType>;
  readonly params: ReadonlyArray<PluginParamSchema>;
  readonly builtIn?: boolean;
  /** Generates concrete non-destructive operations applied to the target item (resolution-independent). */
  readonly applyToItem?: (
    item: TimelineItem,
    params: Record<string, number | string | boolean>
  ) => Partial<TimelineItem>;
}

const CUSTOM_PLUGINS_KEY = 'breathecut:custom-plugins:v1';

export const BUILT_IN_PLUGINS: ReadonlyArray<PluginDefinition> = [
  {
    id: 'cinematic-entrance',
    name: 'Entrada cinemática',
    description: 'Combina zoom suave, fundido desenfocado y viñeta sutil adaptable a cualquier resolución.',
    category: 'Cine',
    compatibleTypes: ['video', 'image', 'text', 'shape'],
    builtIn: true,
    params: [
      { key: 'durationSec', label: 'Duración (s)', type: 'range', min: 0.2, max: 3, step: 0.1, defaultValue: 0.8 },
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0.2, max: 2, step: 0.05, defaultValue: 1 },
      { key: 'vignetteStrength', label: 'Viñeta', type: 'range', min: 0, max: 1, step: 0.05, defaultValue: 0.4 },
    ],
    applyToItem: (item, params) => {
      const dur = Number(params.durationSec ?? 0.8);
      const intensity = Number(params.intensity ?? 1);
      const vig = Number(params.vignetteStrength ?? 0.4);
      const motion: ClipMotionAnimations = {
        ...item.motionAnimations,
        in: {
          enabled: true,
          preset: 'blur-reveal',
          durationSec: dur,
          delaySec: 0,
          intensity,
          direction: 'center',
          curve: 'ease-out',
        },
        out: {
          enabled: true,
          preset: 'fade',
          durationSec: dur * 0.7,
          delaySec: 0,
          intensity: 1,
          direction: 'center',
          curve: 'ease-in',
        },
      };
      const effects: EffectInstance[] = [
        ...item.effects.filter((fx) => fx.effectId !== 'vignette'),
        ...(vig > 0.02
          ? [
              {
                id: createId('fx'),
                effectId: 'vignette',
                enabled: true,
                parameters: { style: 'cinematic', strength: vig, radius: 0.6, softness: 0.55, color: '#000000', invert: false },
              },
            ]
          : []),
      ];
      return { motionAnimations: motion, effects };
    },
  },
  {
    id: 'vlog-pop-highlight',
    name: 'Resaltado dinámico',
    description: 'Animación Pop elástica + sombra suave + glow configurable para textos, formas e imágenes.',
    category: 'Animación',
    compatibleTypes: ['image', 'video', 'text', 'shape'],
    builtIn: true,
    params: [
      { key: 'glowColor', label: 'Color glow', type: 'color', defaultValue: '#38BDF8' },
      { key: 'intensity', label: 'Intensidad', type: 'range', min: 0.2, max: 2, step: 0.05, defaultValue: 1 },
      { key: 'shadowOpacity', label: 'Sombra', type: 'range', min: 0, max: 1, step: 0.05, defaultValue: 0.6 },
    ],
    applyToItem: (item, params) => {
      const motion: ClipMotionAnimations = {
        ...item.motionAnimations,
        in: {
          enabled: true,
          preset: 'pop',
          durationSec: 0.45,
          delaySec: 0,
          intensity: Number(params.intensity ?? 1),
          direction: 'center',
          curve: 'bounce',
        },
      };
      const effects: EffectInstance[] = [
        ...item.effects.filter((fx) => fx.effectId !== 'glow' && fx.effectId !== 'drop-shadow'),
        {
          id: createId('fx'),
          effectId: 'drop-shadow',
          enabled: true,
          parameters: { color: '#000000', opacity: Number(params.shadowOpacity ?? 0.6), distance: 12, angle: 135, blur: 18 },
        },
        {
          id: createId('fx'),
          effectId: 'glow',
          enabled: true,
          parameters: { color: String(params.glowColor ?? '#38BDF8'), intensity: Number(params.intensity ?? 1), radius: 20, opacity: 0.75, layers: 2 },
        },
      ];
      return { motionAnimations: motion, effects };
    },
  },
  {
    id: 'retro-frame-pack',
    name: 'Marco Retro VHS',
    description: 'Combina filtro Retro, contorno exterior adaptable y transición de corte glitch.',
    category: 'Estilo',
    compatibleTypes: ['video', 'image'],
    builtIn: true,
    params: [
      { key: 'filterIntensity', label: 'Intensidad filtro', type: 'range', min: 0.1, max: 1, step: 0.05, defaultValue: 0.85 },
      { key: 'borderColor', label: 'Color marco', type: 'color', defaultValue: '#F59E0B' },
      { key: 'borderWidth', label: 'Grosor borde', type: 'range', min: 1, max: 20, step: 1, defaultValue: 6 },
    ],
    applyToItem: (item, params) => {
      const effects: EffectInstance[] = [
        ...item.effects.filter((fx) => fx.effectId !== 'filter-preset' && fx.effectId !== 'outline'),
        {
          id: createId('fx'),
          effectId: 'filter-preset',
          enabled: true,
          parameters: { preset: 'retro', intensity: Number(params.filterIntensity ?? 0.85) },
        },
        {
          id: createId('fx'),
          effectId: 'outline',
          enabled: true,
          parameters: {
            mode: 'full',
            color: String(params.borderColor ?? '#F59E0B'),
            thickness: Number(params.borderWidth ?? 6),
            opacity: 0.9,
            position: 'inside',
            softness: 0,
            quality: 'balanced',
          },
        },
      ];
      const transitions: TransitionRef[] = [
        ...item.transitions.filter((t) => t.placement !== 'in'),
        {
          id: createId('tr'),
          transitionId: 'glitch-cut',
          placement: 'in',
          durationTicks: secondsToTicks(0.35),
          curve: 'ease-out',
          intensity: 1,
        },
      ];
      return { effects, transitions };
    },
  },
  {
    id: 'dynamic-captions-style',
    name: 'Subtítulos dinámicos',
    description: 'Configura resaltado karaoke, contorno legible, fondo semitransparente y entrada fade.',
    category: 'Subtítulos',
    compatibleTypes: ['caption'],
    builtIn: true,
    params: [
      { key: 'highlightColor', label: 'Color activo', type: 'color', defaultValue: '#38BDF8' },
      { key: 'fontSizePx', label: 'Tamaño fuente', type: 'range', min: 28, max: 110, step: 2, defaultValue: 58 },
      { key: 'strokeWidthPx', label: 'Contorno', type: 'range', min: 0, max: 12, step: 1, defaultValue: 4 },
    ],
    applyToItem: (_item, params) => ({
      highlightColor: String(params.highlightColor ?? '#38BDF8'),
      fontSizePx: Number(params.fontSizePx ?? 58),
      strokeWidthPx: Number(params.strokeWidthPx ?? 4),
      animationPreset: 'karaoke',
      backgroundColor: 'rgba(0,0,0,0.6)',
    } as Partial<TimelineItem>),
  },
];

export interface SavedCustomPlugin {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly compatibleTypes: ReadonlyArray<TimelineItemType>;
  readonly snapshotEffects: ReadonlyArray<EffectInstance>;
  readonly snapshotMotion?: ClipMotionAnimations;
}

export function loadCustomPlugins(): SavedCustomPlugin[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PLUGINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPlugin(plugin: SavedCustomPlugin): SavedCustomPlugin[] {
  const next = [plugin, ...loadCustomPlugins().filter((p) => p.id !== plugin.id)];
  try {
    localStorage.setItem(CUSTOM_PLUGINS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteCustomPlugin(id: string): SavedCustomPlugin[] {
  const next = loadCustomPlugins().filter((p) => p.id !== id);
  try {
    localStorage.setItem(CUSTOM_PLUGINS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function createPluginInstance(def: PluginDefinition): PluginInstance {
  const parameters: Record<string, number | string | boolean> = {};
  for (const p of def.params) parameters[p.key] = p.defaultValue;
  return {
    id: createId('plg'),
    pluginId: def.id,
    name: def.name,
    enabled: true,
    parameters,
  };
}

export function getCompatiblePlugins(itemType: TimelineItemType): PluginDefinition[] {
  return BUILT_IN_PLUGINS.filter((p) => p.compatibleTypes.includes(itemType));
}
