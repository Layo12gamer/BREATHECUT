import fs from 'node:fs/promises';
import path from 'node:path';
import { app, dialog, ipcMain, type BrowserWindow, type OpenDialogOptions, type SaveDialogOptions } from 'electron';
import { IPC_CHANNELS, assertNonEmptyString, assertProjectJson } from './channels';

const RECOVERY_DIR = () => path.join(app.getPath('userData'), 'recovery');
const RECOVERY_FILE = () => path.join(RECOVERY_DIR(), 'autosave.bcut');
const RECOVERY_META = () => path.join(RECOVERY_DIR(), 'autosave.meta.json');

/**
 * Atomic write prevents truncating or corrupting a user's .bcut file
 * if the process exits or loses power mid-write.
 */
async function writeFileAtomic(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempPath, content, { encoding: 'utf8' });
  await fs.rename(tempPath, targetPath);
}

export function registerProjectHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle(IPC_CHANNELS.PROJECT_OPEN_DIALOG, async () => {
    const win = getMainWindow();
    const options: OpenDialogOptions = {
      title: 'Open BreatheCut Project',
      properties: ['openFile'],
      filters: [{ name: 'BreatheCut Project', extensions: ['bcut'] }],
    };
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true as const };
    }

    const filePath = result.filePaths[0];
    const content = await fs.readFile(filePath, { encoding: 'utf8' });
    return { canceled: false as const, filePath, content };
  });

  ipcMain.handle(IPC_CHANNELS.PROJECT_READ_FILE, async (_event, rawPath: unknown) => {
    const filePath = assertNonEmptyString(rawPath, 'filePath');
    if (path.extname(filePath).toLowerCase() !== '.bcut') {
      throw new Error('Only .bcut project files can be opened.');
    }
    const content = await fs.readFile(filePath, { encoding: 'utf8' });
    return { filePath, content };
  });

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_SAVE,
    async (_event, rawPath: unknown, rawContent: unknown) => {
      const filePath = assertNonEmptyString(rawPath, 'filePath');
      const content = assertProjectJson(rawContent);
      if (path.extname(filePath).toLowerCase() !== '.bcut') {
        throw new Error('Project files must use the .bcut extension.');
      }
      await writeFileAtomic(filePath, content);
      return { filePath, savedAt: new Date().toISOString() };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_SAVE_AS_DIALOG,
    async (_event, rawSuggestedName: unknown, rawContent: unknown) => {
      const suggestedName = assertNonEmptyString(rawSuggestedName, 'suggestedName');
      const content = assertProjectJson(rawContent);
      const safeName = suggestedName.replace(/[<>:"/\\|?*]/g, '_');
      const defaultPath = safeName.toLowerCase().endsWith('.bcut')
        ? safeName
        : `${safeName}.bcut`;

      const win = getMainWindow();
      const options: SaveDialogOptions = {
        title: 'Save BreatheCut Project',
        defaultPath,
        filters: [{ name: 'BreatheCut Project', extensions: ['bcut'] }],
      };
      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options);

      if (result.canceled || !result.filePath) {
        return { canceled: true as const };
      }

      const finalPath = result.filePath.toLowerCase().endsWith('.bcut')
        ? result.filePath
        : `${result.filePath}.bcut`;

      await writeFileAtomic(finalPath, content);
      return { canceled: false as const, filePath: finalPath, savedAt: new Date().toISOString() };
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.PROJECT_WRITE_RECOVERY,
    async (_event, rawContent: unknown, rawSourcePath: unknown) => {
      const content = assertProjectJson(rawContent);
      const sourcePath =
        typeof rawSourcePath === 'string' && rawSourcePath.trim().length > 0
          ? rawSourcePath
          : null;
      await writeFileAtomic(RECOVERY_FILE(), content);
      await writeFileAtomic(
        RECOVERY_META(),
        JSON.stringify({ sourcePath, savedAt: new Date().toISOString() })
      );
      return { ok: true as const };
    }
  );

  ipcMain.handle(IPC_CHANNELS.PROJECT_READ_RECOVERY, async () => {
    try {
      const [content, metaRaw] = await Promise.all([
        fs.readFile(RECOVERY_FILE(), { encoding: 'utf8' }),
        fs.readFile(RECOVERY_META(), { encoding: 'utf8' }),
      ]);
      const meta = JSON.parse(metaRaw) as { sourcePath?: string | null; savedAt?: string };
      return {
        exists: true as const,
        content,
        sourcePath: meta.sourcePath ?? null,
        savedAt: meta.savedAt ?? new Date().toISOString(),
      };
    } catch {
      return { exists: false as const };
    }
  });

  ipcMain.handle(IPC_CHANNELS.PROJECT_CLEAR_RECOVERY, async () => {
    await Promise.allSettled([
      fs.rm(RECOVERY_FILE(), { force: true }),
      fs.rm(RECOVERY_META(), { force: true }),
    ]);
    return { ok: true as const };
  });
}
