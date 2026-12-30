import { parseProjectJson, serializeProject } from '../core/project/schema';
import type { BreatheCutProject } from '../types/project';
import { getPlatformBridge } from './platform';

export interface RecoveryDraft {
  readonly project: BreatheCutProject;
  readonly sourcePath: string | null;
  readonly savedAt: string;
}

export async function writeRecoveryDraft(
  project: BreatheCutProject,
  sourcePath: string | null
): Promise<void> {
  const bridge = getPlatformBridge();
  await bridge.project.writeRecovery(serializeProject(project), sourcePath);
}

export async function loadRecoveryDraft(): Promise<RecoveryDraft | null> {
  const bridge = getPlatformBridge();
  const res = await bridge.project.readRecovery();
  if (!res.exists) return null;
  const parsed = parseProjectJson(res.content);
  if (!parsed.ok) return null;
  return {
    project: parsed.project,
    sourcePath: res.sourcePath,
    savedAt: res.savedAt,
  };
}

export async function clearRecoveryDraft(): Promise<void> {
  const bridge = getPlatformBridge();
  await bridge.project.clearRecovery();
}
