import type { BreatheCutProject } from '../types/project';
import { parseProjectJson, serializeProject } from '../core/project/schema';
import { formatAspectRatio } from '../utils/format';
import { computeTimelineDurationTicks } from '../core/timeline/operations';

const LIBRARY_STORAGE_KEY = 'breathecut:projects:library:v1';

export interface SavedProjectSummary {
  readonly id: string;
  readonly name: string;
  readonly filePath: string | null;
  readonly storageLocation: string;
  readonly resolutionLabel: string;
  readonly aspectRatio: string;
  readonly frameRateLabel: string;
  readonly durationTicks: number;
  readonly clipCount: number;
  readonly mediaCount: number;
  readonly thumbnailDataUrl: string | null;
  readonly updatedAt: string;
  readonly createdAt: string;
  readonly snapshotJson: string;
}

function readRawLibrary(): SavedProjectSummary[] {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedProjectSummary[]) : [];
  } catch {
    return [];
  }
}

function writeRawLibrary(entries: ReadonlyArray<SavedProjectSummary>): void {
  try {
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(entries.slice(0, 40)));
  } catch {
    // Handle storage quota gracefully without throwing inside UI flows.
  }
}

function pickThumbnail(project: BreatheCutProject): string | null {
  if (project.metadata.customThumbnailDataUrl) {
    return project.metadata.customThumbnailDataUrl;
  }
  for (const media of project.media) {
    if (media.thumbnailDataUrl) return media.thumbnailDataUrl;
  }
  return null;
}

export function listSavedProjects(): SavedProjectSummary[] {
  return readRawLibrary().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function upsertSavedProject(
  project: BreatheCutProject,
  filePath: string | null
): SavedProjectSummary[] {
  const existing = readRawLibrary();
  const snapshotJson = serializeProject(project);
  const summary: SavedProjectSummary = {
    id: project.metadata.id,
    name: project.metadata.name,
    filePath,
    storageLocation: filePath ?? project.metadata.storageLocation ?? 'Guardado local en la app',
    resolutionLabel: `${project.settings.resolution.width} × ${project.settings.resolution.height}`,
    aspectRatio:
      project.settings.aspectRatioLabel ??
      formatAspectRatio(project.settings.resolution.width, project.settings.resolution.height),
    frameRateLabel: project.settings.frameRate.label,
    durationTicks: computeTimelineDurationTicks(project.timeline),
    clipCount: project.timeline.items.length,
    mediaCount: project.media.length,
    thumbnailDataUrl: pickThumbnail(project),
    updatedAt: new Date().toISOString(),
    createdAt: project.metadata.createdAt,
    snapshotJson,
  };

  const next = [summary, ...existing.filter((entry) => entry.id !== project.metadata.id)];
  writeRawLibrary(next);
  return next;
}

export function deleteSavedProject(projectId: string): SavedProjectSummary[] {
  const next = readRawLibrary().filter((entry) => entry.id !== projectId);
  writeRawLibrary(next);
  return next;
}

export function loadProjectFromSummary(summary: SavedProjectSummary): BreatheCutProject | null {
  const parsed = parseProjectJson(summary.snapshotJson);
  return parsed.ok ? parsed.project : null;
}
