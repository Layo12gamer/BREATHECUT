import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Crop,
  Film,
  Grid3x3,
  GripHorizontal,
  Lasso,
  Maximize2,
  Minimize2,
  Move,
  Palette,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  Scan,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { openEditorContextMenu } from '../components/EditorContextMenu';
import {
  CHECKERBOARD_CSS,
  describeProjectBackground,
  projectBackgroundToCss,
  resolveProjectBackground,
} from '../core/project/backgrounds';
import { PlaybackClock } from '../core/playback/clock';
import { computeTimelineDurationTicks, getActiveItemsAtTick } from '../core/timeline/operations';
import { formatTimecode, ticksToSeconds } from '../core/timeline/timebase';
import {
  evaluateCornerPin,
  hasKeyframes,
  sharedAnimationEngine,
} from '../engines/animation/AnimationEngine';
import { AudioEngine } from '../engines/audio/AudioEngine';
import { PreviewEngine } from '../engines/preview/PreviewEngine';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import type { ClipCrop, CornerPinOffsets } from '../types/timeline';

type DragKind =
  | { kind: 'move'; startClientX: number; startClientY: number; origX: number; origY: number }
  | { kind: 'scale'; startClientX: number; startClientY: number; origScaleX: number; origScaleY: number }
  | { kind: 'rotate'; startAngleDeg: number; origRotDeg: number; centerX: number; centerY: number }
  | {
      kind: 'corner-pin';
      corner: 'tl' | 'tr' | 'br' | 'bl';
      origOffset: readonly [number, number];
      startClientX: number;
      startClientY: number;
    }
  | {
      kind: 'crop-edge';
      edge: 'top' | 'right' | 'bottom' | 'left';
      origCrop: ClipCrop;
      startClientX: number;
      startClientY: number;
    };

const DEFAULT_CROP: ClipCrop = { top: 0, right: 0, bottom: 0, left: 0, lockAspect: false };

