import type { ProjectBackgroundConfig, BackgroundPatternKind } from './project';
import type { Tick } from './time';

/**
 * Extended hybrid timeline track types supporting track-based media editing,
 * visual layers, shapes, text, captions, backgrounds, visualizers, and nested compositions.
 */
export type TrackKind =
  | 'video'
  | 'audio'
  | 'image'
  | 'text'
  | 'shape'
  | 'chart'
  | 'caption'
  | 'layer'
  | 'adjustment'
  | 'particle'
  | 'camera'
  | 'composition';

export interface TimelineTrack {
  readonly id: string;
  readonly name: string;
  readonly kind: TrackKind;
  readonly order: number;
  readonly heightPx: number;
  readonly muted: boolean;
  readonly hidden: boolean;
  readonly locked: boolean;
  /** Optional custom identifying color hex for track header & clips. */
  readonly color?: string;
  /** Audio track volume (0..2, 1.0 = 0 dB). */
  readonly volume?: number;
  /** Optional hierarchical parent track ID (sublayer / related track). */
  readonly parentTrackId?: string | null;
  /** Optional collapsible group ID. */
  readonly groupId?: string | null;
  /** Audio category label for organizational grouping (e.g., Voz, Música, SFX). */
  readonly category?: string;
  /** Collapse state for parent tracks with sublayers. */
  readonly collapsed?: boolean;
}

export type TimelineItemType =
  | 'video'
  | 'audio'
  | 'image'
  | 'text'
  | 'shape'
  | 'chart'
  | 'caption'
  | 'background'
  | 'visualizer'
  | 'adjustment'
  | 'particle'
  | 'camera'
  | 'overlay'
  | 'composition';

export type ShapeKind =
  | 'rectangle'
  | 'rounded-rect'
  | 'ellipse'
  | 'triangle'
  | 'polygon'
  | 'line'
  | 'arrow'
  | 'star'
  | 'custom-path';

export type CropMode = 'rect' | 'free' | 'lasso' | 'polygon' | 'ratio';

export interface ClipCrop {
  readonly top: number;    // 0..0.48
  readonly right: number;  // 0..0.48
  readonly bottom: number; // 0..0.48
  readonly left: number;   // 0..0.48
  readonly lockAspect: boolean;
  readonly mode?: CropMode;
  readonly aspectRatio?: string;
  readonly invert?: boolean;
  /** Normalized 0..1 points relative to the element frame for lasso / polygon crop. */
  readonly lassoPoints?: ReadonlyArray<readonly [number, number]>;
}

export type MaskShapeKind = 'rect' | 'circle' | 'ellipse' | 'polygon' | 'lasso' | 'luma' | 'alpha' | 'custom';

export type MaskCombineMode = 'add' | 'subtract' | 'intersect';

export interface ClipMask {
  readonly id: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly kind: MaskShapeKind;
  readonly mode?: MaskCombineMode;
  readonly targetEffectId?: string | 'clip';
  readonly x: number; // normalized -0.5..0.5 offset from center
  readonly y: number; // normalized -0.5..0.5 offset from center
  readonly width: number; // normalized 0.05..1.5
  readonly height: number; // normalized 0.05..1.5
  readonly rotationDeg: number;
  readonly cornerRadiusPx: number;
  readonly featherPx: number;
  readonly expansionPx: number;
  readonly sides?: number;
  readonly lumaThreshold?: number; // 0..1
  readonly invert: boolean;
  /** Normalized -0.5..0.5 points for polygon/lasso/custom masks. */
  readonly points?: ReadonlyArray<readonly [number, number]>;
}

export interface CornerPinOffsets {
  readonly tl: readonly [number, number]; // normalized offset relative to element w/h
  readonly tr: readonly [number, number];
  readonly br: readonly [number, number];
  readonly bl: readonly [number, number];
}

export type FitMode = 'contain' | 'cover' | 'original';

export interface ClipTransform {
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly rotationDeg: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly flipH?: boolean;
  readonly flipV?: boolean;
  readonly fitMode?: FitMode;
  readonly uniformScale?: boolean;
  readonly crop?: ClipCrop;
  readonly cornerPinEnabled?: boolean;
  readonly cornerPin?: CornerPinOffsets;
}

