import fs from 'node:fs/promises';
import path from 'node:path';
import { dialog, ipcMain, type BrowserWindow, type OpenDialogOptions } from 'electron';
import { IPC_CHANNELS, assertNonEmptyString, assertStringArray } from './channels';

export const MEDIA_EXTENSIONS = {
  video: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'mts', 'm2ts', 'wmv', 'flv'],
  audio: ['wav', 'mp3', 'aac', 'm4a', 'flac', 'ogg', 'opus', 'wma', 'aiff'],
  image: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff'],
} as const;

const ALL_MEDIA_EXTENSIONS = [
  ...MEDIA_EXTENSIONS.video,
  ...MEDIA_EXTENSIONS.audio,
  ...MEDIA_EXTENSIONS.image,
];

/**
 * Explicit allowlist of absolute file paths authorized for read-only streaming
 * through the custom `breathecut-media://` protocol. Prevents arbitrary local
 * filesystem reads from the renderer process.
 */
const authorizedMediaPaths = new Set<string>();

export function isAuthorizedMediaPath(filePath: string): boolean {
  return authorizedMediaPaths.has(path.resolve(filePath));
}

export function authorizeMediaPath(filePath: string): string {
  const resolved = path.resolve(filePath);
  authorizedMediaPaths.add(resolved);
  return resolved;
}

export function toMediaProtocolUrl(filePath: string): string {
  const resolved = authorizeMediaPath(filePath);
  return `breathecut-media://local/${encodeURIComponent(resolved)}`;
}

async function inspectPath(filePath: string) {
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      return {
        path: filePath,
        exists: false,
        readable: false,
        sizeBytes: 0,
        lastModifiedMs: 0,
      };
    }
    return {
      path: filePath,
      exists: true,
      readable: true,
      sizeBytes: stat.size,
      lastModifiedMs: Math.round(stat.mtimeMs),
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    return {
      path: filePath,
      exists: code === 'EACCES' || code === 'EPERM',
      readable: false,
      sizeBytes: 0,
      lastModifiedMs: 0,
      errorCode: code ?? 'UNKNOWN',
    };
  }
}

export function registerMediaHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle(IPC_CHANNELS.MEDIA_PICK_FILES, async () => {
    const win = getMainWindow();
    const options: OpenDialogOptions = {
      title: 'Import Linked Media',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Supported Media', extensions: [...ALL_MEDIA_EXTENSIONS] },
        { name: 'Video', extensions: [...MEDIA_EXTENSIONS.video] },
        { name: 'Audio', extensions: [...MEDIA_EXTENSIONS.audio] },
        { name: 'Images', extensions: [...MEDIA_EXTENSIONS.image] },
      ],
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true as const, files: [] };
    }

    const files = await Promise.all(
      result.filePaths.map(async (rawPath) => {
        const info = await inspectPath(rawPath);
        const previewUrl = info.readable ? toMediaProtocolUrl(rawPath) : null;
        return {
          path: path.resolve(rawPath),
          name: path.basename(rawPath),
          sizeBytes: info.sizeBytes,
          lastModifiedMs: info.lastModifiedMs,
          readable: info.readable,
          previewUrl,
        };
      })
    );

    return { canceled: false as const, files };
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_RELINK_DIALOG, async (_event, rawHintName: unknown) => {
    const hintName = typeof rawHintName === 'string' ? rawHintName : 'media file';
    const win = getMainWindow();
    const options: OpenDialogOptions = {
      title: `Relink "${hintName}"`,
      properties: ['openFile'],
      filters: [{ name: 'Supported Media', extensions: [...ALL_MEDIA_EXTENSIONS] }],
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true as const };
    }

    const selected = path.resolve(result.filePaths[0]);
    const info = await inspectPath(selected);
    return {
      canceled: false as const,
      path: selected,
      name: path.basename(selected),
      sizeBytes: info.sizeBytes,
      lastModifiedMs: info.lastModifiedMs,
      readable: info.readable,
      previewUrl: info.readable ? toMediaProtocolUrl(selected) : null,
    };
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_CHECK_PATHS, async (_event, rawPaths: unknown) => {
    const paths = assertStringArray(rawPaths, 'paths');
    const statuses = await Promise.all(paths.map((p) => inspectPath(p)));
    return statuses.map((s) => ({
      ...s,
      previewUrl: s.readable ? toMediaProtocolUrl(s.path) : null,
    }));
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_STAT_FILE, async (_event, rawPath: unknown) => {
    const filePath = assertNonEmptyString(rawPath, 'filePath');
    return inspectPath(filePath);
  });

  ipcMain.handle(IPC_CHANNELS.MEDIA_REGISTER_PREVIEW_PATH, async (_event, rawPath: unknown) => {
    const filePath = assertNonEmptyString(rawPath, 'filePath');
    const info = await inspectPath(filePath);
    if (!info.readable) {
      return { readable: false, previewUrl: null };
    }
    return { readable: true, previewUrl: toMediaProtocolUrl(filePath) };
  });
}
