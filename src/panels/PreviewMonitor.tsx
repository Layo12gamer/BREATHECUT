import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Film,
  Pause,
  Play,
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
import type { PreviewBackendKind } from '../types/engines';

export function PreviewMonitor() {
  const project = useEditorStore((s) => s.project);
  const playheadTicks = useEditorStore((s) => s.playheadTicks);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const previewUrls = useEditorStore((s) => s.previewUrls);

  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const togglePlayPause = useEditorStore((s) => s.togglePlayPause);
  const stepPlayheadFrames = useEditorStore((s) => s.stepPlayheadFrames);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PreviewEngine | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const clockRef = useRef<PlaybackClock | null>(null);
  const mediaElementsRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const [backend, setBackend] = useState<PreviewBackendKind>('none');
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

  // Initialize PreviewEngine, AudioEngine, and PlaybackClock once.
  useEffect(() => {
    const engine = new PreviewEngine();
    engineRef.current = engine;
    audioEngineRef.current = new AudioEngine();
    clockRef.current = new PlaybackClock();

    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
      setBackend(engine.backend);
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

  // Maintain pooled HTML media decoder elements only for currently linked readable assets.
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

  // Playback clock sync.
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
      onEnd: () => setIsPlaying(false),
    });

    return () => {
      clock.stop();
    };
  }, [isPlaying, setIsPlaying, setPlayheadTicks]);

  // Sync active media elements to playhead and compose frame via PreviewEngine.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    audioEngineRef.current?.setMasterMuted(muted);
    const activeIds = new Set<string>();

    for (const item of activeItems) {
      if (!item.sourceMediaId) continue;
      const track = trackMap.get(item.trackId);
      const isItemMuted = muted || Boolean(track?.muted) || item.audio.muted;
      const sourceOffsetSeconds = ticksToSeconds(item.sourceInTicks + (playheadTicks - item.startTicks));
      const gainLinear = Math.max(0, Math.min(1, Math.pow(10, item.audio.gainDb / 20)));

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
              // Ignore seek before metadata ready
            }
          }
          if (isPlaying && el.paused) {
            void el.play().catch(() => {
              // Browser autoplay policies may block unmuted playback prior to user gesture.
            });
          } else if (!isPlaying && !el.paused) {
            el.pause();
          }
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
          if (isPlaying && el.paused) {
            void el.play().catch(() => {});
          } else if (!isPlaying && !el.paused) {
            el.pause();
          }
        }
      }
    }

    // Pause inactive media elements.
    mediaElementsRef.current.forEach((el, id) => {
      if (el instanceof HTMLVideoElement && !activeIds.has(id) && !el.paused) {
        el.pause();
      }
    });
    audioElementsRef.current.forEach((el, id) => {
      if (!activeIds.has(id) && !el.paused) {
        el.pause();
      }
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
  }, [project, playheadTicks, isPlaying, muted, activeItems, mediaMap, trackMap, mediaRevision]);

  const backendLabel =
    backend === 'webgl2' ? 'WebGL2' : backend === 'canvas2d' ? 'Canvas 2D' : 'Initializing';

  return (
    <section
      aria-label="Preview monitor"
      className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#08090B]"
    >
      {/* Monitor canvas stage */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-5 overflow-hidden">
        <div
          className="relative max-w-full max-h-full w-full h-full flex items-center justify-center"
        >
          <div
            style={aspectStyle}
            className="relative max-w-full max-h-full h-full bg-black border border-[#1E2128] shadow-2xl overflow-hidden flex items-center justify-center"
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block object-contain"
            />

            {/* Honest empty project / empty frame overlay */}
            {activeItems.filter((i) => i.type !== 'audio').length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                <Film className="w-7 h-7 text-[#343A47] mb-2.5 stroke-[1.4]" />
                <p className="text-[13px] font-medium text-[#858D9D]">
                  {hasAnyClips
                    ? 'No visual clip at current playhead position'
                    : 'Project timeline is empty'}
                </p>
                <p className="text-[11.5px] text-[#555C6B] mt-1 tabular-nums">
                  {canvasW} × {canvasH} · {project.settings.frameRate.label}
                </p>
              </div>
            )}

            {missingActiveCount > 0 && (
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#2B1517]/95 border border-[#8C3A42] text-[11.5px] text-[#F5A3AA] pointer-events-none">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {missingActiveCount} offline clip{missingActiveCount === 1 ? '' : 's'} at playhead
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transport & timecode bar */}
      <div className="h-12 shrink-0 flex items-center justify-between gap-4 px-4 bg-[#111317] border-t border-[#252932] select-none">
        {/* Timecode readout */}
        <div className="flex items-center gap-2 min-w-0 font-mono-tabular text-[12.5px]">
          <span className="text-[#ECEDF0] font-medium">
            {formatTimecode(playheadTicks, project.settings.frameRate)}
          </span>
          <span className="text-[#4E5563]">/</span>
          <span className="text-[#6E7585]">
            {formatTimecode(timelineDuration, project.settings.frameRate)}
          </span>
        </div>

        {/* Playback buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayheadTicks(0, true);
            }}
            title="Go to start (Home)"
            aria-label="Go to start"
            className="h-8 w-8 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepPlayheadFrames(-1)}
            title="Previous frame (Left Arrow)"
            aria-label="Previous frame"
            className="h-8 w-8 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors"
          >
            <StepBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            disabled={!hasAnyClips}
            title={hasAnyClips ? 'Play / Pause (Space)' : 'Add a clip to the timeline to preview playback'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="h-8 w-9 flex items-center justify-center rounded bg-[#ECEDF0] text-[#0E0F12] hover:bg-white disabled:bg-[#252932] disabled:text-[#555C6B] transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => stepPlayheadFrames(1)}
            title="Next frame (Right Arrow)"
            aria-label="Next frame"
            className="h-8 w-8 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPlayheadTicks(timelineDuration, true);
            }}
            title="Go to end (End)"
            aria-label="Go to end"
            className="h-8 w-8 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quiet monitor format & mute */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-[11.5px] text-[#6E7585] tabular-nums whitespace-nowrap">
            {canvasW}×{canvasH} · {project.settings.frameRate.label} · {backendLabel}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Unmute preview audio' : 'Mute preview audio'}
            aria-label={muted ? 'Unmute preview audio' : 'Mute preview audio'}
            className={`h-8 w-8 flex items-center justify-center rounded transition-colors ${
              muted
                ? 'text-[#F5A3AA] bg-[#2B1517]'
                : 'text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}
