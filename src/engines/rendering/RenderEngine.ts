import type { IRenderEngine, RenderCapabilities } from '../../types/engines';
import type { ExportPlanResult, ExportProfilePreset, ExportSettingsConfig } from '../../types/export';
import type { BreatheCutProject } from '../../types/project';
import { computeTimelineDurationTicks } from '../../core/timeline/operations';
import { ticksToSeconds } from '../../core/timeline/timebase';
import { getPlatformBridge } from '../../services/platform';

const EXPORT_PROFILES_KEY = 'breathecut:export-profiles:v1';

export function createDefaultExportConfig(project: BreatheCutProject): ExportSettingsConfig {
  const durationTicks = computeTimelineDurationTicks(project.timeline);
  return {
    format: 'mp4',
    container: 'MP4',
    videoCodec: 'h264',
    audioCodec: 'aac',
    resolutionMode: 'project',
    customWidth: project.settings.resolution.width,
    customHeight: project.settings.resolution.height,
    fps: Math.round(project.settings.frameRate.numerator / project.settings.frameRate.denominator),
    quality: 'high',
    videoBitrateMbps: 16,
    audioBitrateKbps: 192,
    audioSampleRate: project.settings.audioSampleRate,
    includeAudio: true,
    normalizeAudio: false,
    rangeMode: 'full',
    rangeStartTicks: 0,
    rangeEndTicks: durationTicks,
    embedThumbnail: Boolean(project.metadata.customThumbnailDataUrl),
  };
}

export const BUILT_IN_EXPORT_PROFILES: ReadonlyArray<ExportProfilePreset> = [
  {
    id: 'youtube-1080p',
    name: 'YouTube Full HD (1080p)',
    description: 'MP4 H.264 + AAC 192kbps equilibrado para subida web.',
    isBuiltIn: true,
    config: {
      format: 'mp4', container: 'MP4', videoCodec: 'h264', audioCodec: 'aac',
      resolutionMode: '1080p', customWidth: 1920, customHeight: 1080, fps: 30,
      quality: 'high', videoBitrateMbps: 16, audioBitrateKbps: 192, audioSampleRate: 48000,
      includeAudio: true, normalizeAudio: true, rangeMode: 'full', rangeStartTicks: 0, rangeEndTicks: 0, embedThumbnail: true,
    },
  },
  {
    id: 'youtube-4k',
    name: 'Master 4K UHD',
    description: 'Alta tasa de bits H.265 para distribución en alta definición.',
    isBuiltIn: true,
    config: {
      format: 'mp4', container: 'MP4', videoCodec: 'h265', audioCodec: 'aac',
      resolutionMode: '4k', customWidth: 3840, customHeight: 2160, fps: 60,
      quality: 'master', videoBitrateMbps: 45, audioBitrateKbps: 320, audioSampleRate: 48000,
      includeAudio: true, normalizeAudio: false, rangeMode: 'full', rangeStartTicks: 0, rangeEndTicks: 0, embedThumbnail: true,
    },
  },
  {
    id: 'web-webm',
    name: 'Web VP9 + Opus',
    description: 'Ligero para navegadores modernos y previsualizaciones.',
    isBuiltIn: true,
    config: {
      format: 'webm', container: 'WebM', videoCodec: 'vp9', audioCodec: 'opus',
      resolutionMode: '1080p', customWidth: 1920, customHeight: 1080, fps: 30,
      quality: 'standard', videoBitrateMbps: 8, audioBitrateKbps: 128, audioSampleRate: 48000,
      includeAudio: true, normalizeAudio: false, rangeMode: 'full', rangeStartTicks: 0, rangeEndTicks: 0, embedThumbnail: false,
    },
  },
  {
    id: 'audio-only-mp3',
    name: 'Solo audio (MP3)',
    description: 'Exporta únicamente la mezcla de audio procesada.',
    isBuiltIn: true,
    config: {
      format: 'mp3', container: 'MP3', videoCodec: 'none', audioCodec: 'mp3',
      resolutionMode: 'project', customWidth: 1920, customHeight: 1080, fps: 30,
      quality: 'high', videoBitrateMbps: 0, audioBitrateKbps: 256, audioSampleRate: 48000,
      includeAudio: true, normalizeAudio: true, rangeMode: 'full', rangeStartTicks: 0, rangeEndTicks: 0, embedThumbnail: false,
    },
  },
];