export type VoiceChangerPreset =
  | 'none'
  | 'deep'
  | 'high'
  | 'robot'
  | 'radio'
  | 'telephone'
  | 'cave';

export interface ClipAudioSettings {
  readonly gainDb: number;
  readonly pan: number;
  readonly muted: boolean;
  readonly volume?: number; // 0..2 linear multiplier (default 1)
  readonly balance?: number; // -1..1
  readonly invertChannels?: boolean;
  readonly fadeInSec?: number;
  readonly fadeOutSec?: number;
  readonly normalize?: boolean;
  readonly pitchSemitones?: number; // -12..12
  readonly preservePitch?: boolean;
  /** 5-band graphic EQ gains in dB: [60Hz, 230Hz, 910Hz, 3.6kHz, 12kHz] */
  readonly eqBands?: ReadonlyArray<number>;
  readonly eqPreset?: string;
  readonly eqEnabled?: boolean;
  readonly reverbMix?: number; // 0..1
  readonly delayMs?: number; // 0..1000
  readonly delayFeedback?: number; // 0..0.85
  readonly echoMix?: number; // 0..1
  readonly compressionThresholdDb?: number; // -60..0
  readonly compressionRatio?: number; // 1..20
  readonly limiterDb?: number; // -24..0
  readonly distortionAmount?: number; // 0..100
  readonly lowCutHz?: number; // 20..1000
  readonly highCutHz?: number; // 1000..20000
  readonly noiseReduction?: number; // 0..1
  readonly voiceChangerPreset?: VoiceChangerPreset;
}

export interface EffectInstance {
  readonly id: string;
  readonly effectId: string;
  readonly enabled: boolean;
  readonly parameters: Record<string, number | string | boolean>;
}

export type TransitionCurve =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'smooth'
  | 'bounce'
  | 'elastic'
  | 'back';

export type TransitionDirection = 'left' | 'right' | 'up' | 'down' | 'center';

export interface TransitionRef {
  readonly id: string;
  readonly transitionId: string;
  readonly durationTicks: Tick;
  readonly placement: 'in' | 'out';
  readonly curve?: TransitionCurve;
  readonly direction?: TransitionDirection;
  readonly intensity?: number; // 0..2
  readonly startPoint?: number; // 0..1
  readonly endPoint?: number; // 0..1
  readonly speed?: number; // 0.25..3
  readonly originX?: number; // 0..1
  readonly originY?: number; // 0..1
  readonly scale?: number; // 0.1..3
  readonly rotationDeg?: number;
  readonly blurPx?: number;
  readonly distortion?: number;
  readonly opacity?: number;
  readonly color?: string;
  readonly elementCount?: number;
  readonly parameters?: Record<string, number | string | boolean>;
}

export type KeyframeInterpolation =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'smooth'
  | 'bounce'
  | 'elastic'
  | 'back'
  | 'bezier';

export interface KeyframePoint {
  readonly id: string;
  readonly timeTicks: Tick;
  readonly value: number;
  readonly interpolation: KeyframeInterpolation;
  /** Cubic bezier control points [cx1, cy1, cx2, cy2] normalized 0..1 */
  readonly bezier?: readonly [number, number, number, number];
}

export interface KeyframeTrack {
  readonly property: string;
  readonly keyframes: ReadonlyArray<KeyframePoint>;
}

export type MotionPresetId =
  | 'none'
  | 'fade'
  | 'zoom-in'
  | 'zoom-out'
  | 'slide'
  | 'scale'
  | 'scale-in'
  | 'rotate'
  | 'bounce'
  | 'swing'
  | 'shake'
  | 'elastic'
  | 'orbit'
  | 'blur-reveal'
  | 'pop'
  | 'pulse'
  | 'float';

export interface MotionAnimationConfig {
  readonly enabled: boolean;
  readonly preset: MotionPresetId;
  readonly durationSec: number;
  readonly delaySec: number;
  readonly intensity: number; // 0..2
  readonly direction: TransitionDirection;
  readonly curve: TransitionCurve;
  readonly loop?: boolean;
  readonly reverse?: boolean;
  readonly repeatCount?: number;
  readonly staggerSec?: number;
  readonly chainAfterClipId?: string | null;
}