export function PreviewMonitor() {
  const project = useEditorStore((s) => s.project);
  const activeTimeline = useEditorStore((s) => s.getActiveTimeline());
  const activeCompositionId = useEditorStore((s) => s.activeCompositionId);
  const audioAnalyses = useEditorStore((s) => s.audioAnalyses);
  const globalEffectsBypass = useEditorStore((s) => s.globalEffectsBypass);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const previewUrls = useEditorStore((s) => s.previewUrls);
  const viewerZoom = useEditorStore((s) => s.viewerZoom);
  const selection = useEditorStore((s) => s.selection);
  const previewEditMode = useEditorStore((s) => s.previewEditMode);
  const previewDetached = useEditorStore((s) => s.previewDetached);
  const previewWindowMode = useEditorStore((s) => s.previewWindowMode);
  const autoKeyframe = useEditorStore((s) => s.autoKeyframe);
  const activeMaskIdForDraw = useEditorStore((s) => s.activeMaskIdForDraw);

  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const togglePlayPause = useEditorStore((s) => s.togglePlayPause);
  const stepPlayheadFrames = useEditorStore((s) => s.stepPlayheadFrames);
  const setViewerZoom = useEditorStore((s) => s.setViewerZoom);
  const setPreviewEditMode = useEditorStore((s) => s.setPreviewEditMode);
  const setPreviewDetached = useEditorStore((s) => s.setPreviewDetached);
  const setPreviewWindowMode = useEditorStore((s) => s.setPreviewWindowMode);
  const setAutoKeyframe = useEditorStore((s) => s.setAutoKeyframe);
  const setActiveMaskIdForDraw = useEditorStore((s) => s.setActiveMaskIdForDraw);
  const updateClip = useEditorStore((s) => s.updateClip);
  const updateMaskInClip = useEditorStore((s) => s.updateMaskInClip);
  const upsertClipKeyframe = useEditorStore((s) => s.upsertClipKeyframe);
  const registerFrameCapturer = useEditorStore((s) => s.registerFrameCapturer);
  const setSelection = useEditorStore((s) => s.setSelection);
  const openNestedComposition = useEditorStore((s) => s.openNestedComposition);
  const exitNestedComposition = useEditorStore((s) => s.exitNestedComposition);
  const setCreditsModalClipId = useEditorStore((s) => s.setCreditsModalClipId);
  const setEndSequenceModalClipId = useEditorStore((s) => s.setEndSequenceModalClipId);
  const notify = useEditorStore((s) => s.notify);

  const loopPlayback = usePreferencesStore((s) => s.preferences.loopPlayback);
  const masterVolume = usePreferencesStore((s) => s.preferences.masterVolume);
  const showSafeGuides = usePreferencesStore((s) => s.preferences.showSafeGuides);
  const previewQuality = usePreferencesStore((s) => s.preferences.previewQuality);
  const updatePrefs = usePreferencesStore((s) => s.updatePreferences);
  const qualityScale = previewQuality === 'fast' ? 0.5 : previewQuality === 'balanced' ? 0.75 : 1;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const clockRef = useRef<PlaybackClock | null>(null);
  const mediaElementsRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const dragRef = useRef<DragKind | null>(null);

  const [muted, setMuted] = useState(false);
  const [missingActiveCount, setMissingActiveCount] = useState(0);
  const [mediaRevision, setMediaRevision] = useState(0);

  // Floating window position & size
  const [floatPos, setFloatPos] = useState({ x: 80, y: 68 });
  const [floatSize, setFloatSize] = useState({ w: 560, h: 380 });

  // Lasso/Polygon drawing points in normalized [0..1] coords
  const [lassoPoints, setLassoPoints] = useState<Array<[number, number]>>([]);

  useEffect(() => {
    if (previewEditMode !== 'lasso-crop' && previewEditMode !== 'lasso-mask') {
      setLassoPoints([]);
    }
  }, [previewEditMode]);

  const timelineDuration = useMemo(
    () => computeTimelineDurationTicks(activeTimeline),
    [activeTimeline]
  );

  const mediaMap = useMemo(
    () => new Map(project.media.map((m) => [m.id, m])),
    [project.media]
  );

  const activeItems = useMemo(
    () => getActiveItemsAtTick(activeTimeline, playheadTicks),
    [activeTimeline, playheadTicks]
  );

  const trackMap = useMemo(
    () => new Map(activeTimeline.tracks.map((t) => [t.id, t])),
    [activeTimeline.tracks]
  );

  const selectedClip = useMemo(() => {
    const id = selection.kind === 'clip' || selection.kind === 'effect' ? selection.clipId : null;
    if (!id) return null;
    const item = activeTimeline.items.find((i) => i.id === id) ?? null;
    if (!item || item.type === 'audio' || item.locked) return null;
    if (playheadTicks < item.startTicks || playheadTicks > item.startTicks + item.durationTicks) return null;
    return item;
  }, [selection, activeTimeline.items, playheadTicks]);

  const hasAnyClips = activeTimeline.items.length > 0;
  const activeComp = activeCompositionId
    ? project.compositions?.find((c) => c.id === activeCompositionId) ?? null
    : null;
  const { width: canvasW, height: canvasH } = project.settings.resolution;
  const aspectStyle = { aspectRatio: `${canvasW} / ${canvasH}` };
  const resolvedBg = useMemo(
    () => resolveProjectBackground(project.settings),
    [project.settings]
  );
  const bgSwatchCss = useMemo(() => projectBackgroundToCss(resolvedBg), [resolvedBg]);

  useEffect(() => {
    const engine = new PreviewEngine();
    engineRef.current = engine;
    audioEngineRef.current = new AudioEngine();
    clockRef.current = new PlaybackClock();

    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }
    registerFrameCapturer(() => engine.captureCurrentFrameDataUrl(480));

    const mediaElements = mediaElementsRef.current;
    const audioElements = audioElementsRef.current;

    return () => {
      registerFrameCapturer(null);
      clockRef.current?.stop();
      engine.dispose();
      audioEngineRef.current?.dispose();
      mediaElements.forEach((el) => {
        if (el instanceof HTMLVideoElement) {
          el.pause();
          el.removeAttribute('src');
        }
      });
      mediaElements.clear();
      audioElements.forEach((el) => {
        el.pause();
        el.removeAttribute('src');
      });
      audioElements.clear();
    };
  }, [registerFrameCapturer]);

  useEffect(() => {
    const visualMap = mediaElementsRef.current;
    const audioMap = audioElementsRef.current;
    const activeIds = new Set(project.media.map((m) => m.id));

    for (const [id, el] of visualMap.entries()) {
      if (!activeIds.has(id) || !previewUrls[id]) {
        if (el instanceof HTMLVideoElement) {
          el.pause();
          el.removeAttribute('src');
        }
        visualMap.delete(id);
      }
    }

    for (const [id, el] of audioMap.entries()) {
      if (!activeIds.has(id) || !previewUrls[id]) {
        el.pause();
        el.removeAttribute('src');
        audioMap.delete(id);
      }
    }

    for (const media of project.media) {
      const url = previewUrls[media.id];
      if (!url || media.availability === 'missing' || media.availability === 'unsupported') continue;

      if (media.type === 'video' && !visualMap.has(media.id)) {
        const video = document.createElement('video');
        video.src = url;
        video.preload = 'auto';
        video.playsInline = true;
        video.onloadeddata = () => setMediaRevision((r) => r + 1);
        video.onseeked = () => setMediaRevision((r) => r + 1);
        visualMap.set(media.id, video);
      } else if (media.type === 'image' && !visualMap.has(media.id)) {
        const img = new Image();
        img.src = url;
        img.onload = () => setMediaRevision((r) => r + 1);
        visualMap.set(media.id, img);
      } else if (media.type === 'audio' && !audioMap.has(media.id)) {
        const audio = document.createElement('audio');
        audio.src = url;
        audio.preload = 'auto';
        audioMap.set(media.id, audio);
      }
    }
  }, [project.media, previewUrls]);

  useEffect(() => {
    const clock = clockRef.current;
    if (!clock) return;

    if (!isPlaying) {
      clock.stop();
      mediaElementsRef.current.forEach((el) => {
        if (el instanceof HTMLVideoElement && !el.paused) el.pause();
      });
      audioElementsRef.current.forEach((el) => {
        if (!el.paused) el.pause();
      });
      return;
    }

    const duration = computeTimelineDurationTicks(useEditorStore.getState().getActiveTimeline());
    if (duration <= 0) {
      setIsPlaying(false);
      return;
    }

    clock.start({
      initialTicks: useEditorStore.getState().playheadTicks,
      maxTicks: duration,
      frameRate: useEditorStore.getState().project.settings.frameRate,
      onTick: (ticks) => setPlayheadTicks(ticks, false),
      onEnd: () => {
        if (usePreferencesStore.getState().preferences.loopPlayback) {
          setPlayheadTicks(0, true);
          setIsPlaying(false);
          window.setTimeout(() => setIsPlaying(true), 20);
        } else {
          setIsPlaying(false);
        }
      },
    });

    return () => {
      clock.stop();
    };
  }, [isPlaying, setIsPlaying, setPlayheadTicks]);

  useEffect(() => {
    const engine = engineRef.current;
    const audioEngine = audioEngineRef.current;
    if (!engine) return;

    audioEngine?.setMasterMuted(muted);
    audioEngine?.setMasterVolume(masterVolume);
    const activeIds = new Set<string>();

    for (const item of activeItems) {
      if (!item.sourceMediaId) continue;
      const track = trackMap.get(item.trackId);
      const isItemMuted = muted || Boolean(track?.muted) || item.audio.muted;
      const localTicks = Math.max(0, playheadTicks - item.startTicks);
      const localSec = ticksToSeconds(localTicks);
      const remainingSec = ticksToSeconds(item.startTicks + item.durationTicks - playheadTicks);
      const sourceOffsetSeconds = ticksToSeconds(item.sourceInTicks + localTicks);

      const evalGainDb = sharedAnimationEngine.evaluateProperty(item, 'audio.gainDb', localTicks, item.audio.gainDb);
      let fadeMul = 1;
      const fi = item.audio.fadeInSec ?? 0;
      const fo = item.audio.fadeOutSec ?? 0;
      if (fi > 0 && localSec < fi) fadeMul *= Math.max(0, localSec / fi);
      if (fo > 0 && remainingSec < fo) fadeMul *= Math.max(0, remainingSec / fo);

      const fadeFx = item.effects.find((fx) => fx.enabled && fx.effectId === 'audio-fade');
      if (fadeFx) {
        const fadeIn = Number(fadeFx.parameters.fadeInSec ?? 0);
        const fadeOut = Number(fadeFx.parameters.fadeOutSec ?? 0);
        if (fadeIn > 0 && localSec < fadeIn) fadeMul *= Math.max(0, localSec / fadeIn);
        if (fadeOut > 0 && remainingSec < fadeOut) fadeMul *= Math.max(0, remainingSec / fadeOut);
      }

      const trackVol = track?.volume ?? 1;
      const gainLinear = Math.max(
        0,
        Math.min(2, Math.pow(10, evalGainDb / 20) * trackVol * masterVolume * fadeMul)
      );

      if (item.type === 'video') {
        activeIds.add(item.sourceMediaId);
        const el = mediaElementsRef.current.get(item.sourceMediaId);
        if (el instanceof HTMLVideoElement) {
          audioEngine?.applyElementSettings(el, item.audio, gainLinear, isItemMuted);
          const drift = Math.abs(el.currentTime - sourceOffsetSeconds);
          if (drift > (isPlaying ? 0.16 : 0.03)) {
            try {
              el.currentTime = Math.max(0, sourceOffsetSeconds);
            } catch {
              // Ignore seek before ready
            }
          }
          if (isPlaying && el.paused) void el.play().catch(() => {});
          else if (!isPlaying && !el.paused) el.pause();
        }
      } else if (item.type === 'audio') {
        activeIds.add(item.sourceMediaId);
        const el = audioElementsRef.current.get(item.sourceMediaId);
        if (el) {
          audioEngine?.applyElementSettings(el, item.audio, gainLinear, isItemMuted);
          const drift = Math.abs(el.currentTime - sourceOffsetSeconds);
          if (drift > (isPlaying ? 0.18 : 0.04)) {
            try {
              el.currentTime = Math.max(0, sourceOffsetSeconds);
            } catch {
              // Ignore
            }
          }
          if (isPlaying && el.paused) void el.play().catch(() => {});
          else if (!isPlaying && !el.paused) el.pause();
        }
      }
    }

    mediaElementsRef.current.forEach((el, id) => {
      if (el instanceof HTMLVideoElement && !activeIds.has(id) && !el.paused) el.pause();
    });
    audioElementsRef.current.forEach((el, id) => {
      if (!activeIds.has(id) && !el.paused) el.pause();
    });

    const status = engine.renderFrame({
      project,
      playheadTicks,
      activeItems,
      mediaMap,
      mediaElements: mediaElementsRef.current,
      isPlaying,
      audioAnalyses,
      globalEffectsBypass,
      activeTimeline,
      qualityScale,
    });
    setMissingActiveCount(status.missingClipCount);
  }, [
    project,
    activeTimeline,
    playheadTicks,
    isPlaying,
    muted,
    masterVolume,
    activeItems,
    mediaMap,
    trackMap,
    mediaRevision,
    audioAnalyses,
    globalEffectsBypass,
    qualityScale,
  ]);

  const recordAutoKf = (clipId: string, prop: string, val: number) => {
    if (!autoKeyframe || !selectedClip) return;
    if (hasKeyframes(selectedClip, prop)) {
      upsertClipKeyframe(clipId, prop, val);
    }
  };

  const handleOverlayPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const box = stageBoxRef.current;
    if (!drag || !box || !selectedClip) return;
    const rect = box.getBoundingClientRect();
    const scaleFactorX = canvasW / Math.max(1, rect.width);
    const scaleFactorY = canvasH / Math.max(1, rect.height);

    if (drag.kind === 'move') {
      const dx = (e.clientX - drag.startClientX) * scaleFactorX;
      const dy = (e.clientY - drag.startClientY) * scaleFactorY;
      const nextX = Math.round(drag.origX + dx);
      const nextY = Math.round(drag.origY + dy);
      updateClip(selectedClip.id, {
        transform: { ...selectedClip.transform, x: nextX, y: nextY },
      });
      recordAutoKf(selectedClip.id, 'transform.x', nextX);
      recordAutoKf(selectedClip.id, 'transform.y', nextY);
    } else if (drag.kind === 'scale') {
      const dx = (e.clientX - drag.startClientX) / Math.max(60, rect.width * 0.45);
      const next = Math.max(0.1, Math.min(4, Number((drag.origScaleX + dx).toFixed(2))));
      updateClip(selectedClip.id, {
        transform: { ...selectedClip.transform, scaleX: next, scaleY: next },
      });
      recordAutoKf(selectedClip.id, 'transform.scaleX', next);
      recordAutoKf(selectedClip.id, 'transform.scaleY', next);
    } else if (drag.kind === 'rotate') {
      const ang = (Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX) * 180) / Math.PI;
      const rot = Math.round(drag.origRotDeg + (ang - drag.startAngleDeg));
      const normalized = ((rot + 180) % 360 + 360) % 360 - 180;
      updateClip(selectedClip.id, {
        transform: { ...selectedClip.transform, rotationDeg: normalized },
      });
      recordAutoKf(selectedClip.id, 'transform.rotationDeg', normalized);
    } else if (drag.kind === 'corner-pin') {
      const dx = (e.clientX - drag.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - drag.startClientY) / Math.max(1, rect.height);
      const curPin: CornerPinOffsets = selectedClip.transform.cornerPin ?? {
        tl: [0, 0],
        tr: [0, 0],
        br: [0, 0],
        bl: [0, 0],
      };
      const nx = Number((drag.origOffset[0] + dx).toFixed(3));
      const ny = Number((drag.origOffset[1] + dy).toFixed(3));
      updateClip(selectedClip.id, {
        transform: {
          ...selectedClip.transform,
          cornerPinEnabled: true,
          cornerPin: {
            ...curPin,
            [drag.corner]: [nx, ny],
          },
        },
      });
      recordAutoKf(selectedClip.id, `cornerPin.${drag.corner}.x`, nx);
      recordAutoKf(selectedClip.id, `cornerPin.${drag.corner}.y`, ny);
    } else if (drag.kind === 'crop-edge') {
      const dx = (e.clientX - drag.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - drag.startClientY) / Math.max(1, rect.height);
      const nextCrop = { ...drag.origCrop };
      if (drag.edge === 'left') nextCrop.left = Math.max(0, Math.min(0.45, Number((drag.origCrop.left + dx).toFixed(3))));
      if (drag.edge === 'right') nextCrop.right = Math.max(0, Math.min(0.45, Number((drag.origCrop.right - dx).toFixed(3))));
      if (drag.edge === 'top') nextCrop.top = Math.max(0, Math.min(0.45, Number((drag.origCrop.top + dy).toFixed(3))));
      if (drag.edge === 'bottom') nextCrop.bottom = Math.max(0, Math.min(0.45, Number((drag.origCrop.bottom - dy).toFixed(3))));
      updateClip(selectedClip.id, {
        transform: { ...selectedClip.transform, crop: nextCrop },
      });
    }
  };

  const endOverlayDrag = () => {
    dragRef.current = null;
  };

  const handleStageLassoClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!selectedClip) return;
    if (previewEditMode !== 'lasso-crop' && previewEditMode !== 'lasso-mask') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, Number(((e.clientX - rect.left) / Math.max(1, rect.width)).toFixed(3))));
    const ny = Math.max(0, Math.min(1, Number(((e.clientY - rect.top) / Math.max(1, rect.height)).toFixed(3))));
    setLassoPoints((pts) => [...pts, [nx, ny]]);
  };

  const commitLasso = () => {
    if (!selectedClip || lassoPoints.length < 3) {
      notify('warning', 'Faltan puntos', 'Coloca al menos 3 puntos en el visor para cerrar la forma.');
      return;
    }
    if (previewEditMode === 'lasso-crop') {
      const curCrop = selectedClip.transform.crop ?? DEFAULT_CROP;
      updateClip(
        selectedClip.id,
        {
          transform: {
            ...selectedClip.transform,
            crop: { ...curCrop, mode: 'lasso', lassoPoints },
          },
        },
        'Aplicar recorte con lazo'
      );
      notify('info', 'Recorte aplicado', 'Se aplicó la selección de lazo al clip.');
    } else if (previewEditMode === 'lasso-mask') {
      const maskId = activeMaskIdForDraw ?? selectedClip.masks?.[0]?.id;
      if (maskId) {
        const centeredPoints = lassoPoints.map(([x, y]) => [
          Number((x - 0.5).toFixed(3)),
          Number((y - 0.5).toFixed(3)),
        ] as const);
        updateMaskInClip(selectedClip.id, maskId, { kind: 'lasso', points: centeredPoints, enabled: true });
        notify('info', 'Máscara aplicada', 'Se guardó el contorno de lazo en la máscara.');
      }
      setActiveMaskIdForDraw(null);
    }
    setLassoPoints([]);
    setPreviewEditMode('transform');
  };

  // Floating window drag handlers
  const handleFloatHeaderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!previewDetached || previewWindowMode === 'fullscreen') return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...floatPos };
    const onMove = (ev: PointerEvent) => {
      setFloatPos({
        x: Math.max(8, Math.min(window.innerWidth - 180, orig.x + (ev.clientX - startX))),
        y: Math.max(8, Math.min(window.innerHeight - 120, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleFloatResizePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!previewDetached || previewWindowMode === 'fullscreen') return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...floatSize };
    const onMove = (ev: PointerEvent) => {
      setFloatSize({
        w: Math.max(360, Math.min(window.innerWidth - 24, orig.w + (ev.clientX - startX))),
        h: Math.max(250, Math.min(window.innerHeight - 24, orig.h + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const localTicks = selectedClip ? Math.max(0, playheadTicks - selectedClip.startTicks) : 0;
  const activePin = selectedClip ? evaluateCornerPin(selectedClip, localTicks) : null;
  const activeCrop = selectedClip?.transform.crop ?? DEFAULT_CROP;

  const zoomStyle =
    viewerZoom === 0
      ? aspectStyle
      : {
          ...aspectStyle,
          width: `${Math.round(viewerZoom * 100)}%`,
          maxWidth: 'none',
          maxHeight: 'none',
          height: 'auto',
        };

  const isFullscreen = previewWindowMode === 'fullscreen';
  const containerClass = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[var(--bc-bg-stage)]'
    : previewDetached
      ? 'fixed z-40 flex flex-col bg-[var(--bc-bg-stage)] border border-[var(--bc-border-strong)] rounded-xl shadow-2xl overflow-hidden'
      : 'flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bc-bg-stage)]';

  const containerStyle = isFullscreen
    ? undefined
    : previewDetached
      ? {
          left: floatPos.x,
          top: floatPos.y,
          width: previewWindowMode === 'expanded' ? Math.min(900, window.innerWidth - 40) : floatSize.w,
          height: previewWindowMode === 'expanded' ? Math.min(580, window.innerHeight - 60) : floatSize.h,
        }
      : undefined;

  return (
    <section aria-label="Visor de vídeo" className={containerClass} style={containerStyle}>
      {/* Compact viewer tool & window header */}
      <div
        onPointerDown={handleFloatHeaderPointerDown}
        className={`h-9 shrink-0 flex items-center justify-between gap-2 px-2.5 bg-[var(--bc-bg-panel)] border-b border-[var(--bc-border)] select-none ${
          previewDetached && !isFullscreen ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
          {previewDetached && !isFullscreen && (
            <GripHorizontal className="w-3.5 h-3.5 text-[var(--bc-text-muted)] shrink-0 mr-0.5" />
          )}
          <div className="flex items-center gap-0.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] p-0.5">
            {([
              { mode: 'transform' as const, label: 'Mover', Icon: Move },
              { mode: 'crop' as const, label: 'Recortar', Icon: Crop },
              { mode: 'corner-pin' as const, label: 'Perspectiva', Icon: Scan },
              { mode: 'lasso-crop' as const, label: 'Lazo', Icon: Lasso },
            ]).map(({ mode, label, Icon }) => {
              const active =
                previewEditMode === mode ||
                (mode === 'lasso-crop' && previewEditMode === 'lasso-mask');
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setPreviewEditMode(mode);
                    if (mode === 'corner-pin' && selectedClip && !selectedClip.transform.cornerPinEnabled) {
                      updateClip(selectedClip.id, {
                        transform: {
                          ...selectedClip.transform,
                          cornerPinEnabled: true,
                          cornerPin: selectedClip.transform.cornerPin ?? {
                            tl: [0, 0],
                            tr: [0, 0],
                            br: [0, 0],
                            bl: [0, 0],
                          },
                        },
                      });
                    }
                  }}
                  title={label}
                  style={
                    active
                      ? { background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }
                      : undefined
                  }
                  className={`h-6 px-1.5 rounded flex items-center gap-1 text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? ''
                      : 'text-[var(--bc-text-secondary)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setAutoKeyframe(!autoKeyframe)}
            title="Auto-keyframe: al arrastrar una propiedad ya animada, se guarda automáticamente una clave en el cabezal"
            style={
              autoKeyframe
                ? {
                    borderColor: 'var(--bc-accent)',
                    backgroundColor: 'var(--bc-accent-soft)',
                    color: 'var(--bc-accent-text)',
                  }
                : undefined
            }
            className={`h-6 px-2 rounded border text-[10.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              autoKeyframe
                ? ''
                : 'border-[var(--bc-border)] text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
            }`}
          >
            <span>{autoKeyframe ? '◆' : '◇'}</span>
            <span className="hidden lg:inline">Auto-clave</span>
          </button>

          <button
            type="button"
            onClick={() => updatePrefs({ showSafeGuides: !showSafeGuides })}
            title="Mostrar guías de tercios y área segura"
            style={
              showSafeGuides
                ? {
                    borderColor: 'var(--bc-accent)',
                    backgroundColor: 'var(--bc-accent-soft)',
                    color: 'var(--bc-accent-text)',
                  }
                : undefined
            }
            className={`h-6 px-2 rounded border text-[10.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
              showSafeGuides
                ? ''
                : 'border-[var(--bc-border)] text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)]'
            }`}
          >
            <Grid3x3 className="w-3 h-3" />
            <span className="hidden xl:inline">Guías</span>
          </button>
        </div>

        {/* Canvas background shortcut + Nested comp indicator + Window detach / expand / fullscreen controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeComp && (
            <button
              type="button"
              onClick={exitNestedComposition}
              title="Salir de la composición anidada y volver a la línea de tiempo principal"
              className="h-6 px-2 rounded border border-[var(--bc-accent)] bg-[var(--bc-accent-soft)] text-[var(--bc-accent-text)] text-[10.5px] font-medium whitespace-nowrap"
            >
              Comp: {activeComp.name} · Salir
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelection({ kind: 'project' })}
            title={`Fondo del lienzo: ${describeProjectBackground(resolvedBg)} · ${canvasW}×${canvasH} (clic para editar)`}
            className="hidden sm:flex items-center gap-1.5 h-6 px-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] text-[10.5px] text-[var(--bc-text-secondary)] whitespace-nowrap"
          >
            <span
              className="w-3 h-3 rounded-sm border border-[var(--bc-border-strong)] shrink-0"
              style={{ background: bgSwatchCss }}
            />
            <Palette className="w-3 h-3 opacity-70 hidden xl:inline" />
            <span className="font-mono-tabular text-[10px]">
              {canvasW}×{canvasH}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (previewDetached) {
                setPreviewDetached(false);
                if (previewWindowMode === 'expanded') setPreviewWindowMode('normal');
              } else {
                setPreviewDetached(true);
              }
            }}
            title={previewDetached ? 'Acoplar visor al editor' : 'Desacoplar en ventana flotante'}
            style={
              previewDetached
                ? {
                    borderColor: 'var(--bc-accent)',
                    backgroundColor: 'var(--bc-accent-soft)',
                    color: 'var(--bc-accent-text)',
                  }
                : undefined
            }
            className={`h-6 px-1.5 rounded border text-[10.5px] flex items-center gap-1 transition-colors ${
              previewDetached
                ? ''
                : 'border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]'
            }`}
          >
            <PictureInPicture2 className="w-3 h-3" />
            <span className="hidden xl:inline">{previewDetached ? 'Acoplar' : 'Flotar'}</span>
          </button>

          {previewDetached && !isFullscreen && (
            <button
              type="button"
              onClick={() => setPreviewWindowMode(previewWindowMode === 'expanded' ? 'normal' : 'expanded')}
              title={previewWindowMode === 'expanded' ? 'Tamaño normal' : 'Ampliar ventana'}
              className="h-6 w-6 flex items-center justify-center rounded border border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
            >
              {previewWindowMode === 'expanded' ? (
                <Minimize2 className="w-3 h-3" />
              ) : (
                <Maximize2 className="w-3 h-3" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setPreviewWindowMode(isFullscreen ? 'normal' : 'fullscreen')}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="h-6 w-6 flex items-center justify-center rounded border border-[var(--bc-border)] text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Scrollable stage supporting viewer zoom and interactive handles */}
      <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-4">
        <div
          ref={stageBoxRef}
          style={{
            ...zoomStyle,
            background: resolvedBg.kind === 'transparent' ? CHECKERBOARD_CSS : '#000000',
          }}
          onPointerMove={handleOverlayPointerMove}
          onPointerUp={endOverlayDrag}
          onPointerLeave={endOverlayDrag}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            openEditorContextMenu(e.clientX, e.clientY, selectedClip?.id ?? null);
          }}
          className={`relative border border-[var(--bc-border-strong)] shadow-2xl overflow-hidden flex items-center justify-center shrink-0 select-none ${
            viewerZoom === 0 ? 'max-w-full max-h-full h-full' : ''
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block object-contain" />

          {/* Safe-zone & rule-of-thirds overlay */}
          {showSafeGuides && (
            <div className="absolute inset-0 pointer-events-none z-10">
              <div className="absolute inset-[5%] border border-dashed border-white/25" />
              <div className="absolute inset-[10%] border border-dashed border-sky-300/30" />
              <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/18" />
              <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/18" />
              <div className="absolute top-1/3 left-0 right-0 h-px bg-white/18" />
              <div className="absolute top-2/3 left-0 right-0 h-px bg-white/18" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-px bg-white/40" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-px bg-white/40" />
            </div>
          )}

          {/* Interactive Transform Handles */}
          {selectedClip && !isPlaying && previewEditMode === 'transform' && (
            <div
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (selectedClip.type === 'composition') {
                  if (selectedClip.creditsConfig) setCreditsModalClipId(selectedClip.id);
                  else if (selectedClip.endSequenceTemplate) setEndSequenceModalClipId(selectedClip.id);
                  else openNestedComposition(selectedClip.nestedTimelineId);
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                dragRef.current = {
                  kind: 'move',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origX: selectedClip.transform.x,
                  origY: selectedClip.transform.y,
                };
              }}
              className="absolute border border-dashed cursor-move"
              style={{
                borderColor: 'var(--bc-accent)',
                left: `${50 + (selectedClip.transform.x / canvasW) * 100}%`,
                top: `${50 + (selectedClip.transform.y / canvasH) * 100}%`,
                width: `${Math.max(12, Math.min(100, selectedClip.transform.scaleX * 60))}%`,
                height: `${Math.max(12, Math.min(100, selectedClip.transform.scaleY * 60))}%`,
                transform: `translate(-50%, -50%) rotate(${selectedClip.transform.rotationDeg}deg)`,
              }}
            >
              {/* Rotate handle */}
              <div
                title="Arrastrar para rotar"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                  const cx = rect.left + rect.width / 2;
                  const cy = rect.top + rect.height / 2;
                  const startAngleDeg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
                  dragRef.current = {
                    kind: 'rotate',
                    startAngleDeg,
                    origRotDeg: selectedClip.transform.rotationDeg,
                    centerX: cx,
                    centerY: cy,
                  };
                }}
                className="w-3.5 h-3.5 rounded-full bg-white border-2 absolute -top-5 left-1/2 -translate-x-1/2 cursor-grab"
                style={{ borderColor: 'var(--bc-accent)' }}
              />
              {/* Bottom-right scale handle */}
              <div
                title="Arrastrar para escalar"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragRef.current = {
                    kind: 'scale',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origScaleX: selectedClip.transform.scaleX,
                    origScaleY: selectedClip.transform.scaleY,
                  };
                }}
                className="w-3 h-3 rounded-sm bg-white border-2 absolute -bottom-1.5 -right-1.5 cursor-nwse-resize"
                style={{ borderColor: 'var(--bc-accent)' }}
              />
            </div>
          )}

          {/* Interactive Crop Overlay */}
          {selectedClip && !isPlaying && previewEditMode === 'crop' && (
            <div className="absolute inset-0 pointer-events-none">
              {/* Shaded outside regions */}
              <div className="absolute left-0 right-0 top-0 bg-black/55" style={{ height: `${activeCrop.top * 100}%` }} />
              <div className="absolute left-0 right-0 bottom-0 bg-black/55" style={{ height: `${activeCrop.bottom * 100}%` }} />
              <div
                className="absolute left-0 bg-black/55"
                style={{
                  top: `${activeCrop.top * 100}%`,
                  bottom: `${activeCrop.bottom * 100}%`,
                  width: `${activeCrop.left * 100}%`,
                }}
              />
              <div
                className="absolute right-0 bg-black/55"
                style={{
                  top: `${activeCrop.top * 100}%`,
                  bottom: `${activeCrop.bottom * 100}%`,
                  width: `${activeCrop.right * 100}%`,
                }}
              />
              {/* Crop frame */}
              <div
                className="absolute border-2 border-white shadow-[0_0_0_1px_var(--bc-accent)]"
                style={{
                  top: `${activeCrop.top * 100}%`,
                  bottom: `${activeCrop.bottom * 100}%`,
                  left: `${activeCrop.left * 100}%`,
                  right: `${activeCrop.right * 100}%`,
                }}
              >
                {(['top', 'bottom', 'left', 'right'] as const).map((edge) => (
                  <div
                    key={edge}
                    title={`Arrastrar borde (${edge})`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      dragRef.current = {
                        kind: 'crop-edge',
                        edge,
                        origCrop: { ...activeCrop },
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                      };
                    }}
                    className={`pointer-events-auto absolute bg-[var(--bc-accent)] rounded-full ${
                      edge === 'top'
                        ? '-top-1.5 left-1/2 -translate-x-1/2 w-10 h-2 cursor-ns-resize'
                        : edge === 'bottom'
                          ? '-bottom-1.5 left-1/2 -translate-x-1/2 w-10 h-2 cursor-ns-resize'
                          : edge === 'left'
                            ? '-left-1.5 top-1/2 -translate-y-1/2 w-2 h-10 cursor-ew-resize'
                            : '-right-1.5 top-1/2 -translate-y-1/2 w-2 h-10 cursor-ew-resize'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Full Interactive 4-Corner Pin Overlay with quad grid */}
          {selectedClip && !isPlaying && previewEditMode === 'corner-pin' && activePin && (() => {
            const p = {
              tl: [Math.max(1, Math.min(99, activePin.tl[0] * 100)), Math.max(1, Math.min(99, activePin.tl[1] * 100))],
              tr: [Math.max(1, Math.min(99, 100 + activePin.tr[0] * 100)), Math.max(1, Math.min(99, activePin.tr[1] * 100))],
              br: [Math.max(1, Math.min(99, 100 + activePin.br[0] * 100)), Math.max(1, Math.min(99, 100 + activePin.br[1] * 100))],
              bl: [Math.max(1, Math.min(99, activePin.bl[0] * 100)), Math.max(1, Math.min(99, 100 + activePin.bl[1] * 100))],
            } as const;
            const midTop = [(p.tl[0] + p.tr[0]) / 2, (p.tl[1] + p.tr[1]) / 2];
            const midBot = [(p.bl[0] + p.br[0]) / 2, (p.bl[1] + p.br[1]) / 2];
            const midLeft = [(p.tl[0] + p.bl[0]) / 2, (p.tl[1] + p.bl[1]) / 2];
            const midRight = [(p.tr[0] + p.br[0]) / 2, (p.tr[1] + p.br[1]) / 2];

            const corners: Array<{ key: 'tl' | 'tr' | 'br' | 'bl'; label: string; x: number; y: number }> = [
              { key: 'tl', label: 'SI', x: p.tl[0], y: p.tl[1] },
              { key: 'tr', label: 'SD', x: p.tr[0], y: p.tr[1] },
              { key: 'br', label: 'ID', x: p.br[0], y: p.br[1] },
              { key: 'bl', label: 'II', x: p.bl[0], y: p.bl[1] },
            ];

            return (
              <>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <polygon
                    points={`${p.tl[0]},${p.tl[1]} ${p.tr[0]},${p.tr[1]} ${p.br[0]},${p.br[1]} ${p.bl[0]},${p.bl[1]}`}
                    fill="rgba(56, 189, 248, 0.08)"
                    stroke="#38BDF8"
                    strokeWidth="0.6"
                  />
                  <line x1={midTop[0]} y1={midTop[1]} x2={midBot[0]} y2={midBot[1]} stroke="rgba(56,189,248,0.45)" strokeWidth="0.35" strokeDasharray="1.5 1.5" />
                  <line x1={midLeft[0]} y1={midLeft[1]} x2={midRight[0]} y2={midRight[1]} stroke="rgba(56,189,248,0.45)" strokeWidth="0.35" strokeDasharray="1.5 1.5" />
                </svg>

                {corners.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    title={`Esquina ${c.label} — arrastra para deformar perspectiva`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      dragRef.current = {
                        kind: 'corner-pin',
                        corner: c.key,
                        origOffset: activePin[c.key],
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                      };
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border-2 text-[8.5px] font-bold text-[#0F172A] shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing"
                    style={{
                      borderColor: 'var(--bc-accent)',
                      left: `${c.x}%`,
                      top: `${c.y}%`,
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </>
            );
          })()}

          {/* Interactive Lasso / Polygon Drawing Overlay */}
          {selectedClip && !isPlaying && (previewEditMode === 'lasso-crop' || previewEditMode === 'lasso-mask') && (
            <>
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                onClick={handleStageLassoClick}
                className="absolute inset-0 w-full h-full cursor-crosshair bg-black/15"
              >
                {lassoPoints.length > 0 && (
                  <polygon
                    points={lassoPoints.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')}
                    fill="rgba(56, 189, 248, 0.2)"
                    stroke="#38BDF8"
                    strokeWidth="0.6"
                    strokeDasharray={lassoPoints.length < 3 ? '1.5 1.5' : undefined}
                  />
                )}
                {lassoPoints.map(([x, y], idx) => (
                  <circle
                    key={idx}
                    cx={x * 100}
                    cy={y * 100}
                    r={idx === 0 ? 1.5 : 1.1}
                    fill={idx === 0 ? '#FFFFFF' : '#38BDF8'}
                    stroke="#0F172A"
                    strokeWidth="0.35"
                  />
                ))}
              </svg>
              <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0F172A]/90 border border-[#38BDF8]/60 text-white text-[10.5px] shadow-xl">
                <span className="px-1 text-[#7DD3FC]">
                  {previewEditMode === 'lasso-mask' ? 'Máscara lazo' : 'Recorte lazo'}: {lassoPoints.length} pts
                </span>
                <button
                  type="button"
                  disabled={lassoPoints.length === 0}
                  onClick={() => setLassoPoints((p) => p.slice(0, -1))}
                  className="h-5 px-1.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center gap-0.5"
                >
                  <Undo2 className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  disabled={lassoPoints.length === 0}
                  onClick={() => setLassoPoints([])}
                  className="h-5 px-1.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center gap-0.5"
                  title="Reiniciar puntos"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  disabled={lassoPoints.length < 3}
                  onClick={commitLasso}
                  className="h-5 px-2 rounded bg-[#38BDF8] text-[#0F172A] font-semibold disabled:opacity-40 flex items-center gap-0.5"
                >
                  <Check className="w-3 h-3" />
                  <span>Aplicar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLassoPoints([]);
                    setActiveMaskIdForDraw(null);
                    setPreviewEditMode('transform');
                  }}
                  className="h-5 w-5 rounded hover:bg-white/20 flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </>
          )}

          {activeItems.filter((i) => i.type !== 'audio').length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
              <Film className="w-7 h-7 text-[#3C4352] mb-2.5 stroke-[1.4]" />
              <p className="text-[13px] font-medium text-[#8B93A3]">
                {hasAnyClips ? 'Sin capa visual en esta posición' : 'Línea de tiempo vacía'}
              </p>
              <p className="text-[11.5px] text-[#5C6475] mt-1 tabular-nums">
                {canvasW} × {canvasH} · {project.settings.frameRate.label}
              </p>
            </div>
          )}

          {missingActiveCount > 0 && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#2B1517]/95 border border-[#8C3A42] text-[11.5px] text-[#F5A3AA] pointer-events-none">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{missingActiveCount} clip(s) sin conexión</span>
            </div>
          )}
        </div>
      </div>

      {/* Transport & viewer zoom bar */}
      <div className="h-12 shrink-0 flex items-center justify-between gap-2 px-3 bg-[var(--bc-bg-rail)] border-t border-[var(--bc-border)] select-none">
        <div className="flex items-center gap-1 font-mono-tabular text-[11.5px] shrink-0">
          <span className="font-medium">{formatTimecode(playheadTicks, project.settings.frameRate)}</span>
          <span className="text-[var(--bc-text-muted)]">/</span>
          <span className="text-[var(--bc-text-muted)]">
            {formatTimecode(timelineDuration, project.settings.frameRate)}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={() => { setIsPlaying(false); setPlayheadTicks(0, true); }} title="Inicio (Home)" aria-label="Ir al inicio" className="h-8 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]">
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => stepPlayheadFrames(-1)} title="Fotograma anterior (←)" aria-label="Fotograma anterior" className="h-8 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]">
            <StepBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            disabled={!hasAnyClips}
            title={hasAnyClips ? 'Reproducir / Pausar (Espacio)' : 'Añade un clip para reproducir'}
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            className="h-8 w-9 flex items-center justify-center rounded disabled:opacity-35 transition-opacity"
            style={{
              background: 'var(--bc-button-fill)',
              color: 'var(--bc-button-contrast)',
            }}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button type="button" onClick={() => stepPlayheadFrames(1)} title="Siguiente fotograma (→)" aria-label="Siguiente fotograma" className="h-8 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]">
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => { setIsPlaying(false); setPlayheadTicks(timelineDuration, true); }} title="Final (End)" aria-label="Ir al final" className="h-8 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]">
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ loopPlayback: !loopPlayback })}
            title="Repetir reproducción"
            aria-label="Repetir reproducción"
            style={
              loopPlayback
                ? { color: 'var(--bc-accent-text)', backgroundColor: 'var(--bc-accent-soft)' }
                : undefined
            }
            className={`h-8 w-7 flex items-center justify-center rounded transition-colors ${
              loopPlayback ? '' : 'text-[var(--bc-text-muted)] hover:bg-[var(--bc-bg-hover)]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label="Zoom del visor"
            value={viewerZoom}
            onChange={(e) => setViewerZoom(Number(e.target.value))}
            className="h-7 px-1.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11px] tabular-nums"
          >
            <option value={0}>Ajustar</option>
            <option value={0.5}>50%</option>
            <option value={0.75}>75%</option>
            <option value={1}>100%</option>
            <option value={1.5}>150%</option>
            <option value={2}>200%</option>
          </select>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Activar sonido' : 'Silenciar vista previa'}
            aria-label={muted ? 'Activar sonido' : 'Silenciar vista previa'}
            className="h-8 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
            style={muted ? { color: 'var(--bc-danger-text)', backgroundColor: 'var(--bc-danger-bg)' } : undefined}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Bottom-right resize handle when detached */}
      {previewDetached && !isFullscreen && (
        <div
          onPointerDown={handleFloatResizePointerDown}
          title="Redimensionar ventana de vídeo"
          className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize"
          style={{
            background:
              'linear-gradient(135deg, transparent 45%, var(--bc-border-strong) 45%, var(--bc-border-strong) 60%, transparent 60%, transparent 75%, var(--bc-accent) 75%)',
          }}
        />
      )}
    </section>
  );
}
