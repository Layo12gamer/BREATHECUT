"use strict";

// electron/preload/index.ts
var import_electron = require("electron");

// electron/ipc/channels.ts
var IPC_CHANNELS = {
  // App / environment
  APP_GET_INFO: "breathecut:app:get-info",
  // Project (.bcut) file operations
  PROJECT_OPEN_DIALOG: "breathecut:project:open-dialog",
  PROJECT_READ_FILE: "breathecut:project:read-file",
  PROJECT_SAVE: "breathecut:project:save",
  PROJECT_SAVE_AS_DIALOG: "breathecut:project:save-as-dialog",
  PROJECT_WRITE_RECOVERY: "breathecut:project:write-recovery",
  PROJECT_READ_RECOVERY: "breathecut:project:read-recovery",
  PROJECT_CLEAR_RECOVERY: "breathecut:project:clear-recovery",
  // Linked media operations
  MEDIA_PICK_FILES: "breathecut:media:pick-files",
  MEDIA_RELINK_DIALOG: "breathecut:media:relink-dialog",
  MEDIA_CHECK_PATHS: "breathecut:media:check-paths",
  MEDIA_STAT_FILE: "breathecut:media:stat-file",
  MEDIA_REGISTER_PREVIEW_PATH: "breathecut:media:register-preview-path",
  // Native FFmpeg discovery (read-only status in 0.1)
  RENDER_GET_BACKEND_STATUS: "breathecut:render:get-backend-status"
};
var MAX_PROJECT_BYTES = 64 * 1024 * 1024;

// electron/preload/index.ts
var api = {
  runtime: "electron",
  app: {
    getInfo: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO)
  },
  project: {
    openDialog: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_OPEN_DIALOG),
    readFile: (filePath) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_READ_FILE, filePath),
    save: (filePath, content) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE, filePath, content),
    saveAsDialog: (suggestedName, content) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_SAVE_AS_DIALOG, suggestedName, content),
    writeRecovery: (content, sourcePath) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_WRITE_RECOVERY, content, sourcePath),
    readRecovery: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_READ_RECOVERY),
    clearRecovery: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.PROJECT_CLEAR_RECOVERY)
  },
  media: {
    pickFiles: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.MEDIA_PICK_FILES),
    relinkDialog: (hintName) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.MEDIA_RELINK_DIALOG, hintName),
    checkPaths: (paths) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.MEDIA_CHECK_PATHS, paths),
    statFile: (filePath) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.MEDIA_STAT_FILE, filePath),
    registerPreviewPath: (filePath) => import_electron.ipcRenderer.invoke(IPC_CHANNELS.MEDIA_REGISTER_PREVIEW_PATH, filePath)
  },
  render: {
    getBackendStatus: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.RENDER_GET_BACKEND_STATUS)
  }
};
import_electron.contextBridge.exposeInMainWorld("breathecut", api);