export interface ClipMotionAnimations {
  readonly in?: MotionAnimationConfig;
  readonly out?: MotionAnimationConfig;
  readonly loop?: MotionAnimationConfig;
}

export type PanZoomPresetId =
  | 'none'
  | 'zoom-in-center'
  | 'zoom-out-center'
  | 'pan-left-right'
  | 'pan-right-left'
  | 'pan-top-bottom'
  | 'pan-bottom-top'
  | 'ken-burns-classic'
  | 'custom';

export interface PanZoomConfig {
  readonly enabled: boolean;
  readonly preset: PanZoomPresetId;
  readonly startScale: number;
  readonly endScale: number;
  readonly startX: number; // normalized -0.5..0.5
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly intensity: number; // 0..2
  readonly curve: TransitionCurve;
}

export interface PluginInstance {
  readonly id: string;
  readonly pluginId: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly parameters: Record<string, number | string | boolean>;
}

export interface CaptionWord {
  readonly id: string;
  readonly text: string;
  readonly startTicks: Tick;
  readonly endTicks: Tick;
  readonly color?: string;
  readonly highlightColor?: string;
  readonly bold?: boolean;
}

export interface CaptionSegment {
  readonly id: string;
  readonly startTicks: Tick;
  readonly endTicks: Tick;
  readonly text: string;
  readonly words: ReadonlyArray<CaptionWord>;
}

export type AudioReactiveParam =
  | 'volume'
  | 'bass'
  | 'mid'
  | 'treble'
  | 'energy'
  | 'transient'
  | 'beatPulse';

export type AudioReactiveTarget =
  | 'scale'
  | 'y'
  | 'x'
  | 'rotation'
  | 'opacity'
  | 'blur'
  | 'brightness'
  | 'shadowIntensity'
  | 'shapeSize'
  | 'outlineThickness'
  | 'hueShift'
  | 'stretchSkew';

export type AudioReactiveCurve = 'linear' | 'ease-in' | 'ease-out' | 'exponential' | 'threshold';

export interface AudioReactiveBinding {
  readonly id: string;
  readonly enabled: boolean;
  readonly audioMediaId: string | 'any';
  readonly parameter: AudioReactiveParam;
  readonly target: AudioReactiveTarget;
  readonly intensity: number; // -2..2 or multiplier
  readonly sensitivity: number; // 0.2..3
  readonly smoothing: number; // 0..0.95
  readonly minValue: number;
  readonly maxValue: number;
  readonly curve: AudioReactiveCurve;
}

export interface AudioReactiveConfig {
  readonly enabled: boolean;
  readonly bindings: ReadonlyArray<AudioReactiveBinding>;
}

export type VisualNodeKind =
  | 'media-in'
  | 'color-grade'
  | 'blur'
  | 'distortion'
  | 'vhs'
  | 'transform'
  | 'mask'
  | 'audio-mod'
  | 'blend'
  | 'output';

export type NodeSocketType = 'image' | 'mask' | 'number';

export interface VisualNode {
  readonly id: string;
  readonly kind: VisualNodeKind;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly enabled: boolean;
  readonly parameters: Record<string, number | string | boolean>;
}

export interface VisualNodeEdge {
  readonly id: string;
  readonly fromNodeId: string;
  readonly fromSocket: string;
  readonly toNodeId: string;
  readonly toSocket: string;
  readonly socketType: NodeSocketType;
}

export interface VisualNodeGraph {
  readonly enabled: boolean;
  readonly nodes: ReadonlyArray<VisualNode>;
  readonly edges: ReadonlyArray<VisualNodeEdge>;
}

