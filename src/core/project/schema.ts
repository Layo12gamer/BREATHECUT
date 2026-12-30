import {
  BCUT_FORMAT_ID,
  BCUT_SCHEMA_VERSION,
  type BreatheCutProject,
} from '../../types/project';
import type { FrameRate, Resolution } from '../../types/time';
import type { TimelineTrack } from '../../types/timeline';
import { createId } from '../../utils/id';
import { APP_VERSION, DEFAULT_FRAME_RATE, DEFAULT_RESOLUTION } from './defaults';

export interface CreateProjectOptions {
  name?: string;
  resolution?: Resolution;
  frameRate?: FrameRate;
  audioSampleRate?: 44100 | 48000 | 96000;
  notes?: string;
}

export function createEmptyTracks(): TimelineTrack[] {
  return [
    {
      id: createId('trk'),
      name: 'V1',
      kind: 'video',
      order: 0,
      heightPx: 64,
      muted: false,
      hidden: false,
      locked: false,
    },
    {
      id: createId('trk'),
      name: 'A1',
      kind: 'audio',
      order: 1,
      heightPx: 52,
      muted: false,
      hidden: false,
      locked: false,
    },
  ];
}

export function createNewProject(options: CreateProjectOptions = {}): BreatheCutProject {
  const now = new Date().toISOString();
  const resolution = options.resolution ?? DEFAULT_RESOLUTION;
  const frameRate = options.frameRate ?? DEFAULT_FRAME_RATE;

  return {
    format: BCUT_FORMAT_ID,
    schemaVersion: BCUT_SCHEMA_VERSION,
    metadata: {
      id: createId('proj'),
      name: (options.name ?? 'Untitled Project').trim() || 'Untitled Project',
      createdAt: now,
      updatedAt: now,
      appVersion: APP_VERSION,
      notes: options.notes ?? '',
    },
    settings: {
      resolution: { width: resolution.width, height: resolution.height },
      frameRate: {
        numerator: frameRate.numerator,
        denominator: frameRate.denominator,
        label: frameRate.label,
      },
      audioSampleRate: options.audioSampleRate ?? 48000,
      backgroundColor: '#000000',
    },
    media: [],
    timeline: {
      id: createId('tl'),
      name: 'Main Sequence',
      tracks: createEmptyTracks(),
      items: [],
      zoomPixelsPerSecond: 80,
      snappingEnabled: true,
    },
    extensions: {},
  };
}

export function serializeProject(project: BreatheCutProject): string {
  const updated: BreatheCutProject = {
    ...project,
    metadata: {
      ...project.metadata,
      updatedAt: new Date().toISOString(),
    },
  };
  return JSON.stringify(updated, null, 2);
}

export type ParseProjectResult =
  | { readonly ok: true; readonly project: BreatheCutProject }
  | { readonly ok: false; readonly error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/**
 * Strict validator for .bcut project files.
 * Rejects corrupted, truncated, wrong-format, or unsupported future-version files clearly.
 */
export function parseProjectJson(raw: string): ParseProjectResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Project file is not valid JSON or appears corrupted.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Invalid .bcut file structure: root must be an object.' };
  }

  if (parsed.format !== BCUT_FORMAT_ID) {
    return {
      ok: false,
      error: `Unsupported project format. Expected "${BCUT_FORMAT_ID}".`,
    };
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
    return { ok: false, error: 'Invalid or missing .bcut schemaVersion.' };
  }

  if (parsed.schemaVersion > BCUT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `This project uses schema v${parsed.schemaVersion}, newer than BreatheCut 0.1 supports (v${BCUT_SCHEMA_VERSION}).`,
    };
  }

  if (!isRecord(parsed.metadata) || typeof parsed.metadata.name !== 'string') {
    return { ok: false, error: 'Invalid .bcut metadata section.' };
  }

  if (!isRecord(parsed.settings) || !isRecord(parsed.settings.resolution) || !isRecord(parsed.settings.frameRate)) {
    return { ok: false, error: 'Invalid .bcut settings section.' };
  }

  if (
    !isPositiveInt(parsed.settings.resolution.width) ||
    !isPositiveInt(parsed.settings.resolution.height)
  ) {
    return { ok: false, error: 'Invalid project canvas resolution in .bcut file.' };
  }

  if (
    !isPositiveInt(parsed.settings.frameRate.numerator) ||
    !isPositiveInt(parsed.settings.frameRate.denominator)
  ) {
    return { ok: false, error: 'Invalid project frame rate in .bcut file.' };
  }

  if (!Array.isArray(parsed.media)) {
    return { ok: false, error: 'Invalid .bcut media reference list.' };
  }

  if (!isRecord(parsed.timeline) || !Array.isArray(parsed.timeline.tracks) || !Array.isArray(parsed.timeline.items)) {
    return { ok: false, error: 'Invalid .bcut timeline section.' };
  }

  for (const media of parsed.media) {
    if (!isRecord(media) || typeof media.id !== 'string' || typeof media.originalPath !== 'string') {
      return { ok: false, error: 'Corrupted media reference entry found in .bcut file.' };
    }
  }

  const trackIds = new Set<string>();
  for (const track of parsed.timeline.tracks) {
    if (!isRecord(track) || typeof track.id !== 'string' || typeof track.kind !== 'string') {
      return { ok: false, error: 'Corrupted track entry found in .bcut file.' };
    }
    trackIds.add(track.id);
  }

  for (const item of parsed.timeline.items) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.trackId !== 'string' ||
      typeof item.startTicks !== 'number' ||
      typeof item.durationTicks !== 'number'
    ) {
      return { ok: false, error: 'Corrupted timeline clip entry found in .bcut file.' };
    }
    if (!trackIds.has(item.trackId)) {
      return {
        ok: false,
        error: `Timeline clip "${String(item.name ?? item.id)}" references missing track "${item.trackId}".`,
      };
    }
  }

  return { ok: true, project: parsed as unknown as BreatheCutProject };
}
