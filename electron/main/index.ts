import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, ipcMain, net, protocol } from 'electron';
import { IPC_CHANNELS } from '../ipc/channels';
import { isAuthorizedMediaPath, registerMediaHandlers } from '../ipc/mediaHandlers';
import { registerProjectHandlers } from '../ipc/projectHandlers';
import { probeFFmpegBackend } from '../native/ffmpegBackend';
import { createApplicationMenu } from './menu';
import { createMainWindow } from './window';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'breathecut-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: false,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;

function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
}

function registerCoreHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, () => ({
    name: 'BreatheCut',
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
  }));

  ipcMain.handle(IPC_CHANNELS.RENDER_GET_BACKEND_STATUS, () => probeFFmpegBackend());
}

function registerMediaProtocol(): void {
  protocol.handle('breathecut-media', (request) => {
    const parsed = new URL(request.url);
    const encodedPath = parsed.pathname.startsWith('/')
      ? parsed.pathname.slice(1)
      : parsed.pathname;
    const targetPath = path.resolve(decodeURIComponent(encodedPath));

    if (!isAuthorizedMediaPath(targetPath)) {
      return new Response('Forbidden: media path not authorized in session.', { status: 403 });
    }

    return net.fetch(pathToFileURL(targetPath).toString(), {
      headers: request.headers,
    });
  });
}

app.whenReady().then(() => {
  registerMediaProtocol();
  registerCoreHandlers();
  registerProjectHandlers(getMainWindow);
  registerMediaHandlers(getMainWindow);

  createApplicationMenu(getMainWindow);
  mainWindow = createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