export interface TimelineItemBase {
  readonly id: string;
  readonly type: TimelineItemType;
  readonly trackId: string;
  readonly name: string;
  readonly sourceMediaId: string | null;
  readonly startTicks: Tick;
  readonly sourceInTicks: Tick;
  readonly sourceOutTicks: Tick;
  readonly durationTicks: Tick;
  readonly enabled: boolean;
  readonly locked: boolean;
  readonly transform: ClipTransform;
  readonly opacity: number;
  readonly layerOrder: number;
  readonly audio: ClipAudioSettings;
  readonly effects: ReadonlyArray<EffectInstance>;
  readonly transitions: ReadonlyArray<TransitionRef>;
  readonly masks?: ReadonlyArray<ClipMask>;
  readonly animations: ReadonlyArray<KeyframeTrack>;
  readonly motionAnimations?: ClipMotionAnimations;
  readonly panZoom?: PanZoomConfig;
  readonly plugins?: ReadonlyArray<PluginInstance>;
  readonly audioReactive?: AudioReactiveConfig;
  readonly nodeGraph?: VisualNodeGraph;
  readonly playbackRate?: number;
  readonly blendMode?: GlobalCompositeOperation;
  /** Optional custom clip thumbnail data URL (does not alter source frames). */
  readonly customThumbnailDataUrl?: string | null;
  /** Optional section grouping ID. */
  readonly sectionId?: string | null;
  /** Optional custom clip color override. */
  readonly color?: string;
}

export interface VideoTimelineItem extends TimelineItemBase {
  readonly type: 'video';
  readonly sourceMediaId: string;
}

export interface AudioTimelineItem extends TimelineItemBase {
  readonly type: 'audio';
  readonly sourceMediaId: string;
}

export interface ImageTimelineItem extends TimelineItemBase {
  readonly type: 'image';
  readonly sourceMediaId: string;
}

export type TextAnimationMode =
  | 'none'
  | 'word'
  | 'char'
  | 'typewriter'
  | 'beat-step'
  | 'marquee'
  | 'flicker'
  | 'jitter'
  | 'pulse'
  | 'horizontal-shift'
  | 'bounce-chars'
  | 'scale-chars'
  | 'rotate-chars'
  | 'random-chars'
  | 'dispersion'
  | 'reconstruction'
  | 'progressive-fill'
  | 'stroke-reveal'
  | 'animated-trace'
  | 'fragmentation'
  | 'char-sequence';

export interface TextCueSegment {
  readonly id: string;
  readonly startTicks: Tick;
  readonly endTicks: Tick;
  readonly text: string;
}

export interface TextTimelineItem extends TimelineItemBase {
  readonly type: 'text';
  readonly textContent: string;
  readonly fontFamily: string;
  readonly fontSizePx: number;
  readonly fillColor: string;
  readonly backgroundColor?: string;
  readonly strokeColor?: string;
  readonly strokeWidthPx?: number;
  readonly letterSpacingPx?: number;
  readonly lineHeight?: number;
  readonly fontWeight?: number;
  readonly align?: 'left' | 'center' | 'right';
  readonly textTransformCase?: 'none' | 'lowercase' | 'uppercase';
  readonly textScope?: 'all' | 'word' | 'line' | 'char' | 'selection';
  readonly textSelectedRange?: readonly [number, number];
  readonly customFontName?: string;
  readonly customFontDataUrl?: string;
  readonly gradientEnabled?: boolean;
  readonly gradientColor?: string;
  readonly pathMode?: 'straight' | 'arc' | 'wave' | 'circle';
  readonly pathCurveAmount?: number;
  readonly charStaggerSec?: number;
  readonly shadowColor?: string;
  readonly shadowBlurPx?: number;
  readonly textAnimation?: {
    readonly mode: TextAnimationMode;
    readonly speed: number;
    readonly intensity?: number;
  };
  readonly textCues?: ReadonlyArray<TextCueSegment>;
}

export interface ShapeTimelineItem extends TimelineItemBase {
  readonly type: 'shape';
  readonly shapeKind: ShapeKind;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly strokeWidthPx: number;
  readonly cornerRadiusPx: number;
  readonly polygonSides?: number;
  readonly arrowHeadSize?: number;
  readonly customPoints?: ReadonlyArray<readonly [number, number]>;
  readonly drawProgress?: number; // 0..1 progressive path drawing
  readonly segmentDelaySec?: number;
  readonly morphTargetKind?: ShapeKind;
  readonly morphAmount?: number; // 0..1
  readonly gradientEnabled?: boolean;
  readonly gradientColor?: string;
}

export type ChartKind =
  | 'bar'
  | 'line'
  | 'area'
  | 'pie'
  | 'donut'
  | 'progress-bar'
  | 'gauge'
  | 'progress-ring'
  | 'counter'
  | 'comparison';

