import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';

type MenuAction =
  | 'new-project'
  | 'open-project'
  | 'save-project'
  | 'save-project-as'
  | 'import-media'
  | 'undo'
  | 'redo'
  | 'toggle-playback'
  | 'go-start'
  | 'go-end';

export function installApplicationMenu(getWindow: () => BrowserWindow | null): void {
  const send = (action: MenuAction) => {
    const win = getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('breathecut:app:menu-action', action);
    }
  };

  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        { label: 'New Project…', accelerator: 'CmdOrCtrl+N', click: () => send('new-project') },
        { label: 'Open Project…', accelerator: 'CmdOrCtrl+O', click: () => send('open-project') },
        { type: 'separator' },
        { label: 'Save Project', accelerator: 'CmdOrCtrl+S', click: () => send('save-project') },
        { label: 'Save Project As…', accelerator: 'CmdOrCtrl+Shift+S', click: () => send('save-project-as') },
        { type: 'separator' },
        { label: 'Import Media…', accelerator: 'CmdOrCtrl+I', click: () => send('import-media') },
        { type: 'separator' },
        { label: 'Export Video…', enabled: false, toolTip: 'Video export will be enabled when the rendering engine is ready.' },
        { type: 'separator' },
        { role: 'quit', label: 'Quit BreatheCut' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
        { label: 'Redo', accelerator: 'CmdOrCtrl+Shift+Z', click: () => send('redo') },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Playback',
      submenu: [
        { label: 'Play / Pause', accelerator: 'Space', click: () => send('toggle-playback') },
        { label: 'Go to Start', accelerator: 'Home', click: () => send('go-start') },
        { label: 'Go to End', accelerator: 'End', click: () => send('go-end') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'close' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { role: 'about', label: 'About BreatheCut' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
