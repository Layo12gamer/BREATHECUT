"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// electron/main/index.ts
var import_node_path4 = __toESM(require("node:path"), 1);
var import_node_url = require("node:url");
var import_electron4 = require("electron");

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
function assertNonEmptyString(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Invalid IPC argument: ${label} must be a non-empty string.`);
  }
  if (value.includes("\0")) {
    throw new Error(`Invalid IPC argument: ${label} contains forbidden null byte.`);
  }
  return value;
}
function assertProjectJson(value) {
  if (typeof value !== "string") {
    throw new Error("Invalid IPC argument: project content must be a string.");
  }
  if (Buffer.byteLength(value, "utf8") > MAX_PROJECT_BYTES) {
    throw new Error("Invalid IPC argument: project file exceeds maximum allowed size (64 MB).");
  }
  return value;
}
function assertStringArray(value, label, maxItems = 2e3) {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid IPC argument: ${label} must be an array.`);
  }
  if (value.length > maxItems) {
    throw new Error(`Invalid IPC argument: ${label} exceeds maximum item count (${maxItems}).`);
  }
  return value.map((item, idx) => assertNonEmptyString(item, `${label}[${idx}]`));
}

// electron/ipc/mediaHandlers.ts
var import_promises = __toESM(require("node:fs/promises"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var import_electron = require("electron");
var MEDIA_EXTENSIONS = {
  video: ["mp4", "mov", "mkv", "webm", "avi", "m4v", "mts", "m2ts", "wmv", "flv"],
  audio: ["wav", "mp3", "aac", "m4a", "flac", "ogg", "opus", "wma", "aiff"],
  image: ["png", "jpg", "jpeg", "webp", "bmp", "gif", "tif", "tiff"]
};
var ALL_MEDIA_EXTENSIONS = [
  ...MEDIA_EXTENSIONS.video,
  ...MEDIA_EXTENSIONS.audio,
  ...MEDIA_EXTENSIONS.image
];
var authorizedMediaPaths = /* @__PURE__ */ new Set();
function isAuthorizedMediaPath(filePath) {
  return authorizedMediaPaths.has(import_node_path.default.resolve(filePath));
}
function authorizeMediaPath(filePath) {
  const resolved = import_node_path.default.resolve(filePath);
  authorizedMediaPaths.add(resolved);
  return resolved;
}
function toMediaProtocolUrl(filePath) {
  const resolved = authorizeMediaPath(filePath);
  return `breathecut-media://local/${encodeURIComponent(resolved)}`;
}
async function inspectPath(filePath) {
  try {
    const stat = await import_promises.default.stat(filePath);
    if (!stat.isFile()) {
      return {
        path: filePath,
        exists: false,
        readable: false,
        sizeBytes: 0,
        lastModifiedMs: 0
      };
    }
    return {
      path: filePath,
      exists: true,
      readable: true,
      sizeBytes: stat.size,
      lastModifiedMs: Math.round(stat.mtimeMs)
    };
  } catch (err) {
    const code = err?.code;
    return {
      path: filePath,
      exists: code === "EACCES" || code === "EPERM",
      readable: false,
      sizeBytes: 0,
      lastModifiedMs: 0,
      errorCode: code ?? "UNKNOWN"
    };
  }
}
function registerMediaHandlers(getMainWindow2) {
  import_electron.ipcMain.handle(IPC_CHANNELS.MEDIA_PICK_FILES, async () => {
    const win = getMainWindow2();
    const result = await import_electron.dialog.showOpenDialog(win ?? void 0, {
      title: "Import Linked Media",
      properties: ["openFile", "multiSelections"],
      filters: [
        { name: "Supported Media", extensions: ALL_MEDIA_EXTENSIONS },
        { name: "Video", extensions: [...MEDIA_EXTENSIONS.video] },
        { name: "Audio", extensions: [...MEDIA_EXTENSIONS.audio] },
        { name: "Images", extensions: [...MEDIA_EXTENSIONS.image] }
      ]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, files: [] };
    }
    const files = await Promise.all(
      result.filePaths.map(async (rawPath) => {
        const info = await inspectPath(rawPath);
        const previewUrl = info.readable ? toMediaProtocolUrl(rawPath) : null;
        return {
          path: import_node_path.default.resolve(rawPath),
          name: import_node_path.default.basename(rawPath),
          sizeBytes: info.sizeBytes,
          lastModifiedMs: info.lastModifiedMs,
          readable: info.readable,
          previewUrl
        };
      })
    );
    return { canceled: false, files };
  });
  import_electron.ipcMain.handle(IPC_CHANNELS.MEDIA_RELINK_DIALOG, async (_event, rawHintName) => {
    const hintName = typeof rawHintName === "string" ? rawHintName : "media file";
    const win = getMainWindow2();
    const result = await import_electron.dialog.showOpenDialog(win ?? void 0, {
      title: `Relink "${hintName}"`,
      properties: ["openFile"],
      filters: [{ name: "Supported Media", extensions: ALL_MEDIA_EXTENSIONS }]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    const selected = import_node_path.default.resolve(result.filePaths[0]);
    const info = await inspectPath(selected);
    return {
      canceled: false,
      path: selected,
      name: import_node_path.default.basename(selected),
      sizeBytes: info.sizeBytes,
      lastModifiedMs: info.lastModifiedMs,
      readable: info.readable,
      previewUrl: info.readable ? toMediaProtocolUrl(selected) : null
    };
  });
  import_electron.ipcMain.handle(IPC_CHANNELS.MEDIA_CHECK_PATHS, async (_event, rawPaths) => {
    const paths = assertStringArray(rawPaths, "paths");
    const statuses = await Promise.all(paths.map((p) => inspectPath(p)));
    return statuses.map((s) => ({
      ...s,
      previewUrl: s.readable ? toMediaProtocolUrl(s.path) : null
    }));
  });
  import_electron.ipcMain.handle(IPC_CHANNELS.MEDIA_STAT_FILE, async (_event, rawPath) => {
    const filePath = assertNonEmptyString(rawPath, "filePath");
    return inspectPath(filePath);
  });
  import_electron.ipcMain.handle(IPC_CHANNELS.MEDIA_REGISTER_PREVIEW_PATH, async (_event, rawPath) => {
    const filePath = assertNonEmptyString(rawPath, "filePath");
    const info = await inspectPath(filePath);
    if (!info.readable) {
      return { readable: false, previewUrl: null };
    }
    return { readable: true, previewUrl: toMediaProtocolUrl(filePath) };
  });
}

// electron/ipc/projectHandlers.ts
var import_promises2 = __toESM(require("node:fs/promises"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);
var import_electron2 = require("electron");
var RECOVERY_DIR = () => import_node_path2.default.join(import_electron2.app.getPath("userData"), "recovery");
var RECOVERY_FILE = () => import_node_path2.default.join(RECOVERY_DIR(), "autosave.bcut");
var RECOVERY_META = () => import_node_path2.default.join(RECOVERY_DIR(), "autosave.meta.json");
async function writeFileAtomic(targetPath, content) {
  const dir = import_node_path2.default.dirname(targetPath);
  await import_promises2.default.mkdir(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await import_promises2.default.writeFile(tempPath, content, { encoding: "utf8" });
  await import_promises2.default.rename(tempPath, targetPath);
}
function registerProjectHandlers(getMainWindow2) {
  import_electron2.ipcMain.handle(IPC_CHANNELS.PROJECT_OPEN_DIALOG, async () => {
    const win = getMainWindow2();
    const result = await import_electron2.dialog.showOpenDialog(win ?? void 0, {
      title: "Open BreatheCut Project",
      properties: ["openFile"],
      filters: [{ name: "BreatheCut Project", extensions: ["bcut"] }]
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    const filePath = result.filePaths[0];
    const content = await import_promises2.default.readFile(filePath, { encoding: "utf8" });
    return { canceled: false, filePath, content };
  });
  import_electron2.ipcMain.handle(IPC_CHANNELS.PROJECT_READ_FILE, async (_event, rawPath) => {
    const filePath = assertNonEmptyString(rawPath, "filePath");
    if (import_node_path2.default.extname(filePath).toLowerCase() !== ".bcut") {
      throw new Error("Only .bcut project files can be opened.");
    }
    const content = await import_promises2.default.readFile(filePath, { encoding: "utf8" });
    return { filePath, content };
  });
  import_electron2.ipcMain.handle(
    IPC_CHANNELS.PROJECT_SAVE,
    async (_event, rawPath, rawContent) => {
      const filePath = assertNonEmptyString(rawPath, "filePath");
      const content = assertProjectJson(rawContent);
      if (import_node_path2.default.extname(filePath).toLowerCase() !== ".bcut") {
        throw new Error("Project files must use the .bcut extension.");
      }
      await writeFileAtomic(filePath, content);
      return { filePath, savedAt: (/* @__PURE__ */ new Date()).toISOString() };
    }
  );
  import_electron2.ipcMain.handle(
    IPC_CHANNELS.PROJECT_SAVE_AS_DIALOG,
    async (_event, rawSuggestedName, rawContent) => {
      const suggestedName = assertNonEmptyString(rawSuggestedName, "suggestedName");
      const content = assertProjectJson(rawContent);
      const safeName = suggestedName.replace(/[<>:"/\\|?*]/g, "_");
      const defaultPath = safeName.toLowerCase().endsWith(".bcut") ? safeName : `${safeName}.bcut`;
      const win = getMainWindow2();
      const result = await import_electron2.dialog.showSaveDialog(win ?? void 0, {
        title: "Save BreatheCut Project",
        defaultPath,
        filters: [{ name: "BreatheCut Project", extensions: ["bcut"] }]
      });
      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }
      const finalPath = result.filePath.toLowerCase().endsWith(".bcut") ? result.filePath : `${result.filePath}.bcut`;
      await writeFileAtomic(finalPath, content);
      return { canceled: false, filePath: finalPath, savedAt: (/* @__PURE__ */ new Date()).toISOString() };
    }
  );
  import_electron2.ipcMain.handle(
    IPC_CHANNELS.PROJECT_WRITE_RECOVERY,
    async (_event, rawContent, rawSourcePath) => {
      const content = assertProjectJson(rawContent);
      const sourcePath = typeof rawSourcePath === "string" && rawSourcePath.trim().length > 0 ? rawSourcePath : null;
      await writeFileAtomic(RECOVERY_FILE(), content);
      await writeFileAtomic(
        RECOVERY_META(),
        JSON.stringify({ sourcePath, savedAt: (/* @__PURE__ */ new Date()).toISOString() })
      );
      return { ok: true };
    }
  );
  import_electron2.ipcMain.handle(IPC_CHANNELS.PROJECT_READ_RECOVERY, async () => {
    try {
      const [content, metaRaw] = await Promise.all([
        import_promises2.default.readFile(RECOVERY_FILE(), { encoding: "utf8" }),
        import_promises2.default.readFile(RECOVERY_META(), { encoding: "utf8" })
      ]);
      const meta = JSON.parse(metaRaw);
      return {
        exists: true,
        content,
        sourcePath: meta.sourcePath ?? null,
        savedAt: meta.savedAt ?? (/* @__PURE__ */ new Date()).toISOString()
      };
    } catch {
      return { exists: false };
    }
  });
  import_electron2.ipcMain.handle(IPC_CHANNELS.PROJECT_CLEAR_RECOVERY, async () => {
    await Promise.allSettled([
      import_promises2.default.rm(RECOVERY_FILE(), { force: true }),
      import_promises2.default.rm(RECOVERY_META(), { force: true })
    ]);
    return { ok: true };
  });
}

// electron/native/ffmpegBackend.ts
var import_node_child_process = require("node:child_process");
var import_node_util = require("node:util");
var execFileAsync = (0, import_node_util.promisify)(import_node_child_process.execFile);
async function probeFFmpegBackend(customPath) {
  const candidate = customPath && customPath.trim().length > 0 ? customPath : "ffmpeg";
  try {
    const { stdout } = await execFileAsync(candidate, ["-version"], {
      timeout: 3e3,
      windowsHide: true
    });
    const firstLine = stdout.split(/\r?\n/)[0]?.trim() ?? null;
    return {
      available: true,
      executablePath: candidate,
      version: firstLine,
      licensingNote: "Using external FFmpeg executable. No binaries are bundled with BreatheCut 0.1.",
      exportImplemented: false
    };
  } catch {
    return {
      available: false,
      executablePath: null,
      version: null,
      licensingNote: "FFmpeg was not detected on PATH. No binaries are bundled in BreatheCut 0.1 to preserve clean LGPL/GPL licensing.",
      exportImplemented: false
    };
  }
}

// electron/main/window.ts
var import_node_path3 = __toESM(require("node:path"), 1);
var import_electron3 = require("electron");
function createMainWindow() {
  const win = new import_electron3.BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    title: "BreatheCut",
    backgroundColor: "#0E0F12",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: import_node_path3.default.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false
    }
  });
  win.webContents.on("will-navigate", (event, targetUrl) => {
    const devOrigin = process.env.VITE_DEV_SERVER_URL ?? "http://localhost:3000";
    if (!targetUrl.startsWith("file://") && !targetUrl.startsWith(devOrigin)) {
      event.preventDefault();
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      void import_electron3.shell.openExternal(url);
    }
    return { action: "deny" };
  });
  win.once("ready-to-show", () => {
    win.show();
  });
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(import_node_path3.default.join(__dirname, "../../dist/index.html"));
  }
  return win;
}

// electron/main/index.ts
import_electron4.protocol.registerSchemesAsPrivileged([
  {
    scheme: "breathecut-media",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: false
    }
  }
]);
var mainWindow = null;
function getMainWindow() {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
}
function registerCoreHandlers() {
  import_electron4.ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, () => ({
    name: "BreatheCut",
    version: import_electron4.app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome
  }));
  import_electron4.ipcMain.handle(IPC_CHANNELS.RENDER_GET_BACKEND_STATUS, () => probeFFmpegBackend());
}
function registerMediaProtocol() {
  import_electron4.protocol.handle("breathecut-media", (request) => {
    const parsed = new URL(request.url);
    const encodedPath = parsed.pathname.startsWith("/") ? parsed.pathname.slice(1) : parsed.pathname;
    const targetPath = import_node_path4.default.resolve(decodeURIComponent(encodedPath));
    if (!isAuthorizedMediaPath(targetPath)) {
      return new Response("Forbidden: media path not authorized in session.", { status: 403 });
    }
    return import_electron4.net.fetch((0, import_node_url.pathToFileURL)(targetPath).toString(), {
      headers: request.headers
    });
  });
}
import_electron4.app.whenReady().then(() => {
  registerMediaProtocol();
  registerCoreHandlers();
  registerProjectHandlers(getMainWindow);
  registerMediaHandlers(getMainWindow);
  mainWindow = createMainWindow();
  import_electron4.app.on("activate", () => {
    if (import_electron4.BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});
import_electron4.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    import_electron4.app.quit();
  }
});