export interface ChartDatum {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly comparisonValue?: number;
  readonly color: string;
}

export interface ChartTimelineItem extends TimelineItemBase {
  readonly type: 'chart';
  readonly chartKind: ChartKind;
  readonly title: string;
  readonly subtitle?: string;
  readonly data: ReadonlyArray<ChartDatum>;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly fontFamily: string;
  readonly fontSizePx: number;
  readonly textColor: string;
  readonly backgroundColor: string;
  readonly accentColor: string;
  readonly showLabels: boolean;
  readonly showLegend: boolean;
  readonly showValues: boolean;
  readonly thicknessPx: number;
  readonly valuePrefix?: string;
  readonly valueSuffix?: string;
  readonly animateMode: 'grow' | 'fade' | 'slide' | 'none';
  readonly animateDurationSec: number;
}

export type CaptionStyleVariant =
  | 'default'
  | 'minimal'
  | 'outline'
  | 'shadow'
  | 'centered'
  | 'phrase'
  | 'chars';

export type CaptionAnimationPreset =
  | 'none'
  | 'pop'
  | 'fade'
  | 'karaoke'
  | 'word-scale'
  | 'slide'
  | 'bounce'
  | 'typewriter'
  | 'block';

export interface CaptionTimelineItem extends TimelineItemBase {
  readonly type: 'caption';
  readonly sourceScope: 'clip' | 'project';
  readonly sourceClipId?: string | null;
  readonly segments: ReadonlyArray<CaptionSegment>;
  readonly fontFamily: string;
  readonly fontSizePx: number;
  readonly fillColor: string;
  readonly highlightColor: string;
  readonly strokeColor: string;
  readonly strokeWidthPx: number;
  readonly backgroundColor: string;
  readonly positionYPercent: number; // 0..100 from top
  readonly animationPreset: CaptionAnimationPreset;
  readonly styleVariant?: CaptionStyleVariant;
}

export interface BackgroundTimelineItem extends TimelineItemBase {
  readonly type: 'background';
  readonly background: ProjectBackgroundConfig;
  readonly pattern?: BackgroundPatternKind;
}

export type VisualizerStyle =
  | 'bars'
  | 'mirror-bars'
  | 'circular'
  | 'waveform'
  | 'pulse-rings'
  | 'dots-wave';

export interface VisualizerTimelineItem extends TimelineItemBase {
  readonly type: 'visualizer';
  readonly visualizerStyle: VisualizerStyle;
  readonly audioMediaId?: string | null;
  readonly barCount: number;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly sensitivity: number;
  readonly smoothing: number;
  readonly roundCaps: boolean;
}

export interface AdjustmentTimelineItem extends TimelineItemBase {
  readonly type: 'adjustment';
  readonly scope: 'all-below' | 'exclude-background';
}

export type ParticlePreset =
  | 'dots'
  | 'circles'
  | 'squares'
  | 'stars'
  | 'lines'
  | 'fragments'
  | 'glow-orbs'
  | 'sparks'
  | 'smoke'
  | 'dust'
  | 'rain'
  | 'snow'
  | 'sparkles'
  | 'confetti'
  | 'bubbles'
  | 'geometric'
  | 'custom';

export type ParticleBurstMode =
  | 'continuous'
  | 'interval'
  | 'explosion'
  | 'disintegrate'
  | 'reconstruct'
  | 'path-follow';

export interface ParticleTimelineItem extends TimelineItemBase {
  readonly type: 'particle';
  readonly preset: ParticlePreset;
  readonly count: number;
  readonly speed: number;
  readonly directionDeg: number;
  readonly spreadDeg: number;
  readonly sizePx: number;
  readonly endSizePx?: number;
  readonly sizeVariation: number;
  readonly gravity: number;
  readonly forceX?: number;
  readonly forceY?: number;
  readonly attractStrength?: number;
  readonly repelStrength?: number;
  readonly orbitalSpeed?: number;
  readonly rotationSpeedDeg?: number;
  readonly opacityStart?: number;
  readonly opacityEnd?: number;
  readonly burstMode?: ParticleBurstMode;
  readonly intervalSec?: number;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly emitterShape: 'point' | 'line' | 'box' | 'circle';
  readonly emitterWidth: number;
  readonly emitterHeight: number;
  readonly customImageMediaId?: string | null;
  readonly seed: number;
}

