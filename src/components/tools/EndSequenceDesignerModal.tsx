import { useEffect, useMemo, useState } from 'react';
import { Film, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  createBackgroundLayerClip,
  createImageClip,
  createParticleLayerClip,
  createShapeLayerClip,
  createTextLayerClip,
  createTrack,
  createVideoClip,
} from '../../core/timeline/operations';
import { secondsToTicks, ticksToSeconds } from '../../core/timeline/timebase';
import { createId } from '../../core/utils/id';
import { useEditorStore } from '../../stores/editorStore';
import type { NestedComposition } from '../../types/project';
import type {
  CompositionTimelineItem,
  EndSequenceTemplateId,
  MotionPresetId,
  TimelineItem,
  TimelineTrack,
} from '../../types/timeline';

interface OutroElementDraft {
  id: string;
  kind: 'text' | 'shape' | 'media' | 'particles';
  label: string;
  mediaId?: string | null;
  textContent?: string;
  color: string;
  startSec: number;
  durationSec: number;
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
  opacity: number;
  inAnim: MotionPresetId;
  outAnim: MotionPresetId;
}

const OUTRO_TEMPLATES: ReadonlyArray<{
  id: EndSequenceTemplateId;
  label: string;
  desc: string;
  bgColor: string;
  defaultElements: () => OutroElementDraft[];
}> = [
  {
    id: 'cinematic-end',
    label: 'Final cinematográfico',
    desc: 'Título elegante, partículas sutiles y cierre con fundido.',
    bgColor: '#04060E',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'particles',
        label: 'Partículas ambiente',
        color: '#F59E0B',
        startSec: 0,
        durationSec: 6,
        x: 0,
        y: 0,
        scale: 1,
        rotationDeg: 0,
        opacity: 0.7,
        inAnim: 'fade',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Título Principal',
        textContent: 'GRACIAS POR VER',
        color: '#FFFFFF',
        startSec: 0.3,
        durationSec: 5.5,
        x: 0,
        y: -30,
        scale: 1,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'zoom-in',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Subtítulo',
        textContent: 'DIRIGIDO Y EDITADO EN BREATHECUT',
        color: '#94A3B8',
        startSec: 1.0,
        durationSec: 4.8,
        x: 0,
        y: 46,
        scale: 0.65,
        rotationDeg: 0,
        opacity: 0.9,
        inAnim: 'slide',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'recommended-videos',
    label: 'Pantalla con vídeos recomendados',
    desc: 'Dos ventanas multimedia con marcos destacados y CTA.',
    bgColor: '#0F172A',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Encabezado',
        textContent: 'SIGUE VIENDO',
        color: '#F8FAFC',
        startSec: 0,
        durationSec: 7,
        x: 0,
        y: -260,
        scale: 0.9,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'slide',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'shape',
        label: 'Ventana Vídeo 1',
        color: '#38BDF8',
        startSec: 0.25,
        durationSec: 6.75,
        x: -240,
        y: 0,
        scale: 1,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'scale-in',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'shape',
        label: 'Ventana Vídeo 2',
        color: '#A855F7',
        startSec: 0.45,
        durationSec: 6.55,
        x: 240,
        y: 0,
        scale: 1,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'scale-in',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'end-credits',
    label: 'Cierre con créditos breves',
    desc: 'Bloque de cierre con agradecimientos y marca.',
    bgColor: '#09090B',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Equipo',
        textContent: 'PRODUCCIÓN · EDICIÓN · DISEÑO SONORO',
        color: '#E4E4E7',
        startSec: 0.2,
        durationSec: 5.8,
        x: 0,
        y: -15,
        scale: 0.72,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'fade',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'minimal-end',
    label: 'Final minimalista',
    desc: 'Línea limpia y texto breve de despedida.',
    bgColor: '#F4F4F5',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Despedida',
        textContent: 'Nos vemos en el próximo episodio.',
        color: '#18181B',
        startSec: 0.2,
        durationSec: 4.8,
        x: 0,
        y: 0,
        scale: 0.85,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'fade',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'animated-logo',
    label: 'Final con logotipo animado',
    desc: 'Destaca tu logotipo o retrato en el centro con pulso suave.',
    bgColor: '#0B1120',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'media',
        label: 'Logotipo / Imagen',
        color: '#FFFFFF',
        startSec: 0.15,
        durationSec: 5,
        x: 0,
        y: -35,
        scale: 0.8,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'pop',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Web / Handle',
        textContent: '@tucanalcreativo',
        color: '#38BDF8',
        startSec: 0.6,
        durationSec: 4.5,
        x: 0,
        y: 120,
        scale: 0.7,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'slide',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'photo-collage',
    label: 'Collage fotográfico final',
    desc: 'Mosaico con apariciones escalonadas de tus imágenes.',
    bgColor: '#18181B',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'media',
        label: 'Foto 1',
        color: '#FFFFFF',
        startSec: 0,
        durationSec: 6,
        x: -210,
        y: -20,
        scale: 0.52,
        rotationDeg: -4,
        opacity: 1,
        inAnim: 'slide',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'media',
        label: 'Foto 2',
        color: '#FFFFFF',
        startSec: 0.35,
        durationSec: 5.65,
        x: 210,
        y: 20,
        scale: 0.52,
        rotationDeg: 4,
        opacity: 1,
        inAnim: 'slide',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'multi-video-windows',
    label: 'Múltiples ventanas de vídeo',
    desc: 'Tres marcos dinámicos simultáneos con retrasos.',
    bgColor: '#020617',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'shape',
        label: 'Marco Izquierdo',
        color: '#22D3EE',
        startSec: 0,
        durationSec: 6,
        x: -280,
        y: 0,
        scale: 0.7,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'zoom-in',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'shape',
        label: 'Marco Central',
        color: '#F472B6',
        startSec: 0.25,
        durationSec: 5.75,
        x: 0,
        y: 0,
        scale: 0.75,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'zoom-in',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'shape',
        label: 'Marco Derecho',
        color: '#A3E635',
        startSec: 0.5,
        durationSec: 5.5,
        x: 280,
        y: 0,
        scale: 0.7,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'zoom-in',
        outAnim: 'fade',
      },
    ],
  },
  {
    id: 'credits-and-media',
    label: 'Combinación créditos + multimedia',
    desc: 'Reproduce una pieza visual junto a menciones del equipo.',
    bgColor: '#0B0F19',
    defaultElements: () => [
      {
        id: createId('oe'),
        kind: 'media',
        label: 'Pieza multimedia',
        color: '#FFFFFF',
        startSec: 0,
        durationSec: 7,
        x: -220,
        y: 0,
        scale: 0.6,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'fade',
        outAnim: 'fade',
      },
      {
        id: createId('oe'),
        kind: 'text',
        label: 'Crédito destacado',
        textContent: 'FIN DE LA TRANSMISIÓN · 2026',
        color: '#38BDF8',
        startSec: 0.4,
        durationSec: 6.6,
        x: 190,
        y: 0,
        scale: 0.75,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'slide',
        outAnim: 'fade',
      },
    ],
  },
];