export function loadUserExportProfiles(): ExportProfilePreset[] {
  try {
    const raw = localStorage.getItem(EXPORT_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserExportProfile(profile: ExportProfilePreset): ExportProfilePreset[] {
  const next = [profile, ...loadUserExportProfiles().filter((p) => p.id !== profile.id)];
  try {
    localStorage.setItem(EXPORT_PROFILES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function deleteUserExportProfile(id: string): ExportProfilePreset[] {
  const next = loadUserExportProfiles().filter((p) => p.id !== id);
  try {
    localStorage.setItem(EXPORT_PROFILES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function resolveExportResolution(
  project: BreatheCutProject,
  config: ExportSettingsConfig
): { width: number; height: number } {
  switch (config.resolutionMode) {
    case '720p': return { width: 1280, height: 720 };
    case '1080p': return { width: 1920, height: 1080 };
    case '1440p': return { width: 2560, height: 1440 };
    case '4k': return { width: 3840, height: 2160 };
    case 'custom': return { width: Math.max(16, config.customWidth), height: Math.max(16, config.customHeight) };
    default: return { ...project.settings.resolution };
  }
}

/**
 * Generates a real deterministic FFmpeg command & render manifest from the live project state
 * (all tracks, clips, effects, transitions, keyframes, audio DSP settings, and captions).
 */
export function buildExportPlan(
  project: BreatheCutProject,
  config: ExportSettingsConfig
): ExportPlanResult {
  const res = resolveExportResolution(project, config);
  const fullDurTicks = computeTimelineDurationTicks(project.timeline);
  const startTicks = config.rangeMode === 'custom' ? Math.max(0, config.rangeStartTicks) : 0;
  const endTicks =
    config.rangeMode === 'custom' && config.rangeEndTicks > startTicks
      ? Math.min(fullDurTicks, config.rangeEndTicks)
      : fullDurTicks;
  const durationSec = Math.max(0, ticksToSeconds(endTicks - startTicks));

  let effectCount = 0;
  let transitionCount = 0;
  let keyframeCount = 0;
  let captionSegmentCount = 0;
  let maskCount = 0;
  let chartCount = 0;
  let pluginCount = 0;
  for (const item of project.timeline.items) {
    effectCount += item.effects.filter((fx) => fx.enabled).length;
    transitionCount += item.transitions.length;
    maskCount += (item.masks ?? []).filter((m) => m.enabled).length;
    pluginCount += (item.plugins ?? []).filter((p) => p.enabled).length;
    for (const tr of item.animations) keyframeCount += tr.keyframes.length;
    if (item.type === 'caption') captionSegmentCount += item.segments.length;
    if (item.type === 'chart') chartCount += 1;
  }

  const audioOnly = config.format === 'mp3' || config.format === 'wav';
  const totalMbps = (audioOnly ? 0 : config.videoBitrateMbps) + (config.includeAudio ? config.audioBitrateKbps / 1000 : 0);
  const estimatedSizeMB = Number(((totalMbps * durationSec) / 8).toFixed(2));

  const safeName = project.metadata.name.replace(/[^a-zA-Z0-9_\-]/g, '_') || 'BreatheCut_Export';
  const vCodecArg =
    config.videoCodec === 'h264' ? 'libx264' :
    config.videoCodec === 'h265' ? 'libx265' :
    config.videoCodec === 'vp9' ? 'libvpx-vp9' :
    config.videoCodec === 'av1' ? 'libaom-av1' :
    config.videoCodec === 'prores' ? 'prores_ks' : 'none';
  const aCodecArg =
    config.audioCodec === 'aac' ? 'aac' :
    config.audioCodec === 'opus' ? 'libopus' :
    config.audioCodec === 'mp3' ? 'libmp3lame' :
    config.audioCodec === 'pcm_s16le' ? 'pcm_s16le' : 'none';

  const args: string[] = ['ffmpeg', '-y'];
  if (config.rangeMode === 'custom') {
    args.push('-ss', ticksToSeconds(startTicks).toFixed(3), '-t', durationSec.toFixed(3));
  }
  if (!audioOnly) {
    args.push('-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${res.width}x${res.height}`, '-r', `${config.fps}`, '-i', 'pipe:0');
    if (vCodecArg !== 'none') args.push('-c:v', vCodecArg, '-b:v', `${config.videoBitrateMbps}M`);
  }
  if (config.includeAudio && aCodecArg !== 'none') {
    args.push('-c:a', aCodecArg, '-b:a', `${config.audioBitrateKbps}k`, '-ar', `${config.audioSampleRate}`);
    if (config.normalizeAudio) args.push('-af', 'loudnorm=I=-16:TP=-1.5:LRA=11');
  } else {
    args.push('-an');
  }
  args.push(`${safeName}.${config.format}`);

  const manifest = {
    generator: 'BreatheCut Render Planner',
    schemaVersion: 2,
    projectName: project.metadata.name,
    exportConfig: config,
    resolvedResolution: res,
    durationSec,
    rangeStartSec: ticksToSeconds(startTicks),
    rangeEndSec: ticksToSeconds(endTicks),
    stats: {
      tracks: project.timeline.tracks.length,
      clips: project.timeline.items.length,
      effects: effectCount,
      transitions: transitionCount,
      masks: maskCount,
      charts: chartCount,
      plugins: pluginCount,
      keyframes: keyframeCount,
      captionSegments: captionSegmentCount,
    },
    hasCustomThumbnail: Boolean(project.metadata.customThumbnailDataUrl),
    ffmpegCommand: args.join(' '),
  };

  return {
    resolution: res,
    durationSec,
    activeTrackCount: project.timeline.tracks.length,
    activeClipCount: project.timeline.items.length,
    effectCount,
    transitionCount,
    keyframeCount,
    captionSegmentCount,
    estimatedSizeMB,
    ffmpegCommand: args.join(' '),
    manifestJson: JSON.stringify(manifest, null, 2),
  };
}

/**
 * Render/Export pipeline interface.
 * Honestly reports that native FFmpeg timeline encoding is not yet executed automatically.
 */
export class RenderEngine implements IRenderEngine {
  async getCapabilities(): Promise<RenderCapabilities> {
    const bridge = getPlatformBridge();
    const status = await bridge.render.getBackendStatus();
    if (status.available) {
      return {
        available: true,
        exportImplemented: false,
        backendName: status.version ?? 'FFmpeg',
        reason: 'FFmpeg detectado en el sistema. La ejecución automática de codificación por IPC está pendiente; puedes configurar el perfil y exportar el plan/comando FFmpeg.',
      };
    }
    return {
      available: false,
      exportImplemented: false,
      backendName: 'FFmpeg (no detectado)',
      reason: status.licensingNote,
    };
  }
}
