'use strict';

const {
  app, BrowserWindow, ipcMain, shell, session, Menu, nativeTheme, Notification, screen
} = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { Store, LANGUAGES } = require('./store');
const { Privacy } = require('./privacy');
const { Updater, isNewer } = require('./updater');
const ai = require('./ai');

/* Диагностика запуска: ошибка до появления окна не должна оставаться немой. */
try {
  const logPath = path.join(process.env.TEMP || '.', 'openbrowser-startup.log');
  const write = (kind, error) => {
    try {
      fs.appendFileSync(
        logPath,
        `[${new Date().toISOString()}] ${kind}: ${error && error.stack ? error.stack : error}\n`
      );
    } catch {
      /* без лога */
    }
  };
  process.on('uncaughtException', (error) => write('uncaught', error));
  process.on('unhandledRejection', (error) => write('rejection', error));
} catch {
  /* диагностика не критична */
}

/* ---------- имя и данные ---------- */
/* Название приложения новое, но папку с профилем оставляем прежней,
   чтобы не потерялись история, пароли и входы на сайтах. */

app.setName('Open Browser');
try {
  app.setPath('userData', process.env.OPENBROWSER_USERDATA || path.join(app.getPath('appData'), 'Code Browser'));
} catch {
  /* если папку не удалось выбрать, Electron использует стандартную */
}
app.setAppUserModelId('com.openbrowser.app');

/* ---------- немного экономим память и убираем лишнее ---------- */
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling,MediaSessionService');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('wm-window-animations-disabled');
}

