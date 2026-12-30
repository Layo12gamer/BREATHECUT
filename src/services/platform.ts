import { ACCEPT_ATTRIBUTE } from '../core/media/formats';
import type { AppMenuAction, BreatheCutDesktopAPI, PickedMediaFile, UpdateStatus } from '../types/ipc';

const BROWSER_RECOVERY_KEY = 'breathecut:recovery:draft';
const BROWSER_RECOVERY_META_KEY = 'breathecut:recovery:meta';

/**
 * Session-scoped object URL map for files picked in browser preview mode.
 * Not persisted to .bcut files — only original filenames/paths are persisted.
 */
const sessionFileUrls = new Map<string, { url: string; file: File }>();

export function registerSessionFile(file: File, virtualPath?: string): PickedMediaFile {
  const path = virtualPath ?? file.name;
  const existing = sessionFileUrls.get(path);
  if (existing) {
    return {
      path,
      name: file.name,
      sizeBytes: file.size,
      lastModifiedMs: file.lastModified,
      readable: true,
      previewUrl: existing.url,
      fileObject: file,
    };
  }
  const url = URL.createObjectURL(file);
  sessionFileUrls.set(path, { url, file });
  return {
    path,
    name: file.name,
    sizeBytes: file.size,
    lastModifiedMs: file.lastModified,
    readable: true,
    previewUrl: url,
    fileObject: file,
  };
}

export function getSessionPreviewUrl(originalPath: string): string | null {
  return sessionFileUrls.get(originalPath)?.url ?? null;
}

export function getSessionFileObject(originalPath: string): File | undefined {
  return sessionFileUrls.get(originalPath)?.file;
}

function pickFilesViaInput(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = 'none';

    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    input.onchange = () => {
      const files = input.files ? Array.from(input.files) : [];
      cleanup();
      resolve(files);
    };

    input.oncancel = () => {
      cleanup();
      resolve([]);
    };

    document.body.appendChild(input);
    input.click();
  });
}