export function EndSequenceDesignerModal() {
  const clipId = useEditorStore((s) => s.endSequenceModalClipId);
  const setClipId = useEditorStore((s) => s.setEndSequenceModalClipId);
  const project = useEditorStore((s) => s.project);
  const addEndSequenceCompositionClip = useEditorStore((s) => s.addEndSequenceCompositionClip);

  const [selectedTplId, setSelectedTplId] = useState<EndSequenceTemplateId>('cinematic-end');
  const [bgColor, setBgColor] = useState('#04060E');
  const [elements, setElements] = useState<OutroElementDraft[]>(() =>
    OUTRO_TEMPLATES[0].defaultElements()
  );

  const mediaAssets = useMemo(
    () => project.media.filter((m) => m.type === 'image' || m.type === 'video'),
    [project.media]
  );

  useEffect(() => {
    if (!clipId) return;
    const tpl = OUTRO_TEMPLATES.find((t) => t.id === selectedTplId) ?? OUTRO_TEMPLATES[0];
    setBgColor(tpl.bgColor);
    setElements(tpl.defaultElements());
  }, [clipId, selectedTplId]);

  if (!clipId) return null;

  const totalSec = Math.max(
    4,
    ...elements.map((el) => el.startSec + el.durationSec)
  );

  const addElement = (kind: OutroElementDraft['kind']) => {
    setElements((prev) => [
      ...prev,
      {
        id: createId('oe'),
        kind,
        label:
          kind === 'text'
            ? 'Texto cierre'
            : kind === 'media'
              ? 'Elemento multimedia'
              : kind === 'particles'
                ? 'Partículas'
                : 'Marco gráfico',
        textContent: kind === 'text' ? 'SUSCRÍBETE' : undefined,
        mediaId: mediaAssets[0]?.id ?? null,
        color: '#38BDF8',
        startSec: 0.2,
        durationSec: 5,
        x: 0,
        y: 0,
        scale: 1,
        rotationDeg: 0,
        opacity: 1,
        inAnim: 'fade',
        outAnim: 'fade',
      },
    ]);
  };

  const handleBuild = () => {
    const fr = project.settings.frameRate;
    const width = project.settings.resolution.width;
    const height = project.settings.resolution.height;

    const tracks: TimelineTrack[] = [];
    const bgTrack = createTrack([], 'layer', { customName: 'Fondo Cierre' });
    tracks.push(bgTrack);
    const items: TimelineItem[] = [
      createBackgroundLayerClip({
        trackId: bgTrack.id,
        startTicks: 0,
        durationSec: totalSec,
        layerOrder: 0,
        frameRate: fr,
        background: { kind: 'solid', primaryColor: bgColor, secondaryColor: bgColor, angleDeg: 135 },
      }),
    ];

    elements.forEach((el, idx) => {
      const tr = createTrack(tracks, el.kind === 'particles' ? 'particle' : el.kind === 'text' ? 'text' : 'layer', {
        customName: el.label,
      });
      tracks.unshift(tr);
      const startTicks = secondsToTicks(el.startSec);
      const durTicks = secondsToTicks(Math.max(1, el.durationSec));
      const motion = {
        in: {
          enabled: el.inAnim !== 'none',
          preset: el.inAnim,
          durationSec: 0.55,
          delaySec: 0,
          intensity: 1,
          direction: 'up' as const,
          curve: 'ease-out' as const,
        },
        out: {
          enabled: el.outAnim !== 'none',
          preset: el.outAnim,
          durationSec: 0.55,
          delaySec: 0,
          intensity: 1,
          direction: 'down' as const,
          curve: 'ease-in' as const,
        },
      };

      if (el.kind === 'particles') {
        const pt = createParticleLayerClip({
          trackId: tr.id,
          startTicks,
          durationSec: el.durationSec,
          layerOrder: idx,
          frameRate: fr,
          preset: 'sparkles',
          name: el.label,
        });
        items.push({ ...pt, primaryColor: el.color, opacity: el.opacity, motionAnimations: motion });
      } else if (el.kind === 'shape') {
        const sh = createShapeLayerClip({
          trackId: tr.id,
          startTicks,
          layerOrder: idx,
          frameRate: fr,
          shapeKind: 'rounded-rect',
          name: el.label,
        });
        items.push({
          ...sh,
          durationTicks: durTicks,
          sourceOutTicks: durTicks,
          widthPx: 380,
          heightPx: 220,
          fillColor: 'rgba(15,23,42,0.75)',
          strokeColor: el.color,
          strokeWidthPx: 5,
          opacity: el.opacity,
          transform: { ...sh.transform, x: el.x, y: el.y, scaleX: el.scale, scaleY: el.scale, rotationDeg: el.rotationDeg },
          motionAnimations: motion,
        });
      } else if (el.kind === 'media') {
        const mediaRef = mediaAssets.find((m) => m.id === el.mediaId) ?? mediaAssets[0];
        if (mediaRef) {
          const clip =
            mediaRef.type === 'video'
              ? createVideoClip({ media: mediaRef, trackId: tr.id, startTicks, layerOrder: idx, frameRate: fr })
              : createImageClip({ media: mediaRef, trackId: tr.id, startTicks, layerOrder: idx, frameRate: fr, durationTicks: durTicks });
          items.push({
            ...clip,
            durationTicks: durTicks,
            opacity: el.opacity,
            transform: { ...clip.transform, x: el.x, y: el.y, scaleX: el.scale, scaleY: el.scale, rotationDeg: el.rotationDeg },
            motionAnimations: motion,
          });
        }
      } else {
        const txt = createTextLayerClip({
          trackId: tr.id,
          startTicks,
          layerOrder: idx,
          frameRate: fr,
          text: el.textContent || el.label,
          color: el.color,
        });
        items.push({
          ...txt,
          name: el.label,
          durationTicks: durTicks,
          sourceOutTicks: durTicks,
          opacity: el.opacity,
          transform: { ...txt.transform, x: el.x, y: el.y, scaleX: el.scale, scaleY: el.scale, rotationDeg: el.rotationDeg },
          motionAnimations: motion,
        });
      }
    });

    const orderedTracks = tracks.map((t, i) => ({ ...t, order: i }));
    const comp: NestedComposition = {
      id: createId('comp'),
      name: OUTRO_TEMPLATES.find((t) => t.id === selectedTplId)?.label ?? 'Secuencia Final',
      width,
      height,
      timeline: {
        id: createId('tl'),
        name: 'Secuencia Final',
        tracks: orderedTracks,
        items,
        sections: [],
        markers: [],
        zoomPixelsPerSecond: 60,
        snappingEnabled: true,
      },
    };

    addEndSequenceCompositionClip(comp, selectedTplId, secondsToTicks(totalSec));
    setClipId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl h-[86vh] flex flex-col rounded-2xl bg-[var(--bc-bg-surface)] border border-[var(--bc-border-strong)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--bc-border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Film className="w-4 h-4 text-[var(--bc-accent)]" />
            <div>
              <h2 className="text-sm font-bold text-[var(--bc-text-primary)]">
                End Sequence Designer — Secuencias de Cierre Editables
              </h2>
              <p className="text-[11px] text-[var(--bc-text-muted)]">
                Diseña pantallas finales con múltiples elementos independientes y genera una composición anidada editable.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setClipId(null)}
            className="w-8 h-8 rounded-lg bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center justify-center"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
          {/* Templates Column */}
          <div className="lg:col-span-4 border-r border-[var(--bc-border-subtle)] overflow-y-auto p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[var(--bc-text-primary)]">
              Plantillas de cierre
            </div>
            {OUTRO_TEMPLATES.map((tpl) => {
              const active = tpl.id === selectedTplId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTplId(tpl.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    active
                      ? 'bg-[var(--bc-accent-soft)] border-[var(--bc-accent)]'
                      : 'bg-[var(--bc-bg-elevated)] border-[var(--bc-border)] hover:bg-[var(--bc-bg-hover)]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[var(--bc-text-primary)]">{tpl.label}</div>
                  <div className="text-[11px] text-[var(--bc-text-muted)] mt-0.5">{tpl.desc}</div>
                </button>
              );
            })}

            <label className="block pt-2 space-y-1 text-xs">
              <span className="text-[var(--bc-text-muted)]">Color fondo de cierre</span>
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="w-full h-8 rounded cursor-pointer bg-transparent"
              />
            </label>
          </div>

          {/* Elements Editor */}
          <div className="lg:col-span-8 overflow-y-auto p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--bc-text-primary)]">
                Elementos de la secuencia ({elements.length}) · Duración total {totalSec.toFixed(1)}s
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addElement('text')}
                  className="h-7 px-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11px] flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Texto
                </button>
                <button
                  type="button"
                  onClick={() => addElement('shape')}
                  className="h-7 px-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11px] flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Marco
                </button>
                <button
                  type="button"
                  onClick={() => addElement('media')}
                  className="h-7 px-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11px] flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Multimedia
                </button>
                <button
                  type="button"
                  onClick={() => addElement('particles')}
                  className="h-7 px-2.5 rounded-lg bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[11px] flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Partículas
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {elements.map((el) => (
                <div
                  key={el.id}
                  className="p-3 rounded-xl bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] space-y-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={el.label}
                      onChange={(e) =>
                        setElements((prev) =>
                          prev.map((x) => (x.id === el.id ? { ...x, label: e.target.value } : x))
                        )
                      }
                      className="flex-1 h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] font-semibold"
                    />
                    <input
                      type="color"
                      value={el.color}
                      onChange={(e) =>
                        setElements((prev) =>
                          prev.map((x) => (x.id === el.id ? { ...x, color: e.target.value } : x))
                        )
                      }
                      className="w-7 h-7 rounded cursor-pointer bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => setElements((prev) => prev.filter((x) => x.id !== el.id))}
                      className="w-7 h-7 rounded hover:bg-[var(--bc-bg-hover)] text-rose-400 flex items-center justify-center"
                      aria-label="Eliminar elemento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {el.kind === 'text' && (
                    <input
                      type="text"
                      value={el.textContent ?? ''}
                      onChange={(e) =>
                        setElements((prev) =>
                          prev.map((x) => (x.id === el.id ? { ...x, textContent: e.target.value } : x))
                        )
                      }
                      placeholder="Contenido de texto"
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-xs"
                    />
                  )}

                  {el.kind === 'media' && (
                    <select
                      value={el.mediaId ?? ''}
                      onChange={(e) =>
                        setElements((prev) =>
                          prev.map((x) => (x.id === el.id ? { ...x, mediaId: e.target.value || null } : x))
                        )
                      }
                      className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-xs"
                    >
                      {mediaAssets.length === 0 ? (
                        <option value="">Importa primero una imagen o vídeo en Biblioteca</option>
                      ) : (
                        mediaAssets.map((m) => (
                          <option key={m.id} value={m.id}>{m.displayName}</option>
                        ))
                      )}
                    </select>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px] tabular-nums">
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Inicio (s)</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        value={el.startSec}
                        onChange={(e) =>
                          setElements((prev) =>
                            prev.map((x) => (x.id === el.id ? { ...x, startSec: Math.max(0, Number(e.target.value)) } : x))
                          )
                        }
                        className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Duración (s)</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0.5}
                        value={el.durationSec}
                        onChange={(e) =>
                          setElements((prev) =>
                            prev.map((x) => (x.id === el.id ? { ...x, durationSec: Math.max(0.5, Number(e.target.value)) } : x))
                          )
                        }
                        className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Pos X</span>
                      <input
                        type="number"
                        value={el.x}
                        onChange={(e) =>
                          setElements((prev) =>
                            prev.map((x) => (x.id === el.id ? { ...x, x: Number(e.target.value) } : x))
                          )
                        }
                        className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Pos Y</span>
                      <input
                        type="number"
                        value={el.y}
                        onChange={(e) =>
                          setElements((prev) =>
                            prev.map((x) => (x.id === el.id ? { ...x, y: Number(e.target.value) } : x))
                          )
                        }
                        className="w-full h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Entrada</span>
                      <select
                        value={el.inAnim}
                        onChange={(e) =>
                          setElements((prev) =>
                            prev.map((x) => (x.id === el.id ? { ...x, inAnim: e.target.value as MotionPresetId } : x))
                          )
                        }
                        className="w-full h-7 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      >
                        <option value="fade">Fade</option>
                        <option value="zoom-in">Zoom In</option>
                        <option value="slide">Slide</option>
                        <option value="scale-in">Escala</option>
                        <option value="pop">Pop</option>
                        <option value="none">Ninguna</option>
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[var(--bc-text-muted)]">Salida</span>
                      <select
                        value={el.outAnim}
                        onChange={(e) =>
                          setElements((prev) =>
                            prev.map((x) => (x.id === el.id ? { ...x, outAnim: e.target.value as MotionPresetId } : x))
                          )
                        }
                        className="w-full h-7 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
                      >
                        <option value="fade">Fade</option>
                        <option value="zoom-out">Zoom Out</option>
                        <option value="slide">Slide</option>
                        <option value="none">Ninguna</option>
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-[var(--bc-border-subtle)] bg-[var(--bc-bg-panel)]">
          <button
            type="button"
            onClick={() => setClipId(null)}
            className="h-9 px-4 rounded-lg border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] text-xs font-medium"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleBuild}
            className="h-9 px-4 rounded-lg bg-[var(--bc-accent)] text-[var(--bc-accent-contrast)] text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Insertar secuencia final en el timeline</span>
          </button>
        </div>
      </div>
    </div>
  );
}
