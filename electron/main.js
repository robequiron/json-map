// Proceso principal de Electron: abre la ventana de escritorio con la demo de json-map.
//
// Carga la demo compilada en dist/demo (`npm run electron:start` o el .dmg) a través del protocolo propio
// app://. Con file:// Chromium bloquea las peticiones a assets (rules.json, los JSON de ejemplo…) y la
// demo no podría cargar nada.
const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, net, protocol, shell } = require('electron');
const fs = require('fs/promises');
const path = require('path');
const { pathToFileURL } = require('url');

const DIST = path.join(__dirname, '..', 'dist', 'demo');

/** Icono de la aplicación. En Mac, la instalada usa el suyo (`icon.icns`). */
const ICON_FILE = path.join(__dirname, 'icons', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

// Sin instalar, el nombre saldría de `name` del package.json (json-map-workspace) en el menú de la app. Los datos
// siguen en la misma carpeta de siempre: sin fijarla, cambiaría con el nombre.
if (!app.isPackaged) {
  const userDataFolder = app.getPath('userData');
  app.setName('JSON Map');
  app.setPath('userData', userDataFolder);
}

// Tiene que registrarse antes de que la app esté lista. `standard` y `secure` hacen que app:// se
// comporte como https:// para el navegador (rutas relativas, fetch, almacenamiento…).
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

/** Sirve dist/demo en app://demo/. Las rutas sin extensión devuelven index.html. */
function serveDist() {
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url);
    let file = path.normalize(path.join(DIST, decodeURIComponent(pathname)));
    if (!file.startsWith(DIST)) {
      return new Response('No encontrado', { status: 404 });
    }
    if (pathname === '/' || !path.extname(file)) {
      file = path.join(DIST, 'index.html');
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

/**
 * Reglas editadas por el usuario. El rules.json original va dentro de la app (solo lectura), así que las
 * editadas se guardan aparte, en la carpeta de datos de la app (en Mac, ~/Library/Application Support/
 * JSON Map/rules.json). "Restaurar original" borra ese fichero y se vuelve a usar el original.
 */
function rulesFile() {
  return path.join(app.getPath('userData'), 'rules.json');
}

function registerRulesIpc() {
  ipcMain.handle('rules:load', async () => {
    try {
      return { rules: JSON.parse(await fs.readFile(rulesFile(), 'utf8')), path: rulesFile() };
    } catch {
      return null; // No hay reglas guardadas (o el fichero no es JSON válido): se usan las originales.
    }
  });
  ipcMain.handle('rules:save', async (_event, rules) => {
    if (!Array.isArray(rules)) {
      throw new Error('Las reglas tienen que ser un array.');
    }
    await fs.mkdir(path.dirname(rulesFile()), { recursive: true });
    await fs.writeFile(rulesFile(), JSON.stringify(rules, null, 2) + '\n', 'utf8');
    return rulesFile();
  });
  ipcMain.handle('rules:reset', async () => {
    await fs.rm(rulesFile(), { force: true });
  });
}

/** True mientras el CSV abierto tiene cambios sin guardar (lo avisa la página con csv:setDirty). */
let csvDirty = false;

const CSV_FILTERS = [{ name: 'CSV', extensions: ['csv'] }];
const JSON_FILTERS = [{ name: 'JSON', extensions: ['json'] }];

/**
 * Abrir y guardar el CSV como un documento: la página no tiene acceso al disco, así que pide aquí el
 * diálogo y la lectura o escritura. Se guarda en UTF-8, como se leyó.
 */
function registerCsvIpc() {
  ipcMain.handle('csv:open', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(window, {
      title: 'Abrir CSV',
      filters: CSV_FILTERS,
      properties: ['openFile'],
    });
    if (canceled || filePaths.length === 0) {
      return null;
    }
    const filePath = filePaths[0];
    return { path: filePath, name: path.basename(filePath), text: await fs.readFile(filePath, 'utf8') };
  });
  ipcMain.handle('csv:save', async (_event, filePath, text) => {
    await fs.writeFile(filePath, text, 'utf8');
    return { path: filePath, name: path.basename(filePath) };
  });
  ipcMain.handle('csv:saveAs', async (event, suggestedName, text) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: 'Guardar CSV como',
      defaultPath: suggestedName,
      filters: CSV_FILTERS,
    });
    if (canceled || !filePath) {
      return null;
    }
    await fs.writeFile(filePath, text, 'utf8');
    return { path: filePath, name: path.basename(filePath) };
  });
  // Un solo JSON (con sus bloques internos): se abre y se guarda igual que el CSV.
  ipcMain.handle('json:open', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(window, {
      title: 'Abrir JSON',
      filters: JSON_FILTERS,
      properties: ['openFile'],
    });
    if (canceled || filePaths.length === 0) {
      return null;
    }
    const filePath = filePaths[0];
    return { path: filePath, name: path.basename(filePath), text: await fs.readFile(filePath, 'utf8') };
  });
  ipcMain.handle('json:saveAs', async (event, suggestedName, text) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      title: 'Guardar JSON como',
      defaultPath: suggestedName,
      filters: JSON_FILTERS,
    });
    if (canceled || !filePath) {
      return null;
    }
    await fs.writeFile(filePath, text, 'utf8');
    return { path: filePath, name: path.basename(filePath) };
  });
  ipcMain.on('theme:setDark', (_event, isDark) => {
    nativeTheme.themeSource = isDark ? 'dark' : 'system';
  });

  ipcMain.on('csv:setDirty', (_event, isDirty) => {
    csvDirty = !!isDirty;
  });
}

/** Menú nativo mínimo: el de la app en Mac, Edición (copiar/pegar), Ver (recargar, herramientas) y Ventana. */
function buildMenu() {
  const template = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ role: 'fileMenu' }]),
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'JSON Map',
    icon: ICON_FILE,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Los enlaces externos se abren en el navegador del sistema, no dentro de la app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Al cerrar con cambios sin guardar en el CSV, se pregunta antes, como en un documento.
  win.on('close', (event) => {
    if (!csvDirty) {
      return;
    }
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      buttons: ['Cancelar', 'Cerrar sin guardar'],
      defaultId: 0,
      cancelId: 0,
      message: 'Hay cambios sin guardar en el CSV.',
      detail: 'Usa Archivo → Guardar CSV (Ctrl/⌘ + S) para no perderlos.',
    });
    if (choice === 0) {
      event.preventDefault();
    } else {
      csvDirty = false;
    }
  });

  win.loadURL('app://demo/');
}

app.whenReady().then(() => {
  // Con `electron:start` no está instalada: sin esto, en el Dock saldría el icono de Electron.
  if (process.platform === 'darwin' && !app.isPackaged) {
    app.dock.setIcon(ICON_FILE);
  }
  serveDist();
  registerRulesIpc();
  registerCsvIpc();
  buildMenu();
  createWindow();
  // En Mac, al pulsar el icono del Dock sin ventanas abiertas se abre una nueva.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// En Mac la app sigue abierta sin ventanas, como las demás aplicaciones; en el resto se cierra.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
