import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../ipc/channels';

const MENU_ACTIONS = new Set([
  'new-project',
  'open-project',
  'save-project',
  'save-project-as',
  'import-media',
  'undo',
  'redo',
  'toggle-playback',
  'go-start',
  'go-end',
] as const);

/**
 * Restricted preload bridge.
 * Exposes ONLY explicit, typed operations — never raw ipcRenderer, fs, or Node globals.
 */
const api = {
  runtime: 'electron' as const,

  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
    onMenuAction: (listener: (action: (typeof MENU_ACTIONS extends Set<infer T> ? T : never)) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, action: unknown) => {
        if (typeof action === 'string' && MENU_ACTIONS.has(action as never)) {
          listener(action as (typeof MENU_ACTIONS extends Set<infer T> ? T : never));
        }
      };
      ipcRenderer.on(IPC_CHANNELS.APP_MENU_ACTION, handler);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.APP_MENU_ACTION, handler);
    },
  },

  project: {
    openDialog: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_OPEN_DIALOG),
    readFile: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PROJECT_READ_FILE, filePath),
    save: (filePath: string, content: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE, filePath, content),
    saveAsDialog: (suggestedName: string, content: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE_AS_DIALOG, suggestedName, content),
    writeRecovery: (content: string, sourcePath: string | null) =>
      ipcRenderer.invoke(IPC_CHANNELS.PROJECT_WRITE_RECOVERY, content, sourcePath),
    readRecovery: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_READ_RECOVERY),
    clearRecovery: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CLEAR_RECOVERY),
  },

  media: {
    pickFiles: () => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_PICK_FILES),
    relinkDialog: (hintName: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.MEDIA_RELINK_DIALOG, hintName),
    checkPaths: (paths: string[]) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_CHECK_PATHS, paths),
    statFile: (filePath: string) => ipcRenderer.invoke(IPC_CHANNELS.MEDIA_STAT_FILE, filePath),
    registerPreviewPath: (filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.MEDIA_REGISTER_PREVIEW_PATH, filePath),
  },

  render: {
    getBackendStatus: () => ipcRenderer.invoke(IPC_CHANNELS.RENDER_GET_BACKEND_STATUS),
  },
};

contextBridge.exposeInMainWorld('breathecut', api);