export type CameraShakePreset = 'none' | 'handheld' | 'impact' | 'cinematic' | 'earthquake';

export interface CameraTimelineItem extends TimelineItemBase {
  readonly type: 'camera';
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly rotationDeg: number;
  readonly focalLengthMm: number;
  readonly dofBlurPx: number;
  readonly shakePreset: CameraShakePreset;
  readonly shakeIntensity: number;
  readonly shakeFrequency: number;
  readonly lensDistortion: number;
}

export interface OverlayTimelineItem extends TimelineItemBase {
  readonly type: 'overlay';
}

export type CreditsLayoutMode =
  | 'vertical-scroll'
  | 'two-column'
  | 'multi-column'
  | 'lateral'
  | 'featured-titles'
  | 'minimal'
  | 'media-showcase'
  | 'sections';

export type CreditsMotionMode =
  | 'vertical-scroll'
  | 'horizontal-scroll'
  | 'block-appear'
  | 'progressive-reveal'
  | 'fade'
  | 'row-by-row';

export interface CreditRow {
  readonly id: string;
  readonly role: string;
  readonly name: string;
}

export interface CreditBlock {
  readonly id: string;
  readonly title: string;
  readonly columns: number; // 1..4
  readonly rows: ReadonlyArray<CreditRow>;
  readonly mediaId?: string | null;
  readonly decorativeAccent?: boolean;
  readonly pauseAfterSec?: number;
}

export interface CreditsConfig {
  readonly layout: CreditsLayoutMode;
  readonly motion: CreditsMotionMode;
  readonly blocks: ReadonlyArray<CreditBlock>;
  readonly fontFamily: string;
  readonly titleSizePx: number;
  readonly rowSizePx: number;
  readonly titleColor: string;
  readonly roleColor: string;
  readonly nameColor: string;
  readonly accentColor: string;
  readonly backgroundColor: string;
  readonly align: 'left' | 'center' | 'right';
  readonly rowSpacingPx: number;
  readonly blockSpacingPx: number;
  readonly blockDelaySec: number;
  readonly globalSpeed: number;
}

export type EndSequenceTemplateId =
  | 'cinematic-end'
  | 'recommended-videos'
  | 'end-credits'
  | 'minimal-end'
  | 'animated-logo'
  | 'photo-collage'
  | 'multi-video-windows'
  | 'credits-and-media';

export interface CompositionTimelineItem extends TimelineItemBase {
  readonly type: 'composition';
  readonly nestedTimelineId: string;
  readonly creditsConfig?: CreditsConfig;
  readonly endSequenceTemplate?: EndSequenceTemplateId;
}

export type TimelineItem =
  | VideoTimelineItem
  | AudioTimelineItem
  | ImageTimelineItem
  | TextTimelineItem
  | ShapeTimelineItem
  | ChartTimelineItem
  | CaptionTimelineItem
  | BackgroundTimelineItem
  | VisualizerTimelineItem
  | AdjustmentTimelineItem
  | ParticleTimelineItem
  | CameraTimelineItem
  | OverlayTimelineItem
  | CompositionTimelineItem;

/**
 * Named timeline section (grouping) that can be independently duplicated
 * with all member clips, relative timing, effects, transitions, and properties.
 */
export interface TimelineSection {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly startTicks: Tick;
  readonly endTicks: Tick;
  readonly clipIds: ReadonlyArray<string>;
}

export type TimelineMarkerKind = 'beat' | 'downbeat' | 'section' | 'manual';

export interface TimelineMarker {
  readonly id: string;
  readonly timeTicks: Tick;
  readonly label: string;
  readonly color: string;
  readonly kind: TimelineMarkerKind;
}

export interface TimelineState {
  readonly id: string;
  readonly name: string;
  readonly tracks: ReadonlyArray<TimelineTrack>;
  readonly items: ReadonlyArray<TimelineItem>;
  readonly sections?: ReadonlyArray<TimelineSection>;
  readonly markers?: ReadonlyArray<TimelineMarker>;
  readonly zoomPixelsPerSecond: number;
  readonly snappingEnabled: boolean;
}
