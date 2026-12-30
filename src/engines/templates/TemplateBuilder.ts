import { createNewProject } from '../../core/project/schema';
import {
  addTimelineTrack,
  createAdjustmentLayerClip,
  createAudioClip,
  createCaptionLayerClip,
  createImageClip,
  createParticleLayerClip,
  createShapeLayerClip,
  createTextLayerClip,
  createVisualizerLayerClip,
} from '../../core/timeline/operations';
import { RESOLUTION_PRESETS } from '../../core/project/defaults';
import { createId } from '../../core/utils/id';
import { secondsToTicks, ticksToSeconds } from '../../core/timeline/timebase';
import type { MediaReference } from '../../types/media';
import type { BreatheCutProject } from '../../types/project';
import type { CaptionSegment, TextAnimationMode, TextCueSegment, TimelineItem, TimelineState } from '../../types/timeline';
import type { ViralTemplateDefinition } from './TemplateCatalog';

export interface TemplateWizardOptions {
  readonly projectName: string;
  readonly aspectRatio: ViralTemplateDefinition['aspectRatio'];
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly accentColor: string;
  readonly primaryText: string;
  readonly cuesText: string;
  readonly fontFamily: string;
  readonly fontSizePx: number;
  readonly textTransformCase: 'none' | 'lowercase' | 'uppercase';
  readonly textAnimationMode: TextAnimationMode;
  readonly durationSec: number;
  readonly enableAudioReactive: boolean;
  readonly fitToAudioDuration: boolean;
  readonly audioMedia?: { readonly file: File; readonly mediaRef: MediaReference } | null;
  readonly photoMedia?: ReadonlyArray<{ readonly file: File; readonly mediaRef: MediaReference }>;
}

