import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Film,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlaybackClock } from '../core/playback/clock';
import { computeTimelineDurationTicks, getActiveItemsAtTick } from '../core/timeline/operations';
import { formatTimecode, ticksToSeconds } from '../core/timeline/timebase';
import { AudioEngine } from '../engines/audio/AudioEngine';
import { PreviewEngine } from '../engines/preview/PreviewEngine';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';

export function PreviewMonitor() {
  const project = useEditorStore((s) => s.project);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const previewUrls = useEditorStore((s) => s.previewUrls);
  const viewerZoom = useEditorStore((s) => s.viewerZoom);

  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const togglePlayPause = useEditorStore((s) => s.togglePlayPause);
  const stepPlayheadFrames = useEditorStore((s) => s.stepPlayheadFrames);
  const setViewerZoom = useEditorStore((s) => s.setViewerZoom);

  const loopPlayback = usePreferencesStore((s) => s.preferences.loopPlayback);
  const masterVolume = usePreferencesStore((s) => s.preferences.masterVolume);
  const updatePrefs = usePreferencesStore((s) => s.updatePreferences);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const clockRef = useRef<PlaybackClock | null>(null);
  const mediaElementsRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const [muted, setMuted] = useState(false);
  const [missingActiveCount, setMissingActiveCount] = useState(0);
  const [mediaRevision, setMediaRevision] = useState(0);

  const timelineDuration = useMemo(
    () => computeTimelineDurationTicks(project.timeline),
    [project.timeline]
  );

  const mediaMap = useMemo(
    () => new Map(project.media.map((m) => [m.id, m])),
    [project.media]
  );

  const activeItems = useMemo(
    () => getActiveItemsAtTick(project.timeline, playheadTicks),
    [project.timeline, playheadTicks]
  );

  const trackMap = useMemo(
    () => new Map(project.timeline.tracks.map((t) => [t.id, t])),
    [project.timeline.tracks]
  );

  const hasAnyClips = project.timeline.items.length > 0;
  const { width: canvasW, height: canvasH } = project.settings.resolution;
  const aspectStyle = { aspectRatio: `${canvasW} / ${canvasH}` };

  useEffect(() => {
    const engine = new PreviewEngine();
    engineRef.current = engine;
    audioEngineRef.current = new AudioEngine();
    clockRef.current = new PlaybackClock();

    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }

    const mediaElements = mediaElementsRef.current;
    const audioElements = audioElementsRef.current;

    return () => {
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
  }, []);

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
      if (!url || media.availability === 'missing' || media.availability === 'unsupported') {
        continue;
      }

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

    const duration = computeTimelineDurationTicks(useEditorStore.getState().project.timeline);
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
    if (!engine) return;

    audioEngineRef.current?.setMasterMuted(muted);
    audioEngineRef.current?.setMasterVolume(masterVolume);
    const activeIds = new Set<string>();

    for (const item of activeItems) {
      if (!item.sourceMediaId) continue;
      const track = trackMap.get(item.trackId);
      const isItemMuted = muted || Boolean(track?.muted) || item.audio.muted;
      const localSec = ticksToSeconds(playheadTicks - item.startTicks);
      const remainingSec = ticksToSeconds(item.startTicks + item.durationTicks - playheadTicks);
      const sourceOffsetSeconds = ticksToSeconds(item.sourceInTicks + (playheadTicks - item.startTicks));

      let fadeMul = 1;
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
        Math.min(1, Math.pow(10, item.audio.gainDb / 20) * trackVol * masterVolume * fadeMul)
      );

      if (item.type === 'video') {
        activeIds.add(item.sourceMediaId);
        const el = mediaElementsRef.current.get(item.sourceMediaId);
        if (el instanceof HTMLVideoElement) {
          el.muted = isItemMuted;
          el.volume = gainLinear;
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
          el.muted = isItemMuted;
          el.volume = gainLinear;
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
    });
    setMissingActiveCount(status.missingClipCount);
  }, [project, playheadTicks, isPlaying, muted, masterVolume, activeItems, mediaMap, trackMap, mediaRevision]);

  const zoomStyle =
    viewerZoom === 0
      ? aspectStyle
      : { ...aspectStyle, width: `${Math.round(viewerZoom * 100)}%`, maxWidth: 'none', maxHeight: 'none', height: 'auto' };

  return (
    <section
      aria-label="Visor de vídeo"
      className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--bc-bg-stage)]"
    >
      {/* Scrollable stage supporting viewer zoom */}
      <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-5">
        <div
          style={zoomStyle}
          className={`relative bg-black border border-[var(--bc-border)] shadow-2xl overflow-hidden flex items-center justify-center shrink-0 ${
            viewerZoom === 0 ? 'max-w-full max-h-full h-full' : ''
          }`}
        >
          <canvas ref={canvasRef} className="w-full h-full block object-contain" />

          {activeItems.filter((i) => i.type !== 'audio').length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
              <Film className="w-7 h-7 text-[#3C4352] mb-2.5 stroke-[1.4]" />
              <p className="text-[13px] font-medium text-[#8B93A3]">
                {hasAnyClips
                  ? 'Sin capa visual en esta posición'
                  : 'Línea de tiempo vacía'}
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
      <div className="h-12 shrink-0 flex items-center justify-between gap-3 px-4 bg-[var(--bc-bg-rail)] border-t border-[var(--bc-border)] select-none">
        <div className="flex items-center gap-1.5 font-mono-tabular text-[12px] shrink-0">
          <span className="font-medium">{formatTimecode(playheadTicks, project.settings.frameRate)}</span>
          <span className="text-[var(--bc-text-muted)]">/</span>
          <span className="text-[var(--bc-text-muted)]">
            {formatTimecode(timelineDuration, project.settings.frameRate)}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayheadTicks(0, true);
            }}
            title="Inicio (Home)"
            aria-label="Ir al inicio"
            className="h-8 w-8 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepPlayheadFrames(-1)}
            title="Fotograma anterior (←)"
            aria-label="Fotograma anterior"
            className="h-8 w-8 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <StepBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            disabled={!hasAnyClips}
            title={hasAnyClips ? 'Reproducir / Pausar (Espacio)' : 'Añade un clip para reproducir'}
            aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            className="h-8 w-9 flex items-center justify-center rounded text-white disabled:opacity-35 transition-opacity"
            style={{ backgroundColor: 'var(--bc-accent)' }}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => stepPlayheadFrames(1)}
            title="Siguiente fotograma (→)"
            aria-label="Siguiente fotograma"
            className="h-8 w-8 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayheadTicks(timelineDuration, true);
            }}
            title="Final (End)"
            aria-label="Ir al final"
            className="h-8 w-8 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ loopPlayback: !loopPlayback })}
            title="Repetir reproducción"
            aria-label="Repetir reproducción"
            className={`h-8 w-8 flex items-center justify-center rounded transition-colors ${
              loopPlayback
                ? 'text-[var(--bc-accent)] bg-[var(--bc-accent-soft)]'
                : 'text-[var(--bc-text-muted)] hover:bg-[var(--bc-bg-hover)]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Zoom del visor"
            value={viewerZoom}
            onChange={(e) => setViewerZoom(Number(e.target.value))}
            className="h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-[11.5px] tabular-nums"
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
            className="h-8 w-8 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)]"
            style={muted ? { color: 'var(--bc-danger-text)', backgroundColor: 'var(--bc-danger-bg)' } : undefined}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}
