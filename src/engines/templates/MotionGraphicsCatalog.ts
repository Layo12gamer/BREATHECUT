import {
  createChartLayerClip,
  createParticleLayerClip,
  createShapeLayerClip,
  createTextLayerClip,
} from '../../core/timeline/operations';
import { createId } from '../../core/utils/id';
import { secondsToTicks } from '../../core/timeline/timebase';
import type { FrameRate, Tick } from '../../types/time';
import type { NestedComposition } from '../../types/project';
import type { TimelineItem, TimelineState } from '../../types/timeline';

export type MotionGraphicCategory =
  | 'Títulos animados'
  | 'Lower thirds'
  | 'Introducciones'
  | 'Finales'
  | 'Marcos animados'
  | 'Indicadores y HUD'
  | 'Barras de progreso'
  | 'Contadores'
  | 'Decoraciones animadas';

export interface MotionGraphicPreset {
  readonly id: string;
  readonly name: string;
  readonly category: MotionGraphicCategory;
  readonly description: string;
  readonly durationSec: number;
  readonly accentColor: string;
  readonly buildItems: (params: {
    trackId: string;
    startTicks: Tick;
    frameRate: FrameRate;
    canvasW: number;
    canvasH: number;
  }) => TimelineItem[];
}

export const MOTION_GRAPHICS_CATALOG: ReadonlyArray<MotionGraphicPreset> = [
  {
    id: 'mg-title-neon-bar',
    name: 'Título Editorial + Barra',
    category: 'Títulos animados',
    description: 'Título con deslizamiento suave y barra acentuada editable.',
    durationSec: 4,
    accentColor: '#38BDF8',
    buildItems: ({ trackId, startTicks, frameRate }) => {
      const dur = secondsToTicks(4);
      const bar = createShapeLayerClip({ trackId, startTicks, layerOrder: 0, frameRate, shapeKind: 'rounded-rect' });
      const title = createTextLayerClip({ trackId, startTicks, layerOrder: 1, frameRate, text: 'TÍTULO PRINCIPAL', color: '#FFFFFF' });
      return [
        {
          ...bar,
          name: 'Barra Título',
          durationTicks: dur,
          sourceOutTicks: dur,
          widthPx: 460,
          heightPx: 12,
          fillColor: '#38BDF8',
          transform: { ...bar.transform, y: 68 },
          motionAnimations: { in: { enabled: true, preset: 'scale-in', durationSec: 0.45, delaySec: 0, intensity: 1, direction: 'center', curve: 'ease-out' } },
        },
        {
          ...title,
          durationTicks: dur,
          sourceOutTicks: dur,
          fontSizePx: 68,
          motionAnimations: { in: { enabled: true, preset: 'slide', durationSec: 0.55, delaySec: 0.08, intensity: 0.9, direction: 'up', curve: 'ease-out' } },
        },
      ];
    },
  },
  {
    id: 'mg-lower-third-clean',
    name: 'Lower Third Creador',
    category: 'Lower thirds',
    description: 'Placa inferior con nombre y subtítulo para entrevistas o tutoriales.',
    durationSec: 4.5,
    accentColor: '#8B5CF6',
    buildItems: ({ trackId, startTicks, frameRate, canvasW, canvasH }) => {
      const dur = secondsToTicks(4.5);
      const card = createShapeLayerClip({ trackId, startTicks, layerOrder: 0, frameRate, shapeKind: 'rounded-rect' });
      const nameTxt = createTextLayerClip({ trackId, startTicks, layerOrder: 1, frameRate, text: 'Alex Rivera', color: '#FFFFFF' });
      const roleTxt = createTextLayerClip({ trackId, startTicks, layerOrder: 2, frameRate, text: 'Director Creativo', color: '#C4B5FD' });
      const baseX = -canvasW * 0.24;
      const baseY = canvasH * 0.3;
      return [
        {
          ...card,
          name: 'Fondo Lower Third',
          durationTicks: dur,
          sourceOutTicks: dur,
          widthPx: 420,
          heightPx: 108,
          fillColor: 'rgba(15, 23, 42, 0.9)',
          strokeColor: '#8B5CF6',
          strokeWidthPx: 3,
          cornerRadiusPx: 16,
          transform: { ...card.transform, x: baseX, y: baseY },
          motionAnimations: { in: { enabled: true, preset: 'slide', durationSec: 0.45, delaySec: 0, intensity: 1, direction: 'left', curve: 'ease-out' } },
        },
        {
          ...nameTxt,
          durationTicks: dur,
          sourceOutTicks: dur,
          fontSizePx: 34,
          transform: { ...nameTxt.transform, x: baseX, y: baseY - 16 },
        },
        {
          ...roleTxt,
          durationTicks: dur,
          sourceOutTicks: dur,
          fontSizePx: 22,
          fontWeight: 500,
          transform: { ...roleTxt.transform, x: baseX, y: baseY + 20 },
        },
      ];
    },
  },
  {
    id: 'mg-intro-spark-reveal',
    name: 'Intro Chispas + Título',
    category: 'Introducciones',
    description: 'Entrada energética con emisor de chispas y texto con resplandor.',
    durationSec: 4,
    accentColor: '#F59E0B',
    buildItems: ({ trackId, startTicks, frameRate }) => {
      const dur = secondsToTicks(4);
      const particles = createParticleLayerClip({
        trackId,
        startTicks,
        durationSec: 4,
        layerOrder: 0,
        frameRate,
        preset: 'sparks',
        primaryColor: '#F59E0B',
        secondaryColor: '#FDE047',
      });
      const txt = createTextLayerClip({ trackId, startTicks, layerOrder: 1, frameRate, text: 'BREATHECUT STUDIO', color: '#FFFFFF' });
      return [
        particles,
        {
          ...txt,
          durationTicks: dur,
          sourceOutTicks: dur,
          fontSizePx: 66,
          effects: [{ id: createId('fx'), effectId: 'glow', enabled: true, parameters: { color: '#F59E0B', radius: 22, opacity: 0.85, intensity: 1, layers: 2 } }],
          motionAnimations: { in: { enabled: true, preset: 'zoom-in', durationSec: 0.6, delaySec: 0, intensity: 1, direction: 'center', curve: 'ease-out' } },
        },
      ];
    },
  },
  {
    id: 'mg-outro-cta',
    name: 'Cierre Suscríbete / Sígueme',
    category: 'Finales',
    description: 'Tarjeta final con botón redondeado pulsante y texto de llamada a la acción.',
    durationSec: 4,
    accentColor: '#EF4444',
    buildItems: ({ trackId, startTicks, frameRate }) => {
      const dur = secondsToTicks(4);
      const pill = createShapeLayerClip({ trackId, startTicks, layerOrder: 0, frameRate, shapeKind: 'rounded-rect' });
      const label = createTextLayerClip({ trackId, startTicks, layerOrder: 1, frameRate, text: 'SÍGUEME PARA MÁS', color: '#FFFFFF' });
      return [
        {
          ...pill,
          name: 'Botón CTA',
          durationTicks: dur,
          sourceOutTicks: dur,
          widthPx: 440,
          heightPx: 88,
          cornerRadiusPx: 44,
          fillColor: '#EF4444',
          motionAnimations: { loop: { enabled: true, preset: 'pulse', durationSec: 1.2, delaySec: 0, intensity: 0.45, direction: 'center', curve: 'smooth' } },
        },
        {
          ...label,
          durationTicks: dur,
          sourceOutTicks: dur,
          fontSizePx: 34,
        },
      ];
    },
  },
  {
    id: 'mg-hud-frame',
    name: 'Marco HUD Táctico',
    category: 'Indicadores y HUD',
    description: 'Marco visor electrónico con indicador REC activo y retícula.',
    durationSec: 5,
    accentColor: '#22D3EE',
    buildItems: ({ trackId, startTicks, frameRate, canvasW, canvasH }) => {
      const dur = secondsToTicks(5);
      const frame = createShapeLayerClip({ trackId, startTicks, layerOrder: 0, frameRate, shapeKind: 'rounded-rect' });
      const rec = createTextLayerClip({ trackId, startTicks, layerOrder: 1, frameRate, text: '● REC // LIVE TELEMETRY', color: '#22D3EE' });
      return [
        {
          ...frame,
          name: 'Marco HUD',
          durationTicks: dur,
          sourceOutTicks: dur,
          widthPx: Math.round(canvasW * 0.88),
          heightPx: Math.round(canvasH * 0.84),
          fillColor: 'rgba(0,0,0,0)',
          strokeColor: '#22D3EE',
          strokeWidthPx: 4,
          cornerRadiusPx: 18,
        },
        {
          ...rec,
          durationTicks: dur,
          sourceOutTicks: dur,
          fontFamily: 'JetBrains Mono',
          fontSizePx: 24,
          textAnimation: { mode: 'flicker', speed: 0.6, intensity: 0.7 },
          transform: { ...rec.transform, y: -Math.round(canvasH * 0.36) },
        },
      ];
    },
  },
  {
    id: 'mg-progress-bar',
    name: 'Barra de Progreso Viral',
    category: 'Barras de progreso',
    description: 'Indicador animado de avance ideal para Reels y Shorts.',
    durationSec: 5,
    accentColor: '#10B981',
    buildItems: ({ trackId, startTicks, frameRate }) => [
      createChartLayerClip({
        trackId,
        startTicks,
        layerOrder: 0,
        frameRate,
        chartKind: 'progress-bar',
        title: 'PROGRESO',
      }),
    ],
  },
  {
    id: 'mg-animated-counter',
    name: 'Contador Numérico Animado',
    category: 'Contadores',
    description: 'Cifra de crecimiento animada con prefijo/sufijo personalizable.',
    durationSec: 4,
    accentColor: '#F59E0B',
    buildItems: ({ trackId, startTicks, frameRate }) => [
      createChartLayerClip({
        trackId,
        startTicks,
        layerOrder: 0,
        frameRate,
        chartKind: 'counter',
        title: 'CRECIMIENTO',
      }),
    ],
  },
];

