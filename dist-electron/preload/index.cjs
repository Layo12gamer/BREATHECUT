"use strict";

// electron/preload/index.ts
var import_electron = require("electron");

// electron/ipc/channels.ts
var IPC_CHANNELS = {
  APP_GET_INFO: "breathecut:app:get-info",
  APP_MENU_ACTION: "breathecut:app:menu-action",
  PROJECT_OPEN_DIALOG: "breathecut:project:open-dialog",
  PROJECT_READ_FILE: "breathecut:project:read-file",
  PROJECT_SAVE: "breathecut:project:save",
  PROJECT_SAVE_AS_DIALOG: "breathecut:project:save-as-dialog",
  PROJECT_WRITE_RECOVERY: "breathecut:project:write-recovery",
  PROJECT_READ_RECOVERY: "breathecut:project:read-recovery",
  PROJECT_CLEAR_RECOVERY: "breathecut:project:clear-recovery",
  MEDIA_PICK_FILES: "breathecut:media:pick-files",
  MEDIA_RELINK_DIALOG: "breathecut:media:relink-dialog",
  MEDIA_CHECK_PATHS: "breathecut:media:check-paths",
  MEDIA_STAT_FILE: "breathecut:media:stat-file",
  MEDIA_REGISTER_PREVIEW_PATH: "breathecut:media:register-preview-path",
  RENDER_GET_BACKEND_STATUS: "breathecut:render:get-backend-status",
  UPDATES_GET_STATUS: "breathecut:updates:get-status",
  UPDATES_CHECK: "breathecut:updates:check",
  UPDATES_DOWNLOAD: "breathecut:updates:download",
  UPDATES_INSTALL: "breathecut:updates:install",
  UPDATES_STATUS: "breathecut:updates:status"
};
var MAX_PROJECT_BYTES = 64 * 1024 * 1024;

// electron/preload/index.ts
var MENU_ACTIONS = /* @__PURE__ */ new Set(["new-project", "open-project", "save-project", "save-project-as", "import-media", "undo", "redo", "toggle-playback", "go-start", "go-end"]);
var api = {
  runtime: "electron",
  app: {
    getInfo: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
    onMenuAction: (listener) => {
      const handler = (_event, action) => {
        if (typeof action === "string" && MENU_ACTIONS.has(action)) listener(action);
      };
      import_electron.ipcRenderer.on(IPC_CHANNELS.APP_MENU_ACTION, handler);
      return () => import_electron.ipcRenderer.removeListener(IPC_CHANNELS.APP_MENU_ACTION, handler);
    }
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
  render: { getBackendStatus: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.RENDER_GET_BACKEND_STATUS) },
  updates: {
    getStatus: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.UPDATES_GET_STATUS),
    check: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.UPDATES_CHECK),
    download: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.UPDATES_DOWNLOAD),
    install: () => import_electron.ipcRenderer.invoke(IPC_CHANNELS.UPDATES_INSTALL),
    onStatus: (listener) => {
      const handler = (_event, status) => listener(status);
      import_electron.ipcRenderer.on(IPC_CHANNELS.UPDATES_STATUS, handler);
      return () => import_electron.ipcRenderer.removeListener(IPC_CHANNELS.UPDATES_STATUS, handler);
    }
  }
};
import_electron.contextBridge.exposeInMainWorld("breathecut", api);