const CHROME_MAJOR = process.versions.chrome?.split('.')[0] || '128';
app.userAgentFallback =
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ` +
  `Chrome/${CHROME_MAJOR}.0.0.0 Safari/537.36`;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let win = null;
let store = null;
let privacy = null;
let updater = null;
let updaterChild = null;
let readyTimer = null;
let lastReadyVersion = '';

/* ---------- браузер по умолчанию ---------- */

const BROWSER_NAME = 'Open Browser';
const BROWSER_PROGID = 'OpenBrowserHTML';
const BROWSER_CAP_KEY = 'HKCU\\Software\\OpenBrowser\\Capabilities';
const BROWSER_CAP_PATH = 'Software\\OpenBrowser\\Capabilities';

function runReg(args) {
  return new Promise((resolve) => {
    try {
      execFile('reg.exe', args, { windowsHide: true }, (error, stdout, stderr) => {
        resolve({ ok: !error, out: String(stdout || ''), err: String(stderr || '') });
      });
    } catch (error) {
      resolve({ ok: false, out: '', err: String(error && error.message ? error.message : error) });
    }
  });
}

function browserCommand() {
  const exe = process.execPath;
  const base = path.basename(exe).toLowerCase();
  const devElectron = base === 'electron.exe' || base === 'electron';
  if (devElectron) return `"${exe}" "${app.getAppPath()}" "%1"`;
  return `"${exe}" "%1"`;
}

async function registerDefaultBrowser() {
  if (process.platform !== 'win32') {
    return { ok: false, supported: false, error: 'unsupported' };
  }
  const exe = process.execPath;
  const icon = `${exe},0`;
  const command = browserCommand();
  const clientKey = `HKCU\\Software\\Clients\\StartMenuInternet\\${BROWSER_NAME}`;
  const steps = [
    ['add', BROWSER_CAP_KEY, '/v', 'ApplicationName', '/t', 'REG_SZ', '/d', BROWSER_NAME, '/f'],
    ['add', BROWSER_CAP_KEY, '/v', 'ApplicationDescription', '/t', 'REG_SZ', '/d', 'Fast browser with protection and assistant', '/f'],
    ['add', BROWSER_CAP_KEY, '/v', 'ApplicationIcon', '/t', 'REG_SZ', '/d', icon, '/f'],
    ['add', `${BROWSER_CAP_KEY}\\URLAssociations`, '/v', 'http', '/t', 'REG_SZ', '/d', BROWSER_PROGID, '/f'],
    ['add', `${BROWSER_CAP_KEY}\\URLAssociations`, '/v', 'https', '/t', 'REG_SZ', '/d', BROWSER_PROGID, '/f'],
    ['add', 'HKCU\\Software\\RegisteredApplications', '/v', BROWSER_NAME, '/t', 'REG_SZ', '/d', BROWSER_CAP_PATH, '/f'],
    ['add', `HKCU\\Software\\Classes\\${BROWSER_PROGID}`, '/ve', '/t', 'REG_SZ', '/d', `${BROWSER_NAME} HTML Document`, '/f'],
    ['add', `HKCU\\Software\\Classes\\${BROWSER_PROGID}`, '/v', 'FriendlyTypeName', '/t', 'REG_SZ', '/d', `${BROWSER_NAME} HTML Document`, '/f'],
    ['add', `HKCU\\Software\\Classes\\${BROWSER_PROGID}`, '/v', 'URL Protocol', '/t', 'REG_SZ', '/d', '', '/f'],
    ['add', `HKCU\\Software\\Classes\\${BROWSER_PROGID}\\DefaultIcon`, '/ve', '/t', 'REG_SZ', '/d', icon, '/f'],
    ['add', `HKCU\\Software\\Classes\\${BROWSER_PROGID}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', command, '/f'],
    ['add', clientKey, '/ve', '/t', 'REG_SZ', '/d', BROWSER_NAME, '/f'],
    ['add', `${clientKey}\\DefaultIcon`, '/ve', '/t', 'REG_SZ', '/d', icon, '/f'],
    ['add', `${clientKey}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', `"${exe}"`, '/f'],
    ['add', `${clientKey}\\Capabilities`, '/v', 'ApplicationName', '/t', 'REG_SZ', '/d', BROWSER_NAME, '/f'],
    ['add', `${clientKey}\\Capabilities`, '/v', 'ApplicationDescription', '/t', 'REG_SZ', '/d', 'Fast browser with protection and assistant', '/f'],
    ['add', `${clientKey}\\Capabilities`, '/v', 'ApplicationIcon', '/t', 'REG_SZ', '/d', icon, '/f'],
    ['add', `${clientKey}\\Capabilities\\URLAssociations`, '/v', 'http', '/t', 'REG_SZ', '/d', BROWSER_PROGID, '/f'],
    ['add', `${clientKey}\\Capabilities\\URLAssociations`, '/v', 'https', '/t', 'REG_SZ', '/d', BROWSER_PROGID, '/f']
  ];
  for (const args of steps) {
    const res = await runReg(args);
    if (!res.ok) {
      return { ok: false, supported: true, error: String(res.err || res.out || 'reg.exe failed').trim() };
    }
  }
  return { ok: true, supported: true, ...(await defaultBrowserStatus()) };
}

async function defaultBrowserStatus() {
  if (process.platform !== 'win32') {
    return { supported: false, isDefault: false, registered: false, appName: BROWSER_NAME };
  }
  const parseProg = (out) => {
    const match = String(out || '').match(/ProgId\s+REG_\w+\s+(.+)/i);
    return match ? match[1].trim() : '';
  };
  const http = await runReg([
    'query',
    'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice',
    '/v',
    'ProgId'
  ]);
  const https = await runReg([
    'query',
    'HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice',
    '/v',
    'ProgId'
  ]);
  const cap = await runReg(['query', BROWSER_CAP_KEY, '/v', 'ApplicationName']);
  const httpProg = parseProg(http.out);
  const httpsProg = parseProg(https.out);
  return {
    supported: true,
    isDefault: httpProg === BROWSER_PROGID && httpsProg === BROWSER_PROGID,
    registered: cap.ok,
    httpProg,
    httpsProg,
    appName: BROWSER_NAME
  };
}

async function setDefaultBrowser() {
  const result = await registerDefaultBrowser();
  if (!result.ok) return { ...result, opened: false };
  let opened = false;
  try {
    await shell.openExternal(`ms-settings:defaultapps?registeredAppUser=${encodeURIComponent(BROWSER_NAME)}`);
    opened = true;
  } catch {
    try {
      await shell.openExternal('ms-settings:defaultapps');
      opened = true;
    } catch {
      opened = false;
    }
  }
  return { ...(await defaultBrowserStatus()), ok: true, opened };
}

/* ---------- ссылки из командной строки (запуск как браузер по умолчанию) ---------- */

let rendererReady = false;
let pendingUrls = [];

function extractLaunchUrls(argv) {
  const urls = [];
  for (const raw of argv || []) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim().replace(/^["']|["']$/g, '');
    if (/^https?:\/\//i.test(value)) urls.push(value);
  }
  return urls;
}

function openUrlsFromArgs(argv) {
  for (const url of extractLaunchUrls(argv)) {
    if (rendererReady && win && !win.isDestroyed()) {
      win.webContents.send('view:new-window', { url, guestId: null });
    } else {
      pendingUrls.push(url);
    }
  }
}

function flushPendingUrls() {
  if (!win || win.isDestroyed()) return false;
  rendererReady = true;
  const urls = pendingUrls.splice(0);
  for (const url of urls) win.webContents.send('view:new-window', { url, guestId: null });
  return true;
}

function installRoot() {
  return path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'OpenBrowser');
}

function startUpdaterExe() {
  if (process.env.CB_NO_UPDATER_EXE === '1') return false;
  const exe = path.join(installRoot(), 'OpenBrowserUpdater.exe');
  if (!fs.existsSync(exe)) return false;
  try {
    updaterChild = spawn(exe, [`--parent=${process.pid}`], {
      windowsHide: true,
      stdio: 'ignore',
      detached: false
    });
    updaterChild.on('error', () => {
      updaterChild = null;
    });
    if (updaterChild.unref) updaterChild.unref();
    return true;
  } catch {
    updaterChild = null;
    return false;
  }
}

function checkReadyUpdate(send) {
  try {
    const file = path.join(installRoot(), 'update-ready.json');
    if (!fs.existsSync(file)) return;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const version = String(data.version || '').replace(/^v/i, '');
    if (!version || !data.path || !fs.existsSync(data.path)) return;
    if (!isNewer(version, app.getVersion())) return;
    if (version === lastReadyVersion) return;
    lastReadyVersion = version;
    send('update:downloaded', {
      version,
      path: data.path,
      filename: path.basename(data.path)
    });
  } catch {
    /* файл мог ещё дописываться */
  }
}


const NORMAL_PARTITION = 'persist:codebrowser';
const INCOGNITO_PARTITION = 'incognito';
const AI_PARTITION = 'persist:openbrowser-ai';

function incognitoSession() {
  return session.fromPartition(INCOGNITO_PARTITION);
}

/* ---------- окно ---------- */

function createWindow() {
  rendererReady = false;
  win = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 620,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0a0b' : '#f3efe6',
    roundedCorners: true,
    icon: path.join(__dirname, '../../build/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
      spellcheck: true,
      backgroundThrottling: true
    }
  });

  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, '../renderer/index.html'));

  if (process.env.CB_DEBUG === '1') {
    require('./debug').run(win);
  }

  win.once('ready-to-show', () => {
    if (process.env.OPENBROWSER_HIDDEN === '1') { win.setSkipTaskbar(true); win.setOpacity(0); win.showInactive(); } else { win.show(); }
    win.webContents.send('win:state', { maximized: win.isMaximized() });
  });

  const sendState = () => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('win:state', { maximized: win.isMaximized() });
    }
  };
  win.on('maximize', sendState);
  win.on('unmaximize', sendState);
  win.on('enter-full-screen', sendState);
  win.on('leave-full-screen', sendState);

  win.on('closed', () => {
    win = null;
    rendererReady = false;
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  win.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    webPreferences.preload = path.join(__dirname, 'guest-preload.js');
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.webSecurity = true;
    if (!params.partition) params.partition = NORMAL_PARTITION;
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    const shift = input.shift;
    const key = String(input.key || '').toLowerCase();
    const code = String(input.code || '');
    /* code не зависит от раскладки клавиатуры: на русской Ctrl+T приходит как key «е», code KeyT */
    const isLetter = (letter) => (code ? code === `Key${letter.toUpperCase()}` : key === letter);
    if (ctrl && shift && isLetter('i')) {
      event.preventDefault();
      win.webContents.openDevTools({ mode: 'detach' });
      return;
    }
    if (ctrl && shift && isLetter('n')) {
      event.preventDefault();
      sendShortcut('incognito');
      return;
    }
    if (ctrl && isLetter('t')) {
      event.preventDefault();
      sendShortcut(shift ? 'reopen-tab' : 'new-tab');
      return;
    }
    if (ctrl && !shift && isLetter('w')) {
      event.preventDefault();
      sendShortcut('close-tab');
      return;
    }
    if (ctrl && !shift && isLetter('l')) {
      event.preventDefault();
      sendShortcut('focus-address');
      return;
    }
    if (ctrl && !shift && isLetter('j')) {
      event.preventDefault();
      sendShortcut('downloads');
    }
  });
}

/* ---------- загрузки ---------- */

let downloadSeq = 0;
const downloads = new Map();
const downloadItems = new Map();

function downloadSnapshot() {
  return [...downloads.values()].map((item) => ({
    id: item.id,
    filename: item.filename,
    path: item.path,
    url: item.url,
    state: item.state,
    received: item.received,
    total: item.total,
    startedAt: item.startedAt,
    doneAt: item.doneAt
  }));
}

function broadcastDownloads(show = false) {
  if (!win || win.isDestroyed()) return;
  win.webContents.send('downloads:changed', downloadSnapshot());
  if (show) win.webContents.send('downloads:show', {});
}

/* ---------- сессии / разрешения ---------- */

function uniqueFilePath(dir, filename) {
  let target = path.join(dir, filename);
  if (!fs.existsSync(target)) return target;
  const ext = path.extname(filename);
  const base = path.basename(filename, ext);
  for (let i = 1; i < 500; i += 1) {
    target = path.join(dir, `${base} (${i})${ext}`);
    if (!fs.existsSync(target)) return target;
  }
  return path.join(dir, `${base}-${Date.now()}${ext}`);
}

function setupSession(ses) {
  try {
    ses.setUserAgent(app.userAgentFallback);
  } catch {
    /* ignore */
  }

  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set([
      'fullscreen',
      'media',
      'clipboard-sanitized-write',
      'pointerLock',
      'notifications',
      'idle-detection',
      'background-sync',
      'display-capture'
    ]);
    callback(allowed.has(permission));
  });

  ses.setPermissionCheckHandler((_wc, permission) => {
    return ['fullscreen', 'media', 'clipboard-sanitized-write', 'notifications'].includes(permission);
  });

  ses.on('will-download', (_event, item) => {
    const filename = item.getFilename() || 'download';
    const target = uniqueFilePath(app.getPath('downloads'), filename);
    item.setSavePath(target);

    const id = `dl_${++downloadSeq}`;
    const entry = {
      id,
      filename,
      path: target,
      url: item.getURL() || '',
      state: 'progressing',
      received: 0,
      total: item.getTotalBytes() || 0,
      startedAt: Date.now(),
      doneAt: null,
      error: ''
    };
    downloads.set(id, entry);
    downloadItems.set(id, item);
    broadcastDownloads(true);

    item.on('updated', (_e, state) => {
      entry.state = state === 'interrupted' ? 'interrupted' : 'progressing';
      entry.received = item.getReceivedBytes();
      entry.total = item.getTotalBytes() || entry.total;
      broadcastDownloads(false);
    });

    item.once('done', (_e, state) => {
      entry.state = state || 'completed';
      entry.received = item.getReceivedBytes();
      entry.total = item.getTotalBytes() || entry.total;
      entry.doneAt = Date.now();
      downloadItems.delete(id);
      broadcastDownloads(false);
    });
  });
}

/* ---------- автозаполнение паролей ---------- */

function buildFillScript(creds) {
  return `(() => {
    const user = ${JSON.stringify(creds.login)};
    const pass = ${JSON.stringify(creds.password)};
    const visible = (el) => el && el.offsetParent !== null && !el.disabled && !el.readOnly;
    const inputs = [...document.querySelectorAll('input[type="password"]')].filter(visible);
    const passInput = inputs.find((el) => !el.value);
    if (!passInput) return 'none';
    const form = passInput.form || document;
    const candidates = [...form.querySelectorAll('input[type="email"], input[type="text"], input[autocomplete="username"], input[name*="user" i], input[name*="login" i], input[name*="email" i]')].filter(visible);
    const userInput = candidates.find((el) => !el.value);
    const setValue = (el, value) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, value); else el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    if (userInput && user) setValue(userInput, user);
    setValue(passInput, pass);
    passInput.focus({ preventScroll: true });
    return 'filled';
  })()`;
}

async function maybeAutofill(contents) {
  try {
    if (!store || !store.data.settings.autoFill) return;
    if (contents.session === incognitoSession()) return;
    const url = contents.getURL();
    if (!/^https?:/i.test(url)) return;
    const creds = store.credentialsFor(url);
    if (!creds) return;
    const result = await contents.executeJavaScript(buildFillScript(creds), true);
    if (result === 'filled' && win && !win.isDestroyed()) {
      win.webContents.send('toast', {
        kind: 'key',
        text: 'Пароль подставлен',
        sub: new URL(url).hostname.replace(/^www\./, '')
      });
    }
  } catch {
    /* страницы меняются — молча пропускаем */
  }
}

/* ---------- контекстное меню внутри страниц ---------- */

function attachContextMenu(contents) {
  contents.on('context-menu', (_event, params) => {
    const items = [];
    if (params.linkURL) {
      items.push({
        label: 'Открыть ссылку в новой вкладке',
        click: () => sendNewTab(params.linkURL)
      });
      items.push({
        label: 'Скопировать адрес ссылки',
        click: () => require('electron').clipboard.writeText(params.linkURL)
      });
      items.push({ type: 'separator' });
    }
    if (params.selectionText) {
      items.push({ label: 'Копировать', role: 'copy' });
      items.push({ type: 'separator' });
    }
    if (params.isEditable) {
      items.push({ label: 'Вырезать', role: 'cut' });
      items.push({ label: 'Копировать', role: 'copy' });
      items.push({ label: 'Вставить', role: 'paste' });
      items.push({ label: 'Выделить всё', role: 'selectAll' });
      items.push({ type: 'separator' });
    }
    items.push({
      label: 'Назад',
      enabled: contents.canGoBack(),
      click: () => contents.goBack()
    });
    items.push({
      label: 'Вперёд',
      enabled: contents.canGoForward(),
      click: () => contents.goForward()
    });
    items.push({ label: 'Обновить', click: () => contents.reload() });
    items.push({ type: 'separator' });
    items.push({
      label: 'Сохранить страницу…',
      click: () => contents.downloadURL(contents.getURL())
    });
    items.push({
      label: 'Инструменты разработчика',
      click: () => contents.openDevTools({ mode: 'detach' })
    });
    Menu.buildFromTemplate(items).popup({ window: win || undefined });
  });
}

function sendNewTab(url) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('view:new-window', { url, guestId: null });
  }
}

function sendShortcut(action) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('ui:shortcut', { action });
  }
}

/* ---------- веб-контент ---------- */

function isAuthUrl(url) {
  return /accounts\.google\.com|login\.live\.com|login\.microsoftonline\.com|appleid\.apple\.com|github\.com\/login\/oauth|oauth|signin|auth/i.test(
    url
  );
}

let lastPipPopupAt = 0;

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return;

  contents.setWindowOpenHandler(({ url, features }) => {
    /* Собственный мини-плеер «картинка в картинке»: страница открывает
       пустое окно с меткой, а оболочка делает его компактным, без рамки
       и поверх остальных окон. Пропорции 16:9, не квадрат. */
    if (String(features || '').includes('openbrowser-pip')) {
      lastPipPopupAt = Date.now();
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          /* 560×316 — ровно 16:9, видео занимает всё окно. */
          width: 560,
          height: 316,
          minWidth: 240,
          minHeight: 136,
          frame: false,
          resizable: true,
          movable: true,
          minimizable: false,
          maximizable: false,
          fullscreenable: false,
          skipTaskbar: true,
          alwaysOnTop: true,
          hasShadow: true,
          backgroundColor: '#000000',
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
          }
        }
      };
    }
    if (!/^https?:/i.test(url)) return { action: 'deny' };
    if (isAuthUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 720,
          autoHideMenuBar: true,
          backgroundColor: nativeTheme.shouldUseDarkColors ? '#0a0a0b' : '#f3efe6',
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
          }
        }
      };
    }
    if (win && !win.isDestroyed()) {
      win.webContents.send('view:new-window', { url, guestId: contents.id });
    }
    return { action: 'deny' };
  });

  contents.on('did-create-window', (child) => {
    try {
      if (!child || child.isDestroyed()) return;
      const url = child.webContents.getURL();
      /* Мини-плеер открывается как about:blank сразу после запроса с меткой. */
      if (lastPipPopupAt && Date.now() - lastPipPopupAt < 2000 && (!url || url === 'about:blank' || url.startsWith('about:blank'))) {
        lastPipPopupAt = 0;
        child.setAlwaysOnTop(true, 'floating');
        const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
        const bounds = child.getBounds();
        const x = Math.max(area.x + 8, area.x + area.width - bounds.width - 24);
        const y = Math.max(area.y + 8, area.y + area.height - bounds.height - 24);
        child.setPosition(Math.round(x), Math.round(y));
        child.setVisibleOnAllWorkspaces(true);
        contents.once('destroyed', () => {
          try {
            if (!child.isDestroyed()) child.close();
          } catch {
            /* окно уже закрыто */
          }
        });
        /* Ушли на другой сайт в этой вкладке — мини-плеер больше не нужен. */
        contents.once('did-start-navigation', () => {
          try {
            if (!child.isDestroyed()) child.close();
          } catch {
            /* окно уже закрыто */
          }
        });
      }
    } catch {
      /* позиционирование не критично */
    }
  });

  contents.on('did-finish-load', () => {
    maybeAutofill(contents);
  });

  contents.on('will-navigate', (event, url) => {
    try {
      if (!store) return;
      if (store.data.settings.httpsOnly && /^http:\/\//i.test(url)) {
        event.preventDefault();
        contents.loadURL(url.replace(/^http:/i, 'https:')).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  });

  contents.on('render-process-gone', (_e, details) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('toast', {
        kind: 'error',
        text: 'Страница перестала отвечать',
        sub: details.reason === 'oom' ? 'Не хватило памяти' : 'Попробуйте обновить'
      });
    }
  });

  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    const shift = input.shift;
    const key = String(input.key || '').toLowerCase();
    const code = String(input.code || '');
    /* code не зависит от раскладки клавиатуры: на русской Ctrl+T приходит как key «е», code KeyT */
    const isLetter = (letter) => (code ? code === `Key${letter.toUpperCase()}` : key === letter);

    if (code === 'F12' || key === 'f12' || (ctrl && shift && isLetter('i'))) {
      event.preventDefault();
      contents.toggleDevTools();
      return;
    }
    if (ctrl && !shift && isLetter('t')) {
      event.preventDefault();
      sendShortcut('new-tab');
      return;
    }
    if (ctrl && shift && isLetter('t')) {
      event.preventDefault();
      sendShortcut('reopen-tab');
      return;
    }
    if (ctrl && !shift && isLetter('w')) {
      event.preventDefault();
      sendShortcut('close-tab');
      return;
    }
    if (ctrl && !shift && isLetter('l')) {
      event.preventDefault();
      sendShortcut('focus-address');
      return;
    }
    if (ctrl && !shift && isLetter('j')) {
      event.preventDefault();
      sendShortcut('downloads');
      return;
    }
    if (ctrl && !shift && isLetter('r')) {
      event.preventDefault();
      contents.reload();
      return;
    }
    if ((code === 'F5' || key === 'f5') && !ctrl) {
      event.preventDefault();
      contents.reload();
      return;
    }
    if (input.alt && (code === 'ArrowLeft' || key === 'arrowleft')) {
      event.preventDefault();
      if (contents.canGoBack()) contents.goBack();
      return;
    }
    if (input.alt && (code === 'ArrowRight' || key === 'arrowright')) {
      event.preventDefault();
      if (contents.canGoForward()) contents.goForward();
      return;
    }
    if (ctrl && shift && isLetter('n')) {
      event.preventDefault();
      sendShortcut('incognito');
    }
  });

  attachContextMenu(contents);
});

/* ---------- подтверждение почты ---------- */

const pendingMails = new Map();

function normalizeEmail(value) {
  const email = String(value || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return '';
  return email;
}

function buildComposeLinks(email, code) {
  const subject = 'Код подтверждения Open Browser';
  const body =
    `Здравствуйте!\r\n\r\n` +
    `Код подтверждения почты для Open Browser: ${code}\r\n\r\n` +
    `Введите его в браузере. Код действует 15 минут.\r\n` +
    `Если вы не привязывали почту, просто проигнорируйте письмо.`;
  const gmail =
    'https://mail.google.com/mail/?view=cm&fs=1' +
    `&to=${encodeURIComponent(email)}` +
    `&su=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`;
  const mailto =
    `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`;
  return { gmail, mailto };
}

/* ---------- IPC ---------- */

function registerIpc() {
  ipcMain.handle('win:minimize', () => win?.minimize());
  ipcMain.handle('win:toggle-maximize', () => {
    if (!win) return false;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return win.isMaximized();
  });
  ipcMain.handle('win:close', () => win?.close());
  ipcMain.handle('win:state', () => ({ maximized: Boolean(win?.isMaximized()) }));

  ipcMain.handle('app:versions', () => ({
    app: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform
  }));

  ipcMain.handle('app:theme', () => ({ dark: nativeTheme.shouldUseDarkColors }));
  ipcMain.handle('app:ready', () => flushPendingUrls());

  ipcMain.handle('default:status', () => defaultBrowserStatus());
  ipcMain.handle('default:register', () => registerDefaultBrowser());
  ipcMain.handle('default:set', () => setDefaultBrowser());

  ipcMain.handle('app:open-external', (_event, { url } = {}) => {
    if (typeof url === 'string' && /^(https?|mailto):/i.test(url)) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('update:check', () => (updater ? updater.check(true) : null));
  ipcMain.handle('update:state', () => (updater ? updater.last : null));
  ipcMain.handle('update:open', (_event, { path: target } = {}) => {
    const file = String(target || '');
    if (!file || !fs.existsSync(file)) return false;
    shell.showItemInFolder(file);
    return true;
  });

  ipcMain.handle('state:get', () => store.snapshot());
  ipcMain.handle('lang:get', () => {
    const lang = store && store.data && store.data.settings && store.data.settings.language;
    return typeof lang === 'string' && LANGUAGES.includes(lang) ? lang : 'ru';
  });

  ipcMain.handle('profile:set', (_event, profile = {}) => store.setProfile(profile));
  ipcMain.handle('profile:clear-email', () => store.clearEmail());

  ipcMain.handle('settings:set', (_event, settings = {}) => store.patchSettings(settings));

  ipcMain.handle('history:add', (_event, entry = {}) => store.addHistory(entry) || true);
  ipcMain.handle('history:delete', (_event, { id } = {}) => store.deleteHistory(id));
  ipcMain.handle('history:clear', async (_event, { range = 'all', clearData = false } = {}) => {
    const result = store.clearHistory(range);
    if (clearData) {
      try {
        const ses = session.fromPartition(NORMAL_PARTITION);
        await ses.clearStorageData();
        await ses.clearCache();
        await ses.clearAuthCache();
        await ses.clearHostResolverCache?.();
      } catch (error) {
        console.warn('[clear-data]', error.message);
      }
    }
    return result;
  });

  ipcMain.handle('searches:add', (_event, { query } = {}) => store.addSearch(query));
  ipcMain.handle('searches:clear', () => store.clearSearches());

  ipcMain.handle('passwords:add', (_event, entry = {}) => {
    const id = store.addPassword(entry);
    return { id };
  });
  ipcMain.handle('passwords:delete', (_event, { id } = {}) => store.deletePassword(id));
  ipcMain.handle('passwords:reveal', (_event, { id } = {}) => store.revealPassword(id));

  ipcMain.handle('incognito:clear', async () => {
    try {
      const ses = incognitoSession();
      await ses.clearStorageData();
      await ses.clearCache();
      await ses.clearAuthCache();
    } catch (error) {
      console.warn('[incognito]', error.message);
    }
    return true;
  });

  /* ---------- загрузки ---------- */

  ipcMain.handle('downloads:list', () => downloadSnapshot());
  ipcMain.handle('downloads:open', async (_event, { id } = {}) => {
    const entry = downloads.get(String(id));
    if (!entry || !entry.path) return false;
    const error = await shell.openPath(entry.path);
    return !error;
  });
  ipcMain.handle('downloads:reveal', (_event, { id } = {}) => {
    const entry = downloads.get(String(id));
    if (!entry || !entry.path) return false;
    shell.showItemInFolder(entry.path);
    return true;
  });
  ipcMain.handle('downloads:cancel', (_event, { id } = {}) => {
    const item = downloadItems.get(String(id));
    if (item) {
      item.cancel();
      return true;
    }
    return false;
  });
  ipcMain.handle('downloads:clear', () => {
    for (const [id, entry] of [...downloads.entries()]) {
      if (entry.state !== 'progressing') downloads.delete(id);
    }
    broadcastDownloads(false);
    return downloadSnapshot();
  });
  ipcMain.handle('downloads:folder', async () => {
    await shell.openPath(app.getPath('downloads'));
    return true;
  });

  /* ---------- защита ---------- */

  ipcMain.handle('privacy:stats', () =>
    privacy ? privacy.stats() : { total: 0, newTotal: 0, cookies: 0 }
  );
  ipcMain.handle('privacy:details', () =>
    privacy ? privacy.details() : { total: 0, newTotal: 0, cookies: 0, entries: [] }
  );
  ipcMain.handle('privacy:seen', () => (privacy ? privacy.seen() : 0));
  ipcMain.handle('privacy:fingerprint', (_event, payload = {}) => {
    if (privacy) privacy.noteFingerprint(payload.site, payload.kind);
    return true;
  });

  /* ---------- почта ---------- */

  ipcMain.handle('mail:start', (_event, { email } = {}) => {
    const clean = normalizeEmail(email);
    if (!clean) return { ok: false, error: 'Введите корректный адрес почты' };
    const code = String(crypto.randomInt(100000, 1000000));
    pendingMails.set(clean.toLowerCase(), {
      email: clean,
      code,
      createdAt: Date.now(),
      expiresAt: Date.now() + 15 * 60 * 1000,
      attempts: 0
    });
    const links = buildComposeLinks(clean, code);
    return { ok: true, email: clean, compose: links.gmail, mailto: links.mailto };
  });

  ipcMain.handle('mail:verify', (_event, { email, code } = {}) => {
    const clean = normalizeEmail(email);
    const pending = clean ? pendingMails.get(clean.toLowerCase()) : null;
    if (!pending) return { ok: false, error: 'Сначала запросите код' };
    if (Date.now() > pending.expiresAt) {
      pendingMails.delete(clean.toLowerCase());
      return { ok: false, error: 'Код истёк — запросите новый' };
    }
    pending.attempts += 1;
    if (pending.attempts > 6) {
      pendingMails.delete(clean.toLowerCase());
      return { ok: false, error: 'Слишком много попыток — запросите новый код' };
    }
    if (String(code || '').trim() !== pending.code) {
      return { ok: false, error: 'Неверный код' };
    }
    pendingMails.delete(clean.toLowerCase());
    const profile = store.verifyEmail(clean);
    return { ok: true, profile };
  });

  ai.register(ipcMain, store);
}

/* ---------- запуск ---------- */

if (gotLock) {
  openUrlsFromArgs(process.argv);

  app.on('second-instance', (_event, argv) => {
    openUrlsFromArgs(argv);
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    store = new Store(app);
    privacy = new Privacy({
      getSettings: () => (store ? store.data.settings : {}),
      emit: (wcId, info) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('privacy:blocked', {
            wcId,
            host: info.host,
            category: info.category,
            total: info.total,
            newTotal: info.newTotal,
            cookies: info.cookies
          });
        }
      }
    });

    setupSession(session.defaultSession);
    setupSession(session.fromPartition(NORMAL_PARTITION));
    setupSession(incognitoSession());
    setupSession(session.fromPartition(AI_PARTITION));

    privacy.attach(session.defaultSession);
    privacy.attach(session.fromPartition(NORMAL_PARTITION));
    privacy.attach(incognitoSession());
    privacy.attach(session.fromPartition(AI_PARTITION));

    try {
      session.fromPartition(NORMAL_PARTITION).setSpellCheckerLanguages(['ru', 'en-US']);
    } catch {
      /* не критично */
    }

    nativeTheme.on('updated', () => {
      if (win && !win.isDestroyed()) {
        win.webContents.send('theme:changed', { dark: nativeTheme.shouldUseDarkColors });
      }
    });

    registerIpc();
    createWindow();

    updater = new Updater(app, store);
    const sendUpdate = (channel, payload) => {
      if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
      if (channel === 'update:downloaded' && Notification.isSupported()) {
        try {
          const note = new Notification({
            title: 'Обновление готово',
            body: `Open Browser ${payload.version} скачан. Нажмите, чтобы открыть папку.`
          });
          note.on('click', () => {
            if (payload.path) shell.showItemInFolder(payload.path);
          });
          note.show();
        } catch {
          /* уведомления могут быть выключены */
        }
      }
    };
    updater.emit = sendUpdate;
    const background = startUpdaterExe();
    if (!background) updater.start(sendUpdate);
    readyTimer = setInterval(() => checkReadyUpdate(sendUpdate), 60000);
    if (readyTimer.unref) readyTimer.unref();
    checkReadyUpdate(sendUpdate);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    if (readyTimer) clearInterval(readyTimer);
    if (updaterChild) {
      try {
        updaterChild.kill();
      } catch {
        /* ignore */
      }
      updaterChild = null;
    }
  });
}
