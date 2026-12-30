import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow, shell } from 'electron';

function resolveWindowIcon(): string | undefined {
  const candidates = process.platform === 'win32'
    ? [
        path.join(__dirname, '../../build/breathecut.ico'),
        path.join(__dirname, '../../dist/assets/aistudio/image_ea126b7d.png'),
        path.join(__dirname, '../../public/assets/aistudio/image_ea126b7d.png'),
      ]
    : [
        path.join(__dirname, '../../dist/assets/aistudio/image_ea126b7d.png'),
        path.join(__dirname, '../../public/assets/aistudio/image_ea126b7d.png'),
      ];
  return candidates.find((p) => fs.existsSync(p));
}

export function createMainWindow(): BrowserWindow {
  const icon = resolveWindowIcon();
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    title: 'BreatheCut',
    ...(icon ? { icon } : {}),
    backgroundColor: '#0E0F12',
    show: false,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  win.setMenuBarVisibility(true);

  win.webContents.on('will-navigate', (event, targetUrl) => {
    const devOrigin = process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:3000';
    if (!targetUrl.startsWith('file://') && !targetUrl.startsWith(devOrigin)) {
      event.preventDefault();
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  return win;
}
