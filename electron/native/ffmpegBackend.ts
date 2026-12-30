import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface FFmpegBackendStatus {
  available: boolean;
  executablePath: string | null;
  version: string | null;
  licensingNote: string;
  exportImplemented: boolean;
}

/**
 * Modular native FFmpeg adapter.
 * BreatheCut 0.1 does not bundle FFmpeg binaries and does not execute fake exports.
 * This module checks for an existing external FFmpeg installation for future export pipelines.
 */
export async function probeFFmpegBackend(customPath?: string): Promise<FFmpegBackendStatus> {
  const candidate = customPath && customPath.trim().length > 0 ? customPath : 'ffmpeg';

  try {
    const { stdout } = await execFileAsync(candidate, ['-version'], {
      timeout: 3000,
      windowsHide: true,
    });
    const firstLine = stdout.split(/\r?\n/)[0]?.trim() ?? null;
    return {
      available: true,
      executablePath: candidate,
      version: firstLine,
      licensingNote:
        'Using external FFmpeg executable. No binaries are bundled with BreatheCut 0.1.',
      exportImplemented: false,
    };
  } catch {
    return {
      available: false,
      executablePath: null,
      version: null,
      licensingNote:
        'FFmpeg was not detected on PATH. No binaries are bundled in BreatheCut 0.1 to preserve clean LGPL/GPL licensing.',
      exportImplemented: false,
    };
  }
}
