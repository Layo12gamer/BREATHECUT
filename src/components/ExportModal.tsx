import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, Download, Film, Info, Loader2, Save, Square, Trash2, X } from 'lucide-react';
import {
  BUILT_IN_EXPORT_PROFILES,
  buildExportPlan,
  createDefaultExportConfig,
  deleteUserExportProfile,
  loadUserExportProfiles,
  RenderEngine,
  saveUserExportProfile,
} from '../engines/rendering/RenderEngine';
import { ensureCustomFontLoaded, PreviewEngine } from '../engines/preview/PreviewEngine';
import { useEditorStore } from '../stores/editorStore';
import { computeTimelineDurationTicks, getActiveItemsAtTick } from '../core/timeline/operations';
import { TICKS_PER_SECOND, ticksToSeconds } from '../core/timeline/timebase';
import type { MediaReference } from '../types/media';
import type { TimelineItem, TimelineState } from '../types/timeline';
import type {
  ExportAudioCodec,
  ExportFormatId,
  ExportProfilePreset,
  ExportQualityPreset,
  ExportSettingsConfig,
  ExportVideoCodec,
} from '../types/export';
import type { RenderCapabilities } from '../types/engines';
import { createId } from '../utils/id';

interface ExportedArtifact {
  url: string;
  filename: string;
  sizeMB: string;
  mimeType: string;
}

function pickSupportedWebmMimeType(hasAudio: boolean, preferredCodec: ExportVideoCodec): string {
  const candidates =
    preferredCodec === 'vp9'
      ? hasAudio
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      : hasAudio
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return 'video/webm';
}

function collectReferencedMediaIds(
  timeline: TimelineState,
  compositionsMap: ReadonlyMap<string, TimelineState>,
  out = new Set<string>(),
  visitedCompIds = new Set<string>()
): Set<string> {
  for (const item of timeline.items) {
    if (item.sourceMediaId) out.add(item.sourceMediaId);
    if (item.type === 'particle' && item.customImageMediaId) out.add(item.customImageMediaId);
    if (item.type === 'visualizer' && item.audioMediaId) out.add(item.audioMediaId);
    if (item.type === 'composition') {
      const nestedTl = compositionsMap.get(item.nestedTimelineId);
      if (nestedTl && !visitedCompIds.has(item.nestedTimelineId)) {
        visitedCompIds.add(item.nestedTimelineId);
        collectReferencedMediaIds(nestedTl, compositionsMap, out, visitedCompIds);
      }
      if (item.creditsConfig) {
        for (const block of item.creditsConfig.blocks) {
          if (block.mediaId) out.add(block.mediaId);
        }
      }
    }
  }
  return out;
}

function preloadCustomFonts(
  timeline: TimelineState,
  compositionsMap: ReadonlyMap<string, TimelineState>,
  visitedCompIds = new Set<string>()
): void {
  for (const item of timeline.items) {
    if (item.type === 'text' && item.customFontDataUrl) {
      ensureCustomFontLoaded(item.fontFamily, item.customFontDataUrl);
    }
    if (item.type === 'composition') {
      const nestedTl = compositionsMap.get(item.nestedTimelineId);
      if (nestedTl && !visitedCompIds.has(item.nestedTimelineId)) {
        visitedCompIds.add(item.nestedTimelineId);
        preloadCustomFonts(nestedTl, compositionsMap, visitedCompIds);
      }
    }
  }
}

async function seekVideoTo(video: HTMLVideoElement, targetSec: number): Promise<void> {
  const clamped = Math.max(0, Math.min(Number.isFinite(video.duration) && video.duration > 0 ? video.duration - 0.01 : targetSec, targetSec));
  if (Math.abs(video.currentTime - clamped) <= 0.015) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 120);
    video.addEventListener('seeked', done, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      done();
    }
  });
}

function encodeAudioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuf);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  const channels = Array.from({ length: numChannels }, (_, ch) => buffer.getChannelData(ch));
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuf], { type: 'audio/wav' });
}