export function buildNestedCompositionFromItems(params: {
  name: string;
  items: ReadonlyArray<TimelineItem>;
  width: number;
  height: number;
  sourceTimeline: TimelineState;
}): {
  composition: NestedComposition;
  minStartTicks: Tick;
  durationTicks: Tick;
} {
  const minStartTicks = Math.min(...params.items.map((i) => i.startTicks));
  const maxEndTicks = Math.max(...params.items.map((i) => i.startTicks + i.durationTicks));
  const durationTicks = Math.max(30, maxEndTicks - minStartTicks);

  // Preserve relative tracks needed for selected items
  const usedTrackIds = new Set(params.items.map((i) => i.trackId));
  const tracks = params.sourceTimeline.tracks
    .filter((t) => usedTrackIds.has(t.id))
    .map((t, idx) => ({ ...t, order: idx }));

  const rebasedItems = params.items.map((item) => ({
    ...item,
    startTicks: item.startTicks - minStartTicks,
  }));

  const composition: NestedComposition = {
    id: createId('comp'),
    name: params.name,
    width: params.width,
    height: params.height,
    timeline: {
      id: createId('tl'),
      name: params.name,
      tracks,
      items: rebasedItems,
      sections: [],
      markers: [],
      zoomPixelsPerSecond: params.sourceTimeline.zoomPixelsPerSecond,
      snappingEnabled: true,
    },
  };

  return { composition, minStartTicks, durationTicks };
}
