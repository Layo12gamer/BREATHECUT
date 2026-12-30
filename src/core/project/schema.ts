import {
  BCUT_FORMAT_ID,
  BCUT_SCHEMA_VERSION,
  type BreatheCutProject,
} from '../../types/project';
import type { FrameRate, Resolution } from '../../types/time';
import type { TimelineTrack } from '../../types/timeline';
import { createId } from '../../utils/id';
import { APP_VERSION, DEFAULT_FRAME_RATE, DEFAULT_RESOLUTION, DEFAULT_TRACK_COLOR } from './defaults';

export interface CreateProjectOptions {
  name?: string;
  resolution?: Resolution;
  frameRate?: FrameRate;
  audioSampleRate?: 44100 | 48000 | 96000;
  notes?: string;
  storageLocation?: string;
  aspectRatioLabel?: string;
  zoomPixelsPerSecond?: number;
  snappingEnabled?: boolean;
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
      color: DEFAULT_TRACK_COLOR.video,
      volume: 1,
    },
    {
      id: createId('trk'),
      name: 'A1',
      kind: 'audio',
      order: 1,
      heightPx: 54,
      muted: false,
      hidden: false,
      locked: false,
      color: DEFAULT_TRACK_COLOR.audio,
      volume: 1,
      category: 'General',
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
      name: (options.name ?? 'Proyecto sin título').trim() || 'Proyecto sin título',
      createdAt: now,
      updatedAt: now,
      appVersion: APP_VERSION,
      notes: options.notes ?? '',
      storageLocation: options.storageLocation ?? '',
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
      aspectRatioLabel: options.aspectRatioLabel,
    },
    media: [],
    timeline: {
      id: createId('tl'),
      name: 'Secuencia principal',
      tracks: createEmptyTracks(),
      items: [],
      sections: [],
      zoomPixelsPerSecond: options.zoomPixelsPerSecond ?? 80,
      snappingEnabled: options.snappingEnabled ?? true,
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

export function parseProjectJson(raw: string): ParseProjectResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'El archivo de proyecto no es un JSON válido o está dañado.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Estructura .bcut inválida: la raíz debe ser un objeto.' };
  }

  if (parsed.format !== BCUT_FORMAT_ID) {
    return {
      ok: false,
      error: `Formato no compatible. Se esperaba "${BCUT_FORMAT_ID}".`,
    };
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
    return { ok: false, error: 'Falta schemaVersion válido en el archivo .bcut.' };
  }

  if (parsed.schemaVersion > BCUT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Este proyecto usa el esquema v${parsed.schemaVersion}, más reciente que BreatheCut (${BCUT_SCHEMA_VERSION}).`,
    };
  }

  if (!isRecord(parsed.metadata) || typeof parsed.metadata.name !== 'string') {
    return { ok: false, error: 'Sección metadata inválida en el archivo .bcut.' };
  }

  if (!isRecord(parsed.settings) || !isRecord(parsed.settings.resolution) || !isRecord(parsed.settings.frameRate)) {
    return { ok: false, error: 'Sección settings inválida en el archivo .bcut.' };
  }

  if (!isPositiveInt(parsed.settings.resolution.width) || !isPositiveInt(parsed.settings.resolution.height)) {
    return { ok: false, error: 'Resolución inválida en el archivo .bcut.' };
  }

  if (!isPositiveInt(parsed.settings.frameRate.numerator) || !isPositiveInt(parsed.settings.frameRate.denominator)) {
    return { ok: false, error: 'FPS inválidos en el archivo .bcut.' };
  }

  if (!Array.isArray(parsed.media)) {
    return { ok: false, error: 'Lista de referencias multimedia inválida en el archivo .bcut.' };
  }

  if (!isRecord(parsed.timeline) || !Array.isArray(parsed.timeline.tracks) || !Array.isArray(parsed.timeline.items)) {
    return { ok: false, error: 'Sección timeline inválida en el archivo .bcut.' };
  }

  const trackIds = new Set<string>();
  for (const track of parsed.timeline.tracks) {
    if (!isRecord(track) || typeof track.id !== 'string' || typeof track.kind !== 'string') {
      return { ok: false, error: 'Se encontró una pista dañada en el archivo .bcut.' };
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
      return { ok: false, error: 'Se encontró un clip dañado en el archivo .bcut.' };
    }
    if (!trackIds.has(item.trackId)) {
      return {
        ok: false,
        error: `El clip "${String(item.name ?? item.id)}" apunta a una pista inexistente (${item.trackId}).`,
      };
    }
  }

  return { ok: true, project: parsed as unknown as BreatheCutProject };
}
