import path from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';
import { createBackendContainer } from './createBackendContainer.js';
import { registerIpcHandlers } from './ipc/registerIpcHandlers.js';

const { app, BrowserWindow, ipcMain } = electron;
const mainDir = path.dirname(fileURLToPath(import.meta.url));

let database = null;

function createMainWindow() {
  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar', 'resources', 'public', 'favicon.png')
    : path.join(process.cwd(), 'resources', 'public', 'favicon.png');

  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 740,
    title: 'My Pharma — Apotek Lindo Farma',
    icon: iconPath,
    backgroundColor: '#f4f8f9',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(mainDir, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(path.join(mainDir, '../renderer/index.html'));
  }

  return mainWindow;
}

export function startApplication() {
  if (!app) return;

  app.whenReady().then(() => {
    const schemaPath = app.isPackaged
      ? path.join(process.resourcesPath, 'db', 'schema.sql')
      : path.join(process.cwd(), 'resources', 'db', 'schema.sql');

    const container = createBackendContainer({
      schemaPath,
      baseDir: app.isPackaged ? path.dirname(app.getPath('exe')) : process.cwd(),
      userDataDir: app.getPath('userData'),
      electronProvider: () => electron
    });
    database = container.database;
    registerIpcHandlers(ipcMain, container);
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    if (database) {
      database.close();
      database = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

if (process.versions.electron) {
  startApplication();
}