export function ExportModal() {
  const open = useEditorStore((s) => s.exportModalOpen);
  const setOpen = useEditorStore((s) => s.setExportModalOpen);
  const project = useEditorStore((s) => s.project);
  const previewUrls = useEditorStore((s) => s.previewUrls);
  const audioAnalyses = useEditorStore((s) => s.audioAnalyses);
  const globalEffectsBypass = useEditorStore((s) => s.globalEffectsBypass);
  const updateProjectSettings = useEditorStore((s) => s.updateProjectSettings);
  const notify = useEditorStore((s) => s.notify);

  const [config, setConfig] = useState<ExportSettingsConfig>(
    () => project.settings.exportConfig ?? createDefaultExportConfig(project)
  );
  const [userProfiles, setUserProfiles] = useState<ExportProfilePreset[]>(() => loadUserExportProfiles());
  const [profileName, setProfileName] = useState('');
  const [caps, setCaps] = useState<RenderCapabilities | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportPhase, setExportPhase] = useState('');
  const [artifact, setArtifact] = useState<ExportedArtifact | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setConfig(project.settings.exportConfig ?? createDefaultExportConfig(project));
    void new RenderEngine().getCapabilities().then(setCaps);
  }, [open, project]);

  useEffect(() => {
    return () => {
      if (artifact?.url) URL.revokeObjectURL(artifact.url);
    };
  }, [artifact]);

  const plan = useMemo(() => buildExportPlan(project, config), [project, config]);
  const fullDurationTicks = useMemo(
    () => computeTimelineDurationTicks(project.timeline),
    [project.timeline]
  );
  const fullDurationSec = useMemo(() => ticksToSeconds(fullDurationTicks), [fullDurationTicks]);

  if (!open) return null;

  const patch = (next: Partial<ExportSettingsConfig>) => {
    const merged = { ...config, ...next };
    setConfig(merged);
    updateProjectSettings({ exportConfig: merged });
  };

  const triggerDownload = (blob: Blob, filename: string, mimeType: string) => {
    if (artifact?.url) URL.revokeObjectURL(artifact.url);
    const url = URL.createObjectURL(blob);
    setArtifact({
      url,
      filename,
      sizeMB: Math.max(0.01, blob.size / (1024 * 1024)).toFixed(2),
      mimeType,
    });
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadManifest = () => {
    const blob = new Blob([plan.manifestJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.metadata.name.replace(/\s+/g, '_')}_export_plan.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('info', 'Plan exportado', 'Se descargó la configuración completa de renderizado (.json).');
  };

  const copyCommand = () => {
    void navigator.clipboard?.writeText(plan.ffmpegCommand);
    notify('info', 'Comando copiado', 'El comando FFmpeg está en el portapapeles.');
  };

  const scheduleAudioMix = (
    ctx: BaseAudioContext,
    destination: AudioNode,
    decodedBuffers: Map<string, AudioBuffer>,
    timeline: TimelineState,
    compositionsMap: ReadonlyMap<string, TimelineState>,
    offsetSec: number,
    baseStartTime: number,
    depth = 0
  ) => {
    if (depth > 6) return;
    const trackMap = new Map(timeline.tracks.map((t) => [t.id, t]));
    for (const item of timeline.items) {
      if (item.type === 'composition') {
        const track = trackMap.get(item.trackId);
        const nestedTl = compositionsMap.get(item.nestedTimelineId);
        if (track?.muted || !nestedTl) continue;
        scheduleAudioMix(
          ctx,
          destination,
          decodedBuffers,
          nestedTl,
          compositionsMap,
          offsetSec + ticksToSeconds(item.startTicks),
          baseStartTime,
          depth + 1
        );
        continue;
      }
      if (item.type !== 'audio' && item.type !== 'video') continue;
      if (item.audio.muted) continue;
      const track = trackMap.get(item.trackId);
      if (track?.muted) continue;
      const buf = decodedBuffers.get(item.sourceMediaId);
      if (!buf) continue;

      const clipStartSec = offsetSec + ticksToSeconds(item.startTicks);
      const clipDurSec = ticksToSeconds(item.durationTicks);
      if (clipDurSec <= 0.02) continue;

      const sourceOffsetSec = Math.max(0, ticksToSeconds(item.sourceInTicks));
      const trackVol = (track?.volume ?? 1) * (item.audio.volume ?? 1);
      const gainLinear = Math.max(0, Math.min(4, trackVol * Math.pow(10, (item.audio.gainDb ?? 0) / 20)));
      const fadeInSec = Math.min(clipDurSec * 0.5, item.audio.fadeInSec ?? 0);
      const fadeOutSec = Math.min(clipDurSec * 0.5, item.audio.fadeOutSec ?? 0);

      const gainNode = ctx.createGain();
      const absStart = baseStartTime + clipStartSec;
      const absEnd = absStart + clipDurSec;

      if (fadeInSec > 0.01) {
        gainNode.gain.setValueAtTime(0.0001, absStart);
        gainNode.gain.linearRampToValueAtTime(gainLinear, absStart + fadeInSec);
      } else {
        gainNode.gain.setValueAtTime(gainLinear, absStart);
      }
      if (fadeOutSec > 0.01) {
        gainNode.gain.setValueAtTime(gainLinear, Math.max(absStart + fadeInSec, absEnd - fadeOutSec));
        gainNode.gain.linearRampToValueAtTime(0.0001, absEnd);
      }
      gainNode.connect(destination);

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.25, Math.min(4, item.playbackRate ?? 1));
      src.connect(gainNode);
      const maxPlaySec = Math.max(0.02, (buf.duration - sourceOffsetSec) / src.playbackRate.value);
      src.start(absStart, sourceOffsetSec, Math.min(clipDurSec, maxPlaySec));
    }
  };

  const handleCancelExport = () => {
    cancelRef.current = true;
    setExportPhase('Cancelando exportación…');
  };

  const handleExport = async () => {
    if (isExporting || fullDurationTicks <= 0) return;
    cancelRef.current = false;
    setIsExporting(true);
    setExportProgress(0);
    setExportPhase('Preparando medios y pistas…');

    const safeBaseName = project.metadata.name.trim().replace(/[^\w\-]+/g, '_') || 'BreatheCut_Video';
    const mediaMap = new Map<string, MediaReference>(project.media.map((m) => [m.id, m]));
    const compositionsMap = new Map<string, TimelineState>(
      (project.compositions ?? []).map((c) => [c.id, c.timeline])
    );
    const referencedIds = collectReferencedMediaIds(project.timeline, compositionsMap);
    preloadCustomFonts(project.timeline, compositionsMap);

    const decodedAudio = new Map<string, AudioBuffer>();
    const mediaElements = new Map<string, HTMLVideoElement | HTMLImageElement>();
    let liveAudioCtx: AudioContext | null = null;
    let recorder: MediaRecorder | null = null;
    let previewEngine: PreviewEngine | null = null;

    try {
      const audioOnly =
        config.format === 'wav' ||
        config.format === 'mp3' ||
        config.videoCodec === 'none';
      const wantsAudio = audioOnly || (config.includeAudio && config.audioCodec !== 'none');

      // 1. Decode audio tracks if needed
      if (wantsAudio) {
        setExportPhase('Decodificando pistas de audio…');
        const tempCtx = new AudioContext();
        try {
          for (const mediaId of referencedIds) {
            if (cancelRef.current) throw new Error('CANCELLED');
            const ref = mediaMap.get(mediaId);
            const url = previewUrls[mediaId];
            if (!ref || !url) continue;
            if (ref.type !== 'audio' && ref.type !== 'video') continue;
            try {
              const resp = await fetch(url);
              const ab = await resp.arrayBuffer();
              const buf = await tempCtx.decodeAudioData(ab);
              decodedAudio.set(mediaId, buf);
            } catch {
              // Skip media without valid audio stream
            }
          }
        } finally {
          await tempCtx.close().catch(() => {});
        }
      }

      if (audioOnly) {
        setExportPhase('Mezclando audio sin pérdida (.wav)…');
        setExportProgress(50);
        const sampleRate = 48000;
        const offline = new OfflineAudioContext(2, Math.max(1, Math.ceil(fullDurationSec * sampleRate)), sampleRate);
        const master = offline.createGain();
        if (config.normalizeAudio) {
          const comp = offline.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.ratio.value = 4;
          master.connect(comp);
          comp.connect(offline.destination);
        } else {
          master.connect(offline.destination);
        }
        scheduleAudioMix(offline, master, decodedAudio, project.timeline, compositionsMap, 0, 0);
        const rendered = await offline.startRendering();
        if (cancelRef.current) throw new Error('CANCELLED');
        const wavBlob = encodeAudioBufferToWavBlob(rendered);
        const filename = `${safeBaseName}.wav`;
        triggerDownload(wavBlob, filename, 'audio/wav');
        setExportProgress(100);
        notify('info', 'Audio exportado', `Se descargó ${filename} (${(wavBlob.size / (1024 * 1024)).toFixed(2)} MB).`);
        return;
      }

      // 2. Load visual elements (images & videos)
      setExportPhase('Cargando imágenes, vídeos y fuentes…');
      for (const mediaId of referencedIds) {
        if (cancelRef.current) throw new Error('CANCELLED');
        const ref = mediaMap.get(mediaId);
        const url = previewUrls[mediaId];
        if (!ref || !url) continue;
        if (ref.type === 'image') {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          await new Promise<void>((resolve) => {
            if (img.complete) resolve();
            else {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }
          });
          mediaElements.set(mediaId, img);
        } else if (ref.type === 'video') {
          const vid = document.createElement('video');
          vid.crossOrigin = 'anonymous';
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = 'auto';
          vid.src = url;
          await new Promise<void>((resolve) => {
            if (vid.readyState >= 2) resolve();
            else {
              const timer = window.setTimeout(resolve, 2500);
              const done = () => {
                window.clearTimeout(timer);
                resolve();
              };
              vid.onloadeddata = done;
              vid.onerror = done;
            }
          });
          mediaElements.set(mediaId, vid);
        }
      }

      // 3. Setup native resolution PreviewEngine canvas + target export canvas
      const projW = project.settings.resolution.width;
      const projH = project.settings.resolution.height;
      const outW = plan.resolution.width;
      const outH = plan.resolution.height;

      const renderCanvas = document.createElement('canvas');
      renderCanvas.width = projW;
      renderCanvas.height = projH;
      previewEngine = new PreviewEngine();
      await previewEngine.attachCanvas(renderCanvas);

      const outCanvas =
        outW === projW && outH === projH
          ? renderCanvas
          : (() => {
              const c = document.createElement('canvas');
              c.width = outW;
              c.height = outH;
              return c;
            })();
      const outCtx = outCanvas === renderCanvas ? null : outCanvas.getContext('2d');

      const fps = Math.max(12, Math.min(60, Math.round(config.fps || 30)));
      const canvasStream = outCanvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      const hasMixedAudio = wantsAudio && decodedAudio.size > 0;
      if (hasMixedAudio) {
        liveAudioCtx = new AudioContext();
        if (liveAudioCtx.state === 'suspended') {
          await liveAudioCtx.resume();
        }
        const dest = liveAudioCtx.createMediaStreamDestination();
        const master = liveAudioCtx.createGain();
        if (config.normalizeAudio) {
          const comp = liveAudioCtx.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.ratio.value = 4;
          master.connect(comp);
          comp.connect(dest);
        } else {
          master.connect(dest);
        }
        scheduleAudioMix(liveAudioCtx, master, decodedAudio, project.timeline, compositionsMap, 0, liveAudioCtx.currentTime + 0.08);
        for (const t of dest.stream.getAudioTracks()) {
          tracks.push(t);
        }
      }

      const mixedStream = new MediaStream(tracks);
      const mimeType = pickSupportedWebmMimeType(hasMixedAudio, config.videoCodec);
      const videoBps = Math.max(1_000_000, Math.round((config.videoBitrateMbps || 12) * 1_000_000));
      const chunks: BlobPart[] = [];

      recorder = new MediaRecorder(mixedStream, {
        mimeType,
        videoBitsPerSecond: videoBps,
      });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const stoppedPromise = new Promise<void>((resolve) => {
        if (!recorder) return resolve();
        recorder.onstop = () => resolve();
      });

      const totalFrames = Math.max(1, Math.ceil(fullDurationSec * fps));
      const frameMs = 1000 / fps;
      setExportPhase(`Renderizando ${outW}×${outH} a ${fps} fps…`);
      recorder.start(250);
      const startPerf = performance.now();

      for (let frame = 0; frame <= totalFrames; frame++) {
        if (cancelRef.current) throw new Error('CANCELLED');

        const frameSec = Math.min(fullDurationSec, frame / fps);
        const tick = Math.min(fullDurationTicks, Math.round(frameSec * TICKS_PER_SECOND));
        const activeItems: TimelineItem[] = getActiveItemsAtTick(project.timeline, tick);

        // Seek active video elements cleanly to exact timeline frame timestamp
        const seekTasks: Array<Promise<void>> = [];
        for (const item of activeItems) {
          if (item.type !== 'video') continue;
          const vid = mediaElements.get(item.sourceMediaId);
          if (vid instanceof HTMLVideoElement) {
            const localTicks = Math.max(0, tick - item.startTicks);
            const srcSec = ticksToSeconds(item.sourceInTicks + localTicks * (item.playbackRate ?? 1));
            seekTasks.push(seekVideoTo(vid, srcSec));
          }
        }
        if (seekTasks.length > 0) await Promise.all(seekTasks);

        previewEngine.renderFrame({
          project,
          playheadTicks: tick,
          activeItems,
          mediaMap,
          mediaElements,
          isPlaying: true,
          audioAnalyses,
          globalEffectsBypass,
          activeTimeline: project.timeline,
          qualityScale: 1,
        });

        if (outCtx) {
          outCtx.clearRect(0, 0, outW, outH);
          outCtx.drawImage(renderCanvas, 0, 0, outW, outH);
        }

        const pct = Math.min(99, Math.round((frame / totalFrames) * 100));
        setExportProgress(pct);

        const targetPerf = startPerf + (frame + 1) * frameMs;
        const waitMs = targetPerf - performance.now();
        if (waitMs > 1) {
          await new Promise<void>((r) => window.setTimeout(r, waitMs));
        } else {
          await new Promise<void>((r) => window.requestAnimationFrame(() => r()));
        }
      }

      setExportPhase('Finalizando archivo WebM…');
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      await stoppedPromise;
      if (cancelRef.current) throw new Error('CANCELLED');

      const finalBlob = new Blob(chunks, { type: mimeType.split(';')[0] || 'video/webm' });
      const filename = `${safeBaseName}.webm`;
      triggerDownload(finalBlob, filename, finalBlob.type);
      setExportProgress(100);
      setExportPhase(`Exportación completada: ${filename}`);
      notify('info', 'Vídeo exportado', `Se descargó ${filename} (${(finalBlob.size / (1024 * 1024)).toFixed(2)} MB).`);
    } catch (err) {
      if ((err as Error)?.message === 'CANCELLED') {
        setExportPhase('Exportación cancelada.');
        notify('info', 'Exportación cancelada', 'Se detuvo el renderizado de vídeo.');
      } else {
        const msg = err instanceof Error ? err.message : 'No se pudo completar la exportación.';
        setExportPhase(`Error: ${msg}`);
        notify('error', 'Error al exportar', msg);
      }
    } finally {
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      if (liveAudioCtx) {
        await liveAudioCtx.close().catch(() => {});
      }
      previewEngine?.dispose();
      for (const el of mediaElements.values()) {
        if (el instanceof HTMLVideoElement) {
          el.src = '';
        }
      }
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-lg border border-[var(--bc-border-strong)] bg-[var(--bc-bg-panel)] shadow-2xl overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-b border-[var(--bc-border)]">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[var(--bc-accent)]" />
            <h2 id="export-modal-title" className="font-display text-[15px] font-semibold">
              Exportar proyecto
            </h2>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => setOpen(false)}
            className="h-7 w-7 flex items-center justify-center rounded text-[var(--bc-text-secondary)] hover:bg-[var(--bc-bg-hover)] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5 text-[12px]">
          {/* Client-side + FFmpeg engine status */}
          <div
            className="p-3 rounded-md border flex items-start gap-2.5 text-[11.5px] leading-relaxed"
            style={{ backgroundColor: 'var(--bc-bg-elevated)', borderColor: 'var(--bc-border-strong)', color: 'var(--bc-text-secondary)' }}
          >
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--bc-accent)]" />
            <div>
              <strong>Motor de exportación activo:</strong> Exportación directa desde el navegador en <strong>WebM (VP9/VP8 + audio mezclado)</strong> o <strong>WAV sin pérdida</strong> respetando efectos globales, animaciones, máscaras, créditos y composiciones anidadas. {caps?.available ? 'FFmpeg nativo también disponible.' : 'Para MP4/MOV/ProRes externo puedes usar el comando FFmpeg inferior.'}
            </div>
          </div>

          {/* Progress or ready download banner */}
          {(isExporting || exportProgress > 0 || artifact) && (
            <div className="p-3.5 rounded-md border border-[var(--bc-border-strong)] bg-[var(--bc-bg-input)] space-y-2">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-medium flex items-center gap-1.5">
                  {isExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--bc-accent)]" />
                  ) : artifact ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : null}
                  <span>{exportPhase || 'Listo'}</span>
                </span>
                <span className="tabular-nums text-[var(--bc-text-muted)]">{exportProgress}%</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bc-bg-rail)] overflow-hidden">
                <div
                  className="h-full transition-all duration-150 rounded-full"
                  style={{
                    width: `${exportProgress}%`,
                    background: 'var(--bc-accent)',
                  }}
                />
              </div>
              {artifact && !isExporting && (
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <span className="text-[var(--bc-text-muted)]">
                    Archivo generado: <strong className="text-[var(--bc-text-primary)]">{artifact.filename}</strong> ({artifact.sizeMB} MB)
                  </span>
                  <a
                    href={artifact.url}
                    download={artifact.filename}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] font-medium"
                  >
                    <Download className="w-3 h-3" />
                    <span>Volver a descargar</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Profiles */}
          <div className="space-y-2">
            <h3 className="text-[11.5px] font-semibold text-[var(--bc-text-secondary)]">Perfiles predefinidos</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BUILT_IN_EXPORT_PROFILES.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => patch(pr.config)}
                  className="p-2 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-elevated)] hover:border-[var(--bc-accent)] text-left disabled:opacity-50"
                >
                  <div className="font-medium text-[11.5px] truncate">{pr.name}</div>
                  <div className="text-[10px] text-[var(--bc-text-muted)] line-clamp-2 mt-0.5">{pr.description}</div>
                </button>
              ))}
            </div>
            <div className="flex gap-2 items-center pt-1">
              <input
                type="text"
                disabled={isExporting}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Guardar perfil actual como…"
                className="flex-1 h-7 px-2.5 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              />
              <button
                type="button"
                disabled={isExporting || !profileName.trim()}
                onClick={() => {
                  const saved = saveUserExportProfile({
                    id: createId('exp'),
                    name: profileName.trim(),
                    description: `${config.format.toUpperCase()} · ${plan.resolution.width}×${plan.resolution.height}`,
                    config,
                  });
                  setUserProfiles(saved);
                  setProfileName('');
                }}
                className="h-7 px-3 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] disabled:opacity-40 flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar perfil</span>
              </button>
            </div>
            {userProfiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {userProfiles.map((up) => (
                  <div
                    key={up.id}
                    className="flex items-center gap-1.5 px-2 py-1 rounded border border-[var(--bc-border)] bg-[var(--bc-bg-input)] text-[11px]"
                  >
                    <button type="button" disabled={isExporting} onClick={() => patch(up.config)} className="hover:underline">
                      {up.name}
                    </button>
                    <button
                      type="button"
                      disabled={isExporting}
                      onClick={() => setUserProfiles(deleteUserExportProfile(up.id))}
                      className="text-[var(--bc-text-muted)] hover:text-[var(--bc-danger-text)]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Format & Codecs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">Formato / Contenedor</span>
              <select
                disabled={isExporting}
                value={config.format}
                onChange={(e) => {
                  const format = e.target.value as ExportFormatId;
                  patch({ format, container: format.toUpperCase() });
                }}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                <option value="webm">WebM (Renderizado directo)</option>
                <option value="mp4">MP4 (WebM en navegador / CLI FFmpeg)</option>
                <option value="mov">MOV</option>
                <option value="mkv">MKV</option>
                <option value="gif">GIF animado</option>
                <option value="wav">WAV (solo audio sin pérdida)</option>
                <option value="mp3">MP3 (solo audio)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">Códec vídeo</span>
              <select
                disabled={isExporting}
                value={config.videoCodec}
                onChange={(e) => patch({ videoCodec: e.target.value as ExportVideoCodec })}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                <option value="vp9">VP9 (WebM)</option>
                <option value="h264">H.264 (AVC)</option>
                <option value="h265">H.265 (HEVC)</option>
                <option value="av1">AV1</option>
                <option value="prores">Apple ProRes</option>
                <option value="none">Ninguno (solo audio)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">Códec audio</span>
              <select
                disabled={isExporting}
                value={config.audioCodec}
                onChange={(e) => patch({ audioCodec: e.target.value as ExportAudioCodec })}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                <option value="opus">Opus (WebM)</option>
                <option value="aac">AAC</option>
                <option value="mp3">MP3</option>
                <option value="pcm_s16le">PCM 16-bit (WAV)</option>
                <option value="none">Sin audio</option>
              </select>
            </label>
          </div>

          {/* Resolution, FPS, Quality & Bitrate */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">Resolución</span>
              <select
                disabled={isExporting}
                value={config.resolutionMode}
                onChange={(e) => patch({ resolutionMode: e.target.value as ExportSettingsConfig['resolutionMode'] })}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                <option value="project">Proyecto ({project.settings.resolution.width}×{project.settings.resolution.height})</option>
                <option value="720p">720p HD</option>
                <option value="1080p">1080p Full HD</option>
                <option value="1440p">1440p QHD</option>
                <option value="4k">4K UHD</option>
                <option value="custom">Personalizada</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">FPS</span>
              <input
                type="number"
                disabled={isExporting}
                min={1}
                max={60}
                value={config.fps}
                onChange={(e) => patch({ fps: Number(e.target.value) || 30 })}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">Calidad</span>
              <select
                disabled={isExporting}
                value={config.quality}
                onChange={(e) => {
                  const quality = e.target.value as ExportQualityPreset;
                  const map: Record<ExportQualityPreset, number> = { draft: 5, standard: 10, high: 16, master: 36, custom: config.videoBitrateMbps };
                  patch({ quality, videoBitrateMbps: map[quality] });
                }}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)]"
              >
                <option value="draft">Borrador</option>
                <option value="standard">Estándar</option>
                <option value="high">Alta</option>
                <option value="master">Master</option>
                <option value="custom">Manual</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--bc-text-muted)]">Bitrate vídeo (Mbps)</span>
              <input
                type="number"
                disabled={isExporting}
                min={1}
                max={120}
                value={config.videoBitrateMbps}
                onChange={(e) => patch({ quality: 'custom', videoBitrateMbps: Number(e.target.value) || 8 })}
                className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
              />
            </label>
          </div>

          {config.resolutionMode === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--bc-text-muted)]">Ancho (px)</span>
                <input
                  type="number"
                  disabled={isExporting}
                  value={config.customWidth}
                  onChange={(e) => patch({ customWidth: Number(e.target.value) || 1920 })}
                  className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--bc-text-muted)]">Alto (px)</span>
                <input
                  type="number"
                  disabled={isExporting}
                  value={config.customHeight}
                  onChange={(e) => patch({ customHeight: Number(e.target.value) || 1080 })}
                  className="w-full h-8 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] tabular-nums"
                />
              </label>
            </div>
          )}

          {/* Audio & options */}
          <div className="flex flex-wrap gap-4 text-[11.5px]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                disabled={isExporting}
                checked={config.includeAudio}
                onChange={(e) => patch({ includeAudio: e.target.checked })}
                className="accent-[var(--bc-accent)]"
              />
              <span>Incluir audio</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                disabled={isExporting}
                checked={config.normalizeAudio}
                onChange={(e) => patch({ normalizeAudio: e.target.checked })}
                className="accent-[var(--bc-accent)]"
              />
              <span>Normalizar audio (-16 LUFS)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                disabled={isExporting}
                checked={config.embedThumbnail}
                onChange={(e) => patch({ embedThumbnail: e.target.checked })}
                className="accent-[var(--bc-accent)]"
              />
              <span>Usar miniatura personalizada</span>
            </label>
            <span className="ml-auto text-[var(--bc-text-muted)] tabular-nums">
              Duración: {fullDurationSec.toFixed(1)}s · Est.: ~{plan.estimatedSizeMB} MB
            </span>
          </div>

          {/* Summary & command */}
          <div className="p-3 rounded-md border border-[var(--bc-border)] bg-[var(--bc-bg-input)] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)]">
              <span>
                {plan.activeTrackCount} pistas · {plan.activeClipCount} clips · {plan.effectCount} efectos · {plan.transitionCount} transiciones · {plan.keyframeCount} keyframes · {plan.captionSegmentCount} subtítulos
              </span>
              <button type="button" onClick={copyCommand} className="flex items-center gap-1 hover:text-[var(--bc-text-primary)]">
                <Copy className="w-3 h-3" />
                <span>Copiar</span>
              </button>
            </div>
            <code className="block text-[10.5px] font-mono-tabular break-all text-[var(--bc-text-secondary)]">
              {plan.ffmpegCommand}
            </code>
          </div>
        </div>

        <div className="shrink-0 flex items-center justify-between gap-2 px-5 py-3 border-t border-[var(--bc-border)] bg-[var(--bc-bg-rail)]">
          <button
            type="button"
            disabled={isExporting}
            onClick={downloadManifest}
            className="h-8 px-3.5 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center gap-1.5 text-[12px] font-medium disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar manifiesto JSON</span>
          </button>
          <div className="flex items-center gap-2">
            {isExporting && (
              <button
                type="button"
                onClick={handleCancelExport}
                className="h-8 px-3.5 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] hover:bg-[var(--bc-bg-hover)] flex items-center gap-1.5 text-[12px] font-medium"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Cancelar</span>
              </button>
            )}
            <button
              type="button"
              disabled={isExporting || fullDurationTicks <= 0}
              onClick={() => void handleExport()}
              className="h-8 px-4 rounded text-[12px] font-semibold flex items-center gap-1.5 disabled:opacity-45"
              style={{
                background: 'var(--bc-button-fill)',
                color: 'var(--bc-button-contrast)',
              }}
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Exportando ({exportProgress}%)…</span>
                </>
              ) : config.format === 'wav' || config.format === 'mp3' || config.videoCodec === 'none' ? (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar audio (.wav)</span>
                </>
              ) : (
                <>
                  <Film className="w-3.5 h-3.5" />
                  <span>Exportar vídeo (.webm)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