function triggerDownload(filename: string, content: string): void {
  const finalName = filename.toLowerCase().endsWith('.bcut') ? filename : `${filename}.bcut`;
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = finalName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const browserUpdateStatus: UpdateStatus = {
  state: 'development',
  message: 'El actualizador está disponible en la aplicación de escritorio instalada.',
};

const browserUpdates: BreatheCutDesktopAPI['updates'] = {
  getStatus: async () => browserUpdateStatus,
  check: async () => browserUpdateStatus,
  download: async () => browserUpdateStatus,
  install: async () => ({
    ok: false,
    message: 'Las actualizaciones solo se instalan desde BreatheCut para Windows.',
  }),
  onStatus: (_listener: (status: UpdateStatus) => void) => () => undefined,
};

const browserAdapter: BreatheCutDesktopAPI = {
  runtime: 'browser',

  app: {
    getInfo: async () => ({
      name: 'BreatheCut',
      version: '1.0.0',
      platform: navigator.platform || 'browser',
      arch: 'web',
    }),
    // Native application menus do not exist in browser preview mode.
    // Keep the bridge contract complete with a safe no-op subscription.
    onMenuAction: (_listener: (action: AppMenuAction) => void) => () => undefined,
  },

  project: {
    openDialog: async () => {
      const files = await pickFilesViaInput('.bcut,application/json', false);
      if (files.length === 0) return { canceled: true };
      const file = files[0];
      const content = await file.text();
      return { canceled: false, filePath: file.name, content };
    },

    readFile: async () => {
      throw new Error('Direct filesystem reads require the BreatheCut Electron desktop runtime.');
    },

    save: async (filePath: string, content: string) => {
      triggerDownload(filePath, content);
      return { filePath, savedAt: new Date().toISOString() };
    },

    saveAsDialog: async (suggestedName: string, content: string) => {
      const safeName = suggestedName.replace(/[<>:"/\\|?*]/g, '_');
      const finalName = safeName.toLowerCase().endsWith('.bcut') ? safeName : `${safeName}.bcut`;
      triggerDownload(finalName, content);
      return { canceled: false, filePath: finalName, savedAt: new Date().toISOString() };
    },

    writeRecovery: async (content: string, sourcePath: string | null) => {
      try {
        localStorage.setItem(BROWSER_RECOVERY_KEY, content);
        localStorage.setItem(
          BROWSER_RECOVERY_META_KEY,
          JSON.stringify({ sourcePath, savedAt: new Date().toISOString() })
        );
      } catch {
        // Ignore storage quota issues cleanly.
      }
      return { ok: true };
    },

    readRecovery: async () => {
      try {
        const content = localStorage.getItem(BROWSER_RECOVERY_KEY);
        const metaRaw = localStorage.getItem(BROWSER_RECOVERY_META_KEY);
        if (!content) return { exists: false };
        const meta = metaRaw ? (JSON.parse(metaRaw) as { sourcePath?: string | null; savedAt?: string }) : {};
        return {
          exists: true,
          content,
          sourcePath: meta.sourcePath ?? null,
          savedAt: meta.savedAt ?? new Date().toISOString(),
        };
      } catch {
        return { exists: false };
      }
    },

    clearRecovery: async () => {
      try {
        localStorage.removeItem(BROWSER_RECOVERY_KEY);
        localStorage.removeItem(BROWSER_RECOVERY_META_KEY);
      } catch {
        // Ignore
      }
      return { ok: true };
    },
  },

  media: {
    pickFiles: async () => {
      const files = await pickFilesViaInput(ACCEPT_ATTRIBUTE, true);
      if (files.length === 0) return { canceled: true, files: [] };
      const mapped = files.map((file) => registerSessionFile(file));
      return { canceled: false, files: mapped };
    },

    relinkDialog: async () => {
      const files = await pickFilesViaInput(ACCEPT_ATTRIBUTE, false);
      if (files.length === 0) return { canceled: true };
      const picked = registerSessionFile(files[0]);
      return { ...picked, canceled: false };
    },

    checkPaths: async (paths: string[]) =>
      paths.map((p) => {
        const entry = sessionFileUrls.get(p);
        if (!entry) {
          return {
            path: p,
            exists: false,
            readable: false,
            sizeBytes: 0,
            lastModifiedMs: 0,
            previewUrl: null,
            errorCode: 'BROWSER_RELINK_REQUIRED',
          };
        }
        return {
          path: p,
          exists: true,
          readable: true,
          sizeBytes: entry.file.size,
          lastModifiedMs: entry.file.lastModified,
          previewUrl: entry.url,
        };
      }),

    statFile: async (filePath: string) => {
      const entry = sessionFileUrls.get(filePath);
      if (!entry) {
        return {
          path: filePath,
          exists: false,
          readable: false,
          sizeBytes: 0,
          lastModifiedMs: 0,
          errorCode: 'BROWSER_RELINK_REQUIRED',
        };
      }
      return {
        path: filePath,
        exists: true,
        readable: true,
        sizeBytes: entry.file.size,
        lastModifiedMs: entry.file.lastModified,
      };
    },

    registerPreviewPath: async (filePath: string) => {
      const url = getSessionPreviewUrl(filePath);
      return { readable: url !== null, previewUrl: url };
    },
  },

  updates: browserUpdates,

  render: {
    getBackendStatus: async () => ({
      available: false,
      executablePath: null,
      version: null,
      licensingNote:
        'Export rendering uses FFmpeg inside the BreatheCut Windows desktop runtime. No binaries are bundled in 0.1.',
      exportImplemented: false,
    }),
  },
};




export function getPlatformBridge(): BreatheCutDesktopAPI {
  if (typeof window !== 'undefined' && window.breathecut) {
    return window.breathecut;
  }
  return browserAdapter;
}

export function isElectronRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.breathecut);
}