export function buildProjectFromTemplate(
  template: ViralTemplateDefinition,
  options: TemplateWizardOptions
): BreatheCutProject {
  const resPreset =
    RESOLUTION_PRESETS.find((r) => r.aspectRatio === options.aspectRatio) ??
    RESOLUTION_PRESETS.find((r) => r.aspectRatio === '1:1') ??
    RESOLUTION_PRESETS[0];

  const uploadedAudioSec = options.audioMedia?.mediaRef.durationTicks
    ? ticksToSeconds(options.audioMedia.mediaRef.durationTicks)
    : 0;
  const audioDurationSec =
    options.fitToAudioDuration && uploadedAudioSec > 0
      ? Math.max(3, uploadedAudioSec)
      : Math.max(4, options.durationSec);

  const project = createNewProject({
    name: options.projectName.trim() || template.name,
    resolution: { width: resPreset.resolution.width, height: resPreset.resolution.height },
    aspectRatioLabel: resPreset.aspectRatio,
    frameRate: { numerator: 30, denominator: 1, label: '30 fps' },
    background: {
      kind: template.previewStyle.bgKind,
      primaryColor: options.backgroundColor,
      secondaryColor: template.previewStyle.secondaryColor,
      angleDeg: 135,
      pattern: 'none',
    },
  });

  const fr = project.settings.frameRate;
  const totalTicks = secondsToTicks(audioDurationSec);

  // Stretch editable initial background item across full template duration
  let timeline: TimelineState = {
    ...project.timeline,
    items: project.timeline.items.map((item) =>
      item.type === 'background'
        ? {
            ...item,
            durationTicks: totalTicks,
            sourceOutTicks: totalTicks,
            background: {
              ...item.background,
              primaryColor: options.backgroundColor,
              secondaryColor: template.previewStyle.secondaryColor,
            },
          }
        : item
    ),
  };

  const mediaList: MediaReference[] = [];
  let audioMediaId: string | null = null;
  if (options.audioMedia) {
    mediaList.push(options.audioMedia.mediaRef);
    audioMediaId = options.audioMedia.mediaRef.id;
    const audioTrack = timeline.tracks.find((t) => t.kind === 'audio');
    if (audioTrack) {
      const aClip = createAudioClip({
        media: options.audioMedia.mediaRef,
        trackId: audioTrack.id,
        startTicks: 0,
        layerOrder: 0,
        frameRate: fr,
      });
      timeline = { ...timeline, items: [...timeline.items, aClip] };
    }
  }

  // Add user photos if provided (e.g. photo montage / aesthetic templates)
  if (options.photoMedia && options.photoMedia.length > 0) {
    const vTrack = timeline.tracks.find((t) => t.kind === 'video');
    if (vTrack) {
      const sliceTicks = Math.max(secondsToTicks(1.2), Math.floor(totalTicks / options.photoMedia.length));
      const newItems: TimelineItem[] = [];
      options.photoMedia.forEach((p, idx) => {
        mediaList.push(p.mediaRef);
        const start = idx * sliceTicks;
        const dur = idx === options.photoMedia!.length - 1 ? Math.max(sliceTicks, totalTicks - start) : sliceTicks;
        const imgClip = createImageClip({
          media: p.mediaRef,
          trackId: vTrack.id,
          startTicks: start,
          layerOrder: idx,
          frameRate: fr,
          durationTicks: dur,
        });
        newItems.push({
          ...imgClip,
          panZoom: {
            enabled: true,
            preset: idx % 2 === 0 ? 'zoom-in-center' : 'pan-left-right',
            startScale: 1,
            endScale: 1.14,
            startX: -0.03,
            startY: 0,
            endX: 0.03,
            endY: 0,
            intensity: 1,
            curve: 'ease-in-out',
          },
        });
      });
      timeline = { ...timeline, items: [...timeline.items, ...newItems] };
    }
  }

  // Build timed text cues from user lines (changes text dynamically during playback)
  const rawLines = options.cuesText
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const effectiveLines = rawLines.length > 0 ? rawLines : [options.primaryText || 'breathecut'];
  const cueSpan = Math.max(secondsToTicks(0.8), Math.floor(totalTicks / effectiveLines.length));
  const textCues: TextCueSegment[] = effectiveLines.map((line, i) => ({
    id: createId('cue'),
    startTicks: i * cueSpan,
    endTicks: i === effectiveLines.length - 1 ? totalTicks : (i + 1) * cueSpan,
    text: line,
  }));

  // Main editable Text Layer
  const textTrack = timeline.tracks.find((t) => t.kind === 'text');
  if (textTrack) {
    const baseTextClip = createTextLayerClip({
      trackId: textTrack.id,
      startTicks: 0,
      layerOrder: 1,
      frameRate: fr,
      text: effectiveLines[0],
      color: options.textColor,
    });

    const bindings =
      options.enableAudioReactive && template.defaultBindings
        ? template.defaultBindings.map((b) => ({
            id: createId('arb'),
            enabled: true,
            audioMediaId: audioMediaId ?? ('any' as const),
            parameter: b.param,
            target: b.target,
            intensity: b.intensity,
            sensitivity: 1.15,
            smoothing: 0.25,
            minValue: b.min,
            maxValue: b.max,
            curve: 'ease-out' as const,
          }))
        : [];

    const textClip: TimelineItem = {
      ...baseTextClip,
      durationTicks: totalTicks,
      sourceOutTicks: totalTicks,
      fontFamily: options.fontFamily,
      fontSizePx: options.fontSizePx,
      fontWeight: template.isBratStyle ? 500 : 700,
      textTransformCase: options.textTransformCase,
      textAnimation: {
        mode: options.textAnimationMode,
        speed: 1,
        intensity: 1,
      },
      textCues: textCues.length > 1 ? textCues : undefined,
      audioReactive: bindings.length > 0 ? { enabled: true, bindings } : undefined,
      transitions: template.isBratStyle
        ? []
        : [
            {
              id: createId('tr'),
              transitionId: 'cross-dissolve',
              durationTicks: secondsToTicks(0.35),
              placement: 'in',
              curve: 'ease-out',
            },
          ],
    };
    timeline = { ...timeline, items: [...timeline.items, textClip] };
  }

  // Optional Visualizer Layer
  if (template.previewStyle.visualizerStyle) {
    timeline = addTimelineTrack(timeline, 'layer', 'Visualizador');
    const visTrack = timeline.tracks[0];
    const visClip = createVisualizerLayerClip({
      trackId: visTrack.id,
      startTicks: 0,
      durationSec: ticksToSeconds(totalTicks),
      layerOrder: 0,
      frameRate: fr,
      style: template.previewStyle.visualizerStyle,
      primaryColor: options.accentColor,
      secondaryColor: options.textColor,
      audioMediaId,
    });
    timeline = {
      ...timeline,
      items: [
        ...timeline.items,
        {
          ...visClip,
          transform: {
            ...visClip.transform,
            y: template.previewStyle.visualizerStyle === 'circular' ? 0 : resPreset.resolution.height * 0.28,
          },
        },
      ],
    };
  }

  // Optional Particles Layer
  if (template.previewStyle.particles) {
    timeline = addTimelineTrack(timeline, 'particle', 'Partículas');
    const ptTrack = timeline.tracks[0];
    const ptClip = createParticleLayerClip({
      trackId: ptTrack.id,
      startTicks: 0,
      durationSec: ticksToSeconds(totalTicks),
      layerOrder: 0,
      frameRate: fr,
      preset: template.previewStyle.particles,
      primaryColor: options.accentColor,
      secondaryColor: options.textColor,
    });
    timeline = { ...timeline, items: [...timeline.items, ptClip] };
  }

  // Optional Synchronized Captions Layer
  if (template.previewStyle.captionStyle) {
    const capTrack = timeline.tracks.find((t) => t.kind === 'caption');
    if (capTrack) {
      const segments: CaptionSegment[] = effectiveLines.map((line, i) => {
        const sTick = i * cueSpan;
        const eTick = i === effectiveLines.length - 1 ? totalTicks : (i + 1) * cueSpan;
        const words = line.split(/\s+/).filter(Boolean);
        const wSpan = Math.max(1, Math.floor((eTick - sTick) / Math.max(1, words.length)));
        return {
          id: createId('seg'),
          startTicks: sTick,
          endTicks: eTick,
          text: line,
          words: words.map((w, wi) => ({
            id: createId('wd'),
            text: w,
            startTicks: sTick + wi * wSpan,
            endTicks: wi === words.length - 1 ? eTick : sTick + (wi + 1) * wSpan,
          })),
        };
      });
      const capClip = createCaptionLayerClip({
        trackId: capTrack.id,
        startTicks: 0,
        durationTicks: totalTicks,
        layerOrder: 0,
        frameRate: fr,
        sourceScope: 'project',
        segments,
        name: 'Subtítulos plantilla',
      });
      timeline = {
        ...timeline,
        items: [
          ...timeline.items,
          {
            ...capClip,
            highlightColor: options.accentColor,
            styleVariant: template.previewStyle.captionStyle,
            animationPreset: template.previewStyle.captionAnim ?? 'karaoke',
          },
        ],
      };
    }
  }

  // Optional Adjustment Layer for VHS / Glitch / Vintage Film templates
  if (template.previewStyle.overlayEffect) {
    timeline = addTimelineTrack(timeline, 'adjustment', 'Ajuste Estilo');
    const adjTrack = timeline.tracks[0];
    const adjClip = createAdjustmentLayerClip({
      trackId: adjTrack.id,
      startTicks: 0,
      durationSec: ticksToSeconds(totalTicks),
      layerOrder: 0,
      frameRate: fr,
      name: `Ajuste · ${template.name}`,
    });
    timeline = {
      ...timeline,
      items: [
        ...timeline.items,
        {
          ...adjClip,
          effects: [
            {
              id: createId('fx'),
              effectId: template.previewStyle.overlayEffect,
              enabled: true,
              parameters:
                template.previewStyle.overlayEffect === 'vhs-tape'
                  ? { intensity: 0.72, colorBleed: 0.65, showHud: true, hudText: 'REC 1998' }
                  : template.previewStyle.overlayEffect === 'digital-glitch'
                    ? { intensity: 0.58, blockSize: 16, frequency: 12 }
                    : { intensity: 0.65 },
            },
          ],
        },
      ],
    };
  }

  // Optional subtle accent bar shape for presentation/HUD templates
  if (template.category === 'Vídeos de presentación' || template.category === 'Vídeos de videojuegos') {
    const shapeTrack = timeline.tracks.find((t) => t.kind === 'shape');
    if (shapeTrack) {
      const bar = createShapeLayerClip({
        trackId: shapeTrack.id,
        startTicks: 0,
        layerOrder: 0,
        frameRate: fr,
        shapeKind: 'rounded-rect',
      });
      timeline = {
        ...timeline,
        items: [
          ...timeline.items,
          {
            ...bar,
            durationTicks: totalTicks,
            sourceOutTicks: totalTicks,
            widthPx: Math.round(resPreset.resolution.width * 0.42),
            heightPx: 10,
            fillColor: options.accentColor,
            transform: { ...bar.transform, y: Math.round(resPreset.resolution.height * 0.14) },
          },
        ],
      };
    }
  }

  return {
    ...project,
    media: mediaList,
    timeline,
  };
}
