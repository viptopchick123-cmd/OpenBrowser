'use strict';

/**
 * Скрипт, который работает внутри каждой веб-страницы.
 * Замечает вход с паролем и видео, а затем сообщает об этом оболочке.
 * Доступа к файлам и системе у страницы нет.
 */

const { ipcRenderer, webFrame } = require('electron');

/* Google и часть сайтов проверяют Client Hints. Electron сообщает только
   Chromium, поэтому вход в аккаунт Google блокируется. Подставляем обычный
   профиль Chrome ещё до запуска скриптов страницы. */
function applyChromeIdentity(version, major) {
  try {
    const brands = [
      { brand: 'Google Chrome', version: major },
      { brand: 'Chromium', version: major },
      { brand: 'Not_A Brand', version: '24' }
    ];
    const fullVersionList = [
      { brand: 'Google Chrome', version: version },
      { brand: 'Chromium', version: version },
      { brand: 'Not_A Brand', version: '24.0.0.0' }
    ];
    const data = {
      brands,
      mobile: false,
      platform: 'Windows',
      getHighEntropyValues: () =>
        Promise.resolve({
          architecture: 'x86',
          bitness: '64',
          brands,
          fullVersionList,
          mobile: false,
          model: '',
          platform: 'Windows',
          platformVersion: '19.0.0',
          uaFullVersion: version,
          wow64: false
        }),
      toJSON: () => ({ brands, mobile: false, platform: 'Windows' })
    };
    try {
      Object.defineProperty(Navigator.prototype, 'userAgentData', {
        get: () => data,
        configurable: true
      });
    } catch {
      Object.defineProperty(navigator, 'userAgentData', { get: () => data, configurable: true });
    }
  } catch {
    /* некоторые сайты замораживают навигатор */
  }

  try {
    if (!window.chrome) window.chrome = {};
    if (!window.chrome.runtime) window.chrome.runtime = {};
    if (!window.chrome.app) {
      window.chrome.app = {
        isInstalled: false,
        InstallState: { DISABLED: 'disabled', INSTALLED: 'installed', NOT_INSTALLED: 'not_installed' },
        RunningState: { CANNOT_RUN: 'cannot_run', READY_TO_RUN: 'ready_to_run', RUNNING: 'running' }
      };
    }
    if (!window.chrome.csi) {
      window.chrome.csi = () => ({ onloadT: Date.now(), startE: Date.now(), pageT: 0, tran: 15 });
    }
    if (!window.chrome.loadTimes) {
      const now = Date.now() / 1000;
      window.chrome.loadTimes = () => ({
        requestTime: now,
        startLoadTime: now,
        commitLoadTime: now,
        finishDocumentLoadTime: now,
        finishLoadTime: now,
        firstPaintTime: now,
        firstPaintAfterLoadTime: 0,
        navigationType: 'Other',
        wasFetchedViaSpdy: true,
        wasNpnNegotiated: true,
        npnNegotiatedProtocol: 'h2',
        wasAlternateProtocolAvailable: false,
        connectionInfo: 'h2'
      });
    }
  } catch {
    /* ignore */
  }
}

try {
  const chromeVersion = (process.versions && process.versions.chrome) || '128.0.0.0';
  const chromeMajor = chromeVersion.split('.')[0];
  const code = `(${applyChromeIdentity.toString()})(${JSON.stringify(chromeVersion)}, ${JSON.stringify(chromeMajor)})`;
  if (webFrame && typeof webFrame.executeJavaScript === 'function') {
    webFrame.executeJavaScript(code).catch(() => {});
  }
} catch {
  /* ignore */
}

let lastSent = 0;
let lastCreds = null;
let lastCredsAt = 0;
let lastHref = '';
let attempted = false;
let mediaState = null;

function visible(el) {
  if (!el) return false;
  try {
    return el.offsetParent !== null || el.getClientRects().length > 0;
  } catch {
    return true;
  }
}

function findFields(form) {
  const scope = form && form.querySelectorAll ? form : document;
  const passes = [...scope.querySelectorAll('input[type="password"]')].filter(
    (el) => visible(el) && el.value
  );
  if (!passes.length) return null;
  const pass = passes[passes.length - 1];
  const userCandidates = [
    ...scope.querySelectorAll(
      'input[type="email"], input[type="text"], input[type="tel"], ' +
        'input[autocomplete="username"], input[autocomplete="email"], ' +
        'input[name*="user" i], input[name*="login" i], input[name*="email" i], ' +
        'input[name*="mail" i], input[id*="user" i], input[id*="login" i], input[id*="email" i]'
    )
  ].filter((el) => visible(el) && el.value);
  const user = userCandidates.length ? userCandidates[userCandidates.length - 1] : null;
  return { pass, user };
}

function remember(form) {
  try {
    const found = findFields(form);
    if (!found) return;
    const password = String(found.pass.value || '');
    if (!password) return;
    lastCreds = {
      site: location.hostname,
      url: location.href,
      login: found.user ? String(found.user.value || '').trim() : '',
      password
    };
    lastCredsAt = Date.now();
  } catch {
    /* страница могла перезагрузиться */
  }
}

function send(creds) {
  if (!creds || !creds.password) return;
  const now = Date.now();
  if (now - lastSent < 900) return;
  lastSent = now;
  ipcRenderer.sendToHost('openbrowser:credentials', creds);
}

function report(form, fallback = false) {
  try {
    const found = findFields(form);
    if (found) {
      const password = String(found.pass.value || '');
      if (!password) return;
      lastCreds = {
        site: location.hostname,
        url: location.href,
        login: found.user ? String(found.user.value || '').trim() : '',
        password
      };
      lastCredsAt = Date.now();
      send(lastCreds);
      return;
    }
    if (fallback && lastCreds && Date.now() - lastCredsAt < 45000) {
      send(lastCreds);
    }
  } catch {
    /* страница могла перезагрузиться */
  }
}

document.addEventListener(
  'input',
  (event) => {
    const input = event.target;
    if (!input || input.tagName !== 'INPUT') return;
    remember(input.form || document);
  },
  true
);

document.addEventListener(
  'submit',
  (event) => {
    const form = event.target;
    attempted = true;
    remember(form);
    report(form);
    setTimeout(() => report(form, true), 350);
    setTimeout(() => report(form, true), 1100);
  },
  true
);

document.addEventListener(
  'click',
  (event) => {
    const button = event.target && event.target.closest
      ? event.target.closest('button, input[type="submit"], [role="button"]')
      : null;
    if (!button) return;
    attempted = true;
    remember(button.form || button.closest('form') || document);
    report(button.form || button.closest('form') || document, true);
    setTimeout(() => report(button.form || button.closest('form') || document, true), 500);
  },
  true
);

document.addEventListener(
  'keydown',
  (event) => {
    if (event.key !== 'Enter') return;
    const input = event.target;
    if (!input || input.tagName !== 'INPUT') return;
    attempted = true;
    remember(input.form || document);
    report(input.form || document, true);
    setTimeout(() => report(input.form || document, true), 400);
  },
  true
);

document.addEventListener(
  'pagehide',
  () => {
    if (attempted || (lastCreds && Date.now() - lastCredsAt < 20000)) report(document, true);
  },
  true
);

window.addEventListener('beforeunload', () => {
  if (attempted || (lastCreds && Date.now() - lastCredsAt < 20000)) report(document, true);
});

function looksLoggedIn() {
  try {
    const passes = [...document.querySelectorAll('input[type="password"]')].filter(visible);
    if (passes.length) return false;
    const text = String((document.body && document.body.innerText) || '')
      .slice(0, 6000)
      .toLowerCase();
    return /log out|sign out|выйти|выход|my account|мо[йи] аккаунт|профиль|account settings/.test(text);
  } catch {
    return false;
  }
}

/* Успешный вход часто не перезагружает страницу: пароль просто исчезает,
   а на месте формы появляется профиль. Ловим это и предлагаем сохранение. */
setInterval(() => {
  try {
    if (!attempted || !lastCreds || Date.now() - lastCredsAt > 120000) return;
    if (looksLoggedIn()) send(lastCreds);
    if (location.href !== lastHref) {
      lastHref = location.href;
      if (attempted) send(lastCreds);
    }
    const fields = findFields(document);
    if (!fields && lastCreds && Date.now() - lastCredsAt < 45000) send(lastCreds);
  } catch {
    /* ignore */
  }
}, 1400);
lastHref = location.href;

/* ---------- отпечаток браузера ---------- */

let fingerprintStarted = false;

function startFingerprintWatch() {
  if (fingerprintStarted) return;
  fingerprintStarted = true;

  const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const seen = new Set();

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.__openBrowserFp !== token || !data.kind) return;
    const kind = String(data.kind);
    if (seen.has(kind)) return;
    seen.add(kind);
    ipcRenderer.sendToHost('openbrowser:fingerprint', {
      site: location.hostname || (location.protocol === 'file:' ? 'локальная страница' : ''),
      kind
    });
  });

  const code =
    '(() => {' +
    'const token = ' + JSON.stringify(token) + ';' +
    'if (window.__openBrowserFpGuard) return;' +
    'window.__openBrowserFpGuard = true;' +
    'const ping = (kind) => { try { window.postMessage({ __openBrowserFp: token, kind }, "*"); } catch (e) {} };' +
    'const wrap = (proto, name, kind, filter) => {' +
    '  try {' +
    '    const orig = proto && proto[name];' +
    '    if (typeof orig !== "function" || orig.__obWrapped) return;' +
    '    const wrapped = function (...args) {' +
    '      try { if (!filter || filter(this, args)) ping(kind); } catch (e) {}' +
    '      return orig.apply(this, args);' +
    '    };' +
    '    wrapped.__obWrapped = true;' +
    '    proto[name] = wrapped;' +
    '  } catch (e) {}' +
    '};' +
    'const looseCanvas = (el) => {' +
    '  try { return el && el.width >= 16 && el.height >= 16 && !el.isConnected; } catch (e) { return false; }' +
    '};' +
    'wrap(HTMLCanvasElement.prototype, "toDataURL", "canvas", looseCanvas);' +
    'wrap(HTMLCanvasElement.prototype, "toBlob", "canvas", looseCanvas);' +
    'wrap(CanvasRenderingContext2D.prototype, "getImageData", "canvas", (ctx) => looseCanvas(ctx && ctx.canvas));' +
    'wrap(WebGLRenderingContext.prototype, "getParameter", "webgl", (ctx, args) => args[0] === 37445 || args[0] === 37446);' +
    'wrap(WebGLRenderingContext.prototype, "readPixels", "webgl", (ctx) => looseCanvas(ctx && ctx.canvas));' +
    'if (window.WebGL2RenderingContext) {' +
    '  wrap(WebGL2RenderingContext.prototype, "getParameter", "webgl", (ctx, args) => args[0] === 37445 || args[0] === 37446);' +
    '  wrap(WebGL2RenderingContext.prototype, "readPixels", "webgl", (ctx) => looseCanvas(ctx && ctx.canvas));' +
    '}' +
    '})();';

  try {
    if (webFrame && typeof webFrame.executeJavaScript === 'function') {
      webFrame.executeJavaScript(code).catch(() => {});
    }
  } catch {
    /* защита отпечатка недоступна на этой странице */
  }
}

startFingerprintWatch();

/* ---------- картинка в картинке поверх видео ---------- */

let pipButton = null;
let pipVideo = null;
let pipTimer = null;

function hidePipButton() {
  clearTimeout(pipTimer);
  pipVideo = null;
  if (pipButton) pipButton.style.display = 'none';
}

function isShortsPage() {
  try {
    if (/\/shorts\//i.test(location.pathname + location.href)) return true;
    if (!pipVideo) return false;
    const rect = pipVideo.getBoundingClientRect();
    return rect.height > rect.width * 1.25 && rect.width < window.innerWidth * 0.72;
  } catch {
    return false;
  }
}

/* Кнопки в окне «картинка в картинке» (пауза, перемотка) работают через
   Media Session — регистрируем обработчики для активного видео. */
function bindPipControls(video) {
  if (!video) return;
  try {
    if (!('mediaSession' in navigator) || !navigator.mediaSession) return;
    const session = navigator.mediaSession;
    const set = (action, handler) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* действие не поддерживается этим браузером */
      }
    };
    const seekBy = (delta) => {
      const end = Number.isFinite(video.duration) ? video.duration : video.currentTime + Math.abs(delta);
      video.currentTime = Math.min(end, Math.max(0, video.currentTime + delta));
    };
    set('play', () => {
      video.play().catch(() => {});
    });
    set('pause', () => video.pause());
    set('seekbackward', (details) => seekBy(-((details && details.seekOffset) || 10)));
    set('seekforward', (details) => seekBy((details && details.seekOffset) || 10));
    set('seekto', (details) => {
      if (details && typeof details.seekTime === 'number') video.currentTime = details.seekTime;
    });
  } catch {
    /* сайт мог заморозить часть API */
  }
}

/* ---------- собственный мини-плеер «картинка в картинке» ---------- */

const PIP_TEXT = {
  ru: {
    cover: 'Работает режим «Картинка в картинке»',
    pause: 'Пауза',
    resume: 'Воспроизвести',
    back: 'Назад на 10 секунд',
    forward: 'Вперёд на 10 секунд',
    mute: 'Звук',
    close: 'Закрыть',
    seek: 'Перемотка'
  },
  en: {
    cover: 'Picture-in-picture mode is on',
    pause: 'Pause',
    resume: 'Play',
    back: 'Back 10 seconds',
    forward: 'Forward 10 seconds',
    mute: 'Sound',
    close: 'Close',
    seek: 'Seek'
  },
  de: {
    cover: 'Der Bild-in-Bild-Modus ist aktiv',
    pause: 'Pause',
    resume: 'Abspielen',
    back: '10 Sekunden zurück',
    forward: '10 Sekunden vor',
    mute: 'Ton',
    close: 'Schließen',
    seek: 'Spulen'
  },
  fr: {
    cover: 'Le mode image dans l’image est actif',
    pause: 'Pause',
    resume: 'Lire',
    back: 'Reculer de 10 secondes',
    forward: 'Avancer de 10 secondes',
    mute: 'Son',
    close: 'Fermer',
    seek: 'Défilement'
  },
  es: {
    cover: 'El modo imagen en imagen está activo',
    pause: 'Pausa',
    resume: 'Reproducir',
    back: 'Retroceder 10 segundos',
    forward: 'Avanzar 10 segundos',
    mute: 'Sonido',
    close: 'Cerrar',
    seek: 'Desplazamiento'
  },
  it: {
    cover: 'La modalità picture-in-picture è attiva',
    pause: 'Pausa',
    resume: 'Riproduci',
    back: 'Indietro di 10 secondi',
    forward: 'Avanti di 10 secondi',
    mute: 'Audio',
    close: 'Chiudi',
    seek: 'Scorrimento'
  },
  pt: {
    cover: 'O modo picture-in-picture está ativo',
    pause: 'Pausa',
    resume: 'Reproduzir',
    back: 'Voltar 10 segundos',
    forward: 'Avançar 10 segundos',
    mute: 'Som',
    close: 'Fechar',
    seek: 'Avanço'
  },
  pl: {
    cover: 'Tryb obrazu w obrazie jest włączony',
    pause: 'Pauza',
    resume: 'Odtwórz',
    back: 'Do tyłu o 10 sekund',
    forward: 'Do przodu o 10 sekund',
    mute: 'Dźwięk',
    close: 'Zamknij',
    seek: 'Przewijanie'
  },
  uk: {
    cover: 'Увімкнено режим «Картинка в картинці»',
    pause: 'Пауза',
    resume: 'Відтворити',
    back: 'Назад на 10 секунд',
    forward: 'Вперед на 10 секунд',
    mute: 'Звук',
    close: 'Закрити',
    seek: 'Перемотування'
  },
  tr: {
    cover: 'Resim içinde resim modu açık',
    pause: 'Duraklat',
    resume: 'Oynat',
    back: '10 saniye geri',
    forward: '10 saniye ileri',
    mute: 'Ses',
    close: 'Kapat',
    seek: 'Sarma'
  },
  zh: {
    cover: '画中画模式已开启',
    pause: '暂停',
    resume: '播放',
    back: '后退 10 秒',
    forward: '前进 10 秒',
    mute: '声音',
    close: '关闭',
    seek: '进度'
  },
  ja: {
    cover: 'ピクチャー イン ピクチャー モードが有効です',
    pause: '一時停止',
    resume: '再生',
    back: '10 秒戻る',
    forward: '10 秒進む',
    mute: '音声',
    close: '閉じる',
    seek: 'シーク'
  },
  ko: {
    cover: '화면 속 화면 모드가 켜져 있습니다',
    pause: '일시정지',
    resume: '재생',
    back: '10초 뒤로',
    forward: '10초 앞으로',
    mute: '소리',
    close: '닫기',
    seek: '탐색'
  }
};

let pipLanguage = 'ru';

async function pipText() {
  try {
    const value = await ipcRenderer.invoke('lang:get');
    if (typeof value === 'string' && PIP_TEXT[value]) pipLanguage = value;
  } catch {
    /* остаётся прежний язык */
  }
  return PIP_TEXT[pipLanguage] || PIP_TEXT.ru;
}

function installPipPlayer() {
  if (window.__obPipStart) return;

  const nativeOpen = window.open;
  let popup = null;
  let timer = null;
  let source = null;
  let cover = null;
  let coverTimer = null;

  /* Иконки собираем узлами SVG: на сайтах с Trusted Types нельзя
     пользоваться innerHTML, а внутрь <svg> он бы и не сработал. */
  const ICON_PLAY = [{ tag: 'path', attrs: { d: 'M8 4.5v15L20 12z' } }];
  const ICON_PAUSE = [
    { tag: 'rect', attrs: { x: '6', y: '4', width: '4.4', height: '16', rx: '1.2' } },
    { tag: 'rect', attrs: { x: '13.6', y: '4', width: '4.4', height: '16', rx: '1.2' } }
  ];
  const ICON_FORWARD = [
    { tag: 'path', attrs: { d: 'M12.5 5v14l9-7z' } },
    { tag: 'path', attrs: { d: 'M3 5v14l9-7z' } }
  ];
  const ICON_BACK = [
    { tag: 'path', attrs: { d: 'M11.5 5v14l-9-7z' } },
    { tag: 'path', attrs: { d: 'M21 5v14l-9-7z' } }
  ];
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const svgIcon = (doc, size, shapes) => {
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'currentColor');
    for (const shape of shapes) {
      const node = doc.createElementNS(SVG_NS, shape.tag);
      const keys = Object.keys(shape.attrs);
      for (const key of keys) node.setAttribute(key, shape.attrs[key]);
      svg.appendChild(node);
    }
    return svg;
  };

  const STYLE = `
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;height:100%;background:#000;overflow:hidden}
    body{font-family:"Segoe UI",system-ui,-apple-system,sans-serif;color:#fff;user-select:none;cursor:default}
    #ob-stage{position:fixed;inset:0;background:#000;overflow:hidden}
    #ob-mini{display:block;width:100%;height:100%;object-fit:cover;background:#000}
    #ob-ui{position:fixed;inset:0;opacity:0;transition:opacity .2s ease;pointer-events:none}
    #ob-ui.ob-on{opacity:1}
    #ob-ui:not(.ob-on) .ob-round,
    #ob-ui:not(.ob-on) #ob-range,
    #ob-ui:not(.ob-on) #ob-top{pointer-events:none}
    .ob-round{
      border:0;color:#fff;cursor:pointer;padding:0;
      background:rgba(16,16,20,.32);
      backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);
      display:flex;align-items:center;justify-content:center;
      transition:background .16s ease,transform .14s ease;
      pointer-events:auto;
    }
    .ob-round:hover{background:rgba(143,123,255,.8)}
    .ob-round:active{transform:scale(.95)}
    #ob-top{
      position:absolute;top:0;left:0;right:0;height:34px;
      display:flex;align-items:center;gap:8px;padding:0 8px 0 12px;
      background:linear-gradient(180deg,rgba(0,0,0,.55),rgba(0,0,0,0));
      -webkit-app-region:drag;pointer-events:auto;
    }
    #ob-title{
      flex:1;min-width:0;font-size:12px;line-height:1.2;color:rgba(255,255,255,.82);
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    }
    #ob-close{flex:none;width:26px;height:26px;border-radius:50%;font-size:12px;-webkit-app-region:no-drag}
    #ob-play{
      position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
      width:70px;height:70px;border-radius:50%;
    }
    #ob-play:hover{transform:translate(-50%,-50%) scale(1.06)}
    #ob-play:active{transform:translate(-50%,-50%) scale(.95)}
    #ob-fwd,#ob-back{
      position:absolute;top:50%;transform:translateY(-50%);
      width:54px;height:54px;border-radius:50%;
      flex-direction:column;gap:2px;
    }
    #ob-fwd:hover,#ob-back:hover{transform:translateY(-50%) scale(1.06)}
    #ob-back{left:16px}
    #ob-fwd{right:16px}
    .ob-ten{font-size:9px;font-weight:700;line-height:1;opacity:.85}
    #ob-bottom{
      position:absolute;left:0;right:0;bottom:0;height:46px;
      display:flex;align-items:center;gap:10px;padding:0 12px;
      background:linear-gradient(0deg,rgba(0,0,0,.6),rgba(0,0,0,0));
    }
    #ob-mute{flex:none;width:30px;height:30px;border-radius:50%;font-size:13px}
    #ob-range{
      flex:1;min-width:40px;height:4px;appearance:none;-webkit-appearance:none;
      background:rgba(255,255,255,.28);border-radius:999px;outline:none;
      cursor:pointer;pointer-events:auto;
    }
    #ob-range::-webkit-slider-thumb{
      appearance:none;-webkit-appearance:none;width:12px;height:12px;border-radius:50%;
      background:#fff;box-shadow:0 0 0 3px rgba(143,123,255,.5);cursor:pointer;
    }
    #ob-time{
      flex:none;font-size:11px;color:rgba(255,255,255,.75);min-width:74px;
      text-align:right;font-variant-numeric:tabular-nums;
    }
  `;


  const clock = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  };

  const removeCover = () => {
    clearInterval(coverTimer);
    coverTimer = null;
    if (cover && cover.parentNode) cover.parentNode.removeChild(cover);
    cover = null;
  };

  const stop = () => {
    clearInterval(timer);
    timer = null;
    source = null;
    popup = null;
    removeCover();
  };

  /* Чёрная заливка поверх видео в основной вкладке: кадр ушёл в мини-плеер. */
  const buildCover = (video, text) => {
    removeCover();
    const node = document.createElement('div');
    node.id = 'ob-pip-cover';
    const styles = {
      position: 'fixed',
      left: '0',
      top: '0',
      zIndex: '2147483646',
      background: '#000',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '14px',
      padding: '18px',
      boxSizing: 'border-box',
      color: 'rgba(255,255,255,.88)',
      fontFamily: '"Segoe UI", system-ui, sans-serif',
      fontSize: '15px',
      fontWeight: '600',
      lineHeight: '1.35',
      textAlign: 'center',
      pointerEvents: 'none',
      overflow: 'hidden'
    };
    for (const key of Object.keys(styles)) {
      try {
        node.style[key] = styles[key];
      } catch {
        /* свойство недоступно */
      }
    }

    const badge = document.createElement('div');
    const badgeStyles = {
      position: 'relative',
      width: '54px',
      height: '36px',
      borderRadius: '6px',
      border: '2px solid rgba(255,255,255,.7)',
      boxSizing: 'border-box'
    };
    for (const key of Object.keys(badgeStyles)) {
      try {
        badge.style[key] = badgeStyles[key];
      } catch {
        /* свойство недоступно */
      }
    }
    const inner = document.createElement('div');
    const innerStyles = {
      position: 'absolute',
      right: '4px',
      bottom: '4px',
      width: '20px',
      height: '13px',
      borderRadius: '3px',
      background: 'rgba(255,255,255,.85)'
    };
    for (const key of Object.keys(innerStyles)) {
      try {
        inner.style[key] = innerStyles[key];
      } catch {
        /* свойство недоступно */
      }
    }
    badge.appendChild(inner);

    const label = document.createElement('div');
    label.textContent = text;

    node.appendChild(badge);
    node.appendChild(label);

    const place = () => {
      if (!cover) return;
      const host = document.fullscreenElement || document.documentElement;
      if (cover.parentNode !== host) host.appendChild(cover);
      const box = video.getBoundingClientRect();
      const width = Math.max(0, Math.round(box.width));
      const height = Math.max(0, Math.round(box.height));
      cover.style.display = width > 60 && height > 60 ? 'flex' : 'none';
      cover.style.left = `${Math.round(box.left)}px`;
      cover.style.top = `${Math.round(box.top)}px`;
      cover.style.width = `${width}px`;
      cover.style.height = `${height}px`;
    };

    document.documentElement.appendChild(node);
    cover = node;
    place();
    coverTimer = setInterval(place, 250);
  };

  window.__obPipStart = async function (options) {
    const text = options || {};
    try {
      const all = Array.from(document.querySelectorAll('video'));
      const area = (node) => {
        const box = node.getBoundingClientRect();
        return Math.max(0, box.width) * Math.max(0, box.height);
      };
      const video =
        all
          .filter((node) => node.readyState > 0 && area(node) > 4000)
          .sort((a, b) => area(b) - area(a))[0] || all[0];
      if (!video || !video.captureStream) return false;

      if (popup && !popup.closed) {
        popup.close();
        stop();
        return true;
      }

      const stream = video.captureStream();
      if (!stream || !stream.getVideoTracks || stream.getVideoTracks().length === 0) return false;

      const win = nativeOpen.call(
        window,
        '',
        'OpenBrowserPip',
        'width=560,height=316,openbrowser-pip=1'
      );
      if (!win) return false;
      if (!win.document) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      if (!win.document) {
        try {
          win.close();
        } catch {
          /* окно уже закрыто */
        }
        return false;
      }

      popup = win;
      source = video;

      const doc = win.document;
      const pageTitle = document.title || text.cover || 'PiP';
      doc.title = pageTitle;
      if (!doc.body) doc.documentElement.appendChild(doc.createElement('body'));

      const styleTag = doc.createElement('style');
      styleTag.textContent = STYLE;
      (doc.head || doc.documentElement).appendChild(styleTag);

      const el = (tag, className, label) => {
        const node = doc.createElement(tag);
        if (className) node.className = className;
        if (label != null) node.textContent = label;
        return node;
      };

      const stage = el('div');
      stage.id = 'ob-stage';
      const mini = el('video');
      mini.id = 'ob-mini';
      mini.autoplay = true;
      mini.playsInline = true;
      mini.muted = true;

      const ui = el('div');
      ui.id = 'ob-ui';

      const topBar = el('div');
      topBar.id = 'ob-top';
      const title = el('span');
      title.id = 'ob-title';
      const closeBtn = el('button', 'ob-round', '✕');
      closeBtn.id = 'ob-close';
      closeBtn.type = 'button';
      topBar.appendChild(title);
      topBar.appendChild(closeBtn);

      const fwdBtn = el('button', 'ob-round');
      fwdBtn.id = 'ob-fwd';
      fwdBtn.type = 'button';
      fwdBtn.appendChild(svgIcon(doc, 17, ICON_FORWARD));
      fwdBtn.appendChild(el('span', 'ob-ten', '10'));

      const playBtn = el('button', 'ob-round');
      playBtn.id = 'ob-play';
      playBtn.type = 'button';

      const backBtn = el('button', 'ob-round');
      backBtn.id = 'ob-back';
      backBtn.type = 'button';
      backBtn.appendChild(svgIcon(doc, 17, ICON_BACK));
      backBtn.appendChild(el('span', 'ob-ten', '10'));

      const bottomBar = el('div');
      bottomBar.id = 'ob-bottom';
      const muteBtn = el('button', 'ob-round', '🔊');
      muteBtn.id = 'ob-mute';
      muteBtn.type = 'button';
      const range = el('input');
      range.id = 'ob-range';
      range.type = 'range';
      range.min = '0';
      range.max = '1000';
      range.value = '0';
      const time = el('span', null, '0:00 / 0:00');
      time.id = 'ob-time';
      bottomBar.appendChild(muteBtn);
      bottomBar.appendChild(range);
      bottomBar.appendChild(time);

      ui.appendChild(topBar);
      ui.appendChild(fwdBtn);
      ui.appendChild(playBtn);
      ui.appendChild(backBtn);
      ui.appendChild(bottomBar);

      stage.appendChild(mini);
      stage.appendChild(ui);
      doc.body.appendChild(stage);

      title.textContent = pageTitle;
      closeBtn.title = text.close || 'Close';
      backBtn.title = text.back || 'Back 10 seconds';
      fwdBtn.title = text.forward || 'Forward 10 seconds';
      muteBtn.title = text.mute || 'Sound';
      range.title = text.seek || '';
      playBtn.title = text.pause || 'Pause';
      playBtn.appendChild(svgIcon(doc, 24, ICON_PAUSE));

      mini.srcObject = stream;

      let seeking = false;
      const seekTo = (value) => {
        try {
          if (source && Number.isFinite(source.duration) && source.duration > 0) {
            source.currentTime = (Math.max(0, Math.min(1000, value)) / 1000) * source.duration;
          }
        } catch {
          /* перемотка недоступна */
        }
      };

      const sync = () => {
        if (!popup || popup.closed) {
          stop();
          return;
        }
        try {
          if (!source) return;
          if (playBtn) {
            const paused = source.paused;
            const key = paused ? 'play' : 'pause';
            if (playBtn.dataset.icon !== key) {
              playBtn.dataset.icon = key;
              playBtn.replaceChildren(svgIcon(doc, paused ? 28 : 24, paused ? ICON_PLAY : ICON_PAUSE));
              playBtn.title = paused ? text.resume || 'Play' : text.pause || 'Pause';
            }
          }
          if (muteBtn) muteBtn.textContent = source.muted ? '🔇' : '🔊';
          if (!seeking && range && source.duration) {
            range.value = String(Math.round((source.currentTime / source.duration) * 1000) || 0);
          }
          if (time) time.textContent = `${clock(source.currentTime)} / ${clock(source.duration)}`;
        } catch {
          stop();
        }
      };

      closeBtn.addEventListener('click', () => {
        try {
          popup.close();
        } catch {
          /* окно уже закрыто */
        }
        stop();
      });
      playBtn.addEventListener('click', () => {
        try {
          if (source.paused) source.play();
          else source.pause();
        } catch {
          /* видео могло исчезнуть */
        }
        sync();
      });
      backBtn.addEventListener('click', () => {
        try {
          source.currentTime = Math.max(0, source.currentTime - 10);
        } catch {
          /* перемотка недоступна */
        }
        sync();
      });
      fwdBtn.addEventListener('click', () => {
        try {
          const end = Number.isFinite(source.duration) ? source.duration : source.currentTime + 10;
          source.currentTime = Math.min(end, source.currentTime + 10);
        } catch {
          /* перемотка недоступна */
        }
        sync();
      });
      muteBtn.addEventListener('click', () => {
        try {
          source.muted = !source.muted;
          if (!source.muted && source.volume === 0) source.volume = 1;
        } catch {
          /* звук недоступен */
        }
        sync();
      });
      range.addEventListener('pointerdown', () => {
        seeking = true;
      });
      const stopSeeking = () => {
        seeking = false;
      };
      range.addEventListener('pointerup', stopSeeking);
      range.addEventListener('pointercancel', stopSeeking);
      range.addEventListener('blur', stopSeeking);
      range.addEventListener('input', () => {
        seekTo(Number(range.value));
      });

      /* Кнопки прозрачные и появляются при наведении на видео. */
      let hideTimer = 0;
      const zones = [ui, topBar, bottomBar, playBtn, backBtn, fwdBtn, muteBtn, range, closeBtn].filter(
        Boolean
      );
      const hovering = () =>
        zones.some((node) => {
          try {
            return node.matches(':hover');
          } catch {
            return false;
          }
        });
      const hide = () => {
        if (hovering()) {
          hideTimer = setTimeout(hide, 700);
          return;
        }
        ui.classList.remove('ob-on');
      };
      const reveal = () => {
        ui.classList.add('ob-on');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hide, 1700);
      };
      doc.addEventListener('mousemove', reveal, true);
      doc.addEventListener(
        'mouseout',
        (event) => {
          if (!event.relatedTarget) {
            clearTimeout(hideTimer);
            ui.classList.remove('ob-on');
          }
        },
        true
      );
      reveal();

      /* Горячие клавиши в окне плеера. */
      doc.addEventListener('keydown', (event) => {
        const key = event.key;
        if (key === ' ' || key === 'k' || key === 'K') {
          event.preventDefault();
          playBtn.click();
        } else if (key === 'ArrowLeft') {
          event.preventDefault();
          backBtn.click();
        } else if (key === 'ArrowRight') {
          event.preventDefault();
          fwdBtn.click();
        } else if (key === 'm' || key === 'M') {
          event.preventDefault();
          muteBtn.click();
        } else if (key === 'Escape') {
          event.preventDefault();
          closeBtn.click();
        }
      });

      mini.play().catch(() => {});

      /* Ждём метаданные потока. Если за 2,6 с не пришло вообще ничего,
         закрываем окно и оставляем системную картинку в картинке. */
      const gotFrame = await new Promise((resolve) => {
        let settled = false;
        const done = (value) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        mini.addEventListener('loadedmetadata', () => done(true), { once: true });
        mini.addEventListener('loadeddata', () => done(true), { once: true });
        setTimeout(() => done(mini.videoWidth > 0 || mini.readyState > 0), 2600);
      });
      if (!gotFrame) {
        try {
          popup.close();
        } catch {
          /* окно уже закрыто */
        }
        stop();
        return false;
      }

      buildCover(video, text.cover || '');

      video.addEventListener(
        'ended',
        () => {
          try {
            popup.close();
          } catch {
            /* окно уже закрыто */
          }
          stop();
        },
        { once: true }
      );

      timer = setInterval(sync, 400);
      sync();
      return true;
    } catch {
      try {
        if (popup && !popup.closed) popup.close();
      } catch {
        /* окно уже закрыто */
      }
      stop();
      return false;
    }
  };
}

try {
  if (webFrame && typeof webFrame.executeJavaScript === 'function') {
    webFrame
      .executeJavaScript(`(${installPipPlayer.toString()})()`)
      .catch(() => {});
  }
} catch {
  /* собственный плеер недоступен — останется системный */
}

async function startCustomPip() {
  try {
    if (!webFrame || typeof webFrame.executeJavaScript !== 'function') return false;
    const text = await pipText();
    const result = await webFrame.executeJavaScript(
      `window.__obPipStart ? window.__obPipStart(${JSON.stringify(text)}) : false`,
      true
    );
    return result === true;
  } catch {
    return false;
  }
}

function ensurePipButton() {
  if (pipButton && pipButton.isConnected) return pipButton;
  if (!document.body) return null;
  const button = document.createElement('div');
  button.setAttribute('data-openbrowser-pip', '');
  button.style.cssText = [
    'position:fixed',
    'z-index:2147483647',
    'width:40px',
    'height:34px',
    'display:none',
    'align-items:center',
    'justify-content:center',
    'border:0',
    'border-radius:9px',
    'background:rgba(16,16,20,.86)',
    'box-shadow:0 6px 18px rgba(0,0,0,.4)',
    'cursor:pointer',
    'opacity:.92',
    'backdrop-filter:blur(8px)',
    'transition:opacity .15s ease, transform .15s ease'
  ].join(';');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', '#fff');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const screen = document.createElementNS(svgNamespace, 'rect');
  screen.setAttribute('x', '3.5');
  screen.setAttribute('y', '5.5');
  screen.setAttribute('width', '17');
  screen.setAttribute('height', '13');
  screen.setAttribute('rx', '2.5');
  const mini = document.createElementNS(svgNamespace, 'rect');
  mini.setAttribute('x', '12.5');
  mini.setAttribute('y', '11.5');
  mini.setAttribute('width', '5.5');
  mini.setAttribute('height', '4.5');
  mini.setAttribute('rx', '1');
  svg.appendChild(screen);
  svg.appendChild(mini);
  button.appendChild(svg);
  button.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  button.addEventListener('mouseenter', () => clearTimeout(pipTimer));
  button.addEventListener('mouseleave', () => {
    pipTimer = setTimeout(hidePipButton, 500);
  });
  button.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const video = pipVideo || document.querySelector('video');
    if (!video) return;
    /* Сначала собственный мини-плеер: он всегда с панелью управления. */
    if (await startCustomPip()) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      /* YouTube (and some players) set disablePictureInPicture for users
         without Premium, which makes requestPictureInPicture throw.
         Clear the flag before asking — the click is a real user gesture. */
      try {
        video.disablePictureInPicture = false;
        video.removeAttribute('disablepictureinpicture');
      } catch {
        /* атрибут может быть защищён */
      }
      await video.requestPictureInPicture();
      bindPipControls(video);
    } catch {
      /* запасной путь: родная кнопка «картинка в картинке» плеера */
      try {
        const native = document.querySelector('.ytp-pip-button, button[data-tooltip-target-id="ytp-pip-button"]');
        if (native) native.click();
      } catch {
        /* сайт может запрещать картинку в картинке */
      }
    }
  });
  try {
    document.body.appendChild(button);
  } catch {
    return null;
  }
  pipButton = button;
  return button;
}

function placePipButton(video) {
  const button = ensurePipButton();
  if (!button) return;  if (!video || isShortsPage()) {
    button.style.display = 'none';
    return;
  }
  const rect = video.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    button.style.display = 'none';
    return;
  }
  const youtube =
    /(^|\.)youtube\.com$/i.test(location.hostname) || /(^|\.)youtu\.be$/i.test(location.hostname);
  const wide = rect.width > window.innerWidth * 0.75;
  const width = wide ? 42 : 38;
  const height = Math.round(width * 0.86);

  let left;
  let top;

  /* YouTube's fullscreen button lives in the bottom-right corner of the
     control bar. Anchor our button just above it, so it never covers the
     fullscreen icon — in normal, wide and theater mode alike. */
  const anchor = youtube
    ? document.querySelector('.ytp-fullscreen-button, .ytp-fullscreen-button-corner-2')
    : null;
  const anchorRect = anchor ? anchor.getBoundingClientRect() : null;
  if (anchorRect && anchorRect.width > 4 && anchorRect.height > 4) {
    left = anchorRect.left + anchorRect.width / 2 - width / 2;
    top = anchorRect.top - height - 10;
  } else {
    left = rect.right - width - 18;
    top = rect.bottom - height - 18;
  }

  /* Keep the button inside the video, with a small safe margin. */
  const minLeft = Math.max(8, rect.left + 8);
  const maxLeft = Math.min(window.innerWidth, rect.right) - width - 8;
  const minTop = Math.max(8, rect.top + 8);
  const maxTop = Math.min(window.innerHeight, rect.bottom) - height - 8;
  left = Math.min(Math.max(left, minLeft), Math.max(minLeft, maxLeft));
  top = Math.min(Math.max(top, minTop), Math.max(minTop, maxTop));

  button.style.width = `${width}px`;
  button.style.height = `${height}px`;
  button.style.left = `${left}px`;
  button.style.top = `${top}px`;
  button.style.display = 'flex';
}

function armPipHide(delay) {
  clearTimeout(pipTimer);
  pipTimer = setTimeout(hidePipButton, delay);
}

function startPipOverlay() {
  document.addEventListener(
    'mousemove',
    (event) => {
      if (isShortsPage()) {
        hidePipButton();
        return;
      }
      let target = null;
      if (event.target && event.target.closest) target = event.target.closest('video');
      if (!target && document.elementsFromPoint) {
        const stack = document.elementsFromPoint(event.clientX, event.clientY) || [];
        target = stack.find((el) => el && el.tagName === 'VIDEO') || null;
      }
      if (target && (target.readyState >= 1 || target.currentSrc)) {
        if (target !== pipVideo) {
          pipVideo = target;
          try {
            const observer = new ResizeObserver(() => reposition());
            observer.observe(target);
          } catch {
            /* ResizeObserver может быть недоступен */
          }
        }
        placePipButton(target);
        armPipHide(1800);
        return;
      }
      if (pipVideo && !(pipButton && pipButton.contains(event.target))) armPipHide(600);
    },
    true
  );

  const reposition = () => {
    if (!pipVideo || isShortsPage()) return;
    placePipButton(pipVideo);
  };
  window.addEventListener('resize', reposition, true);
  window.addEventListener('fullscreenchange', reposition, true);
  document.addEventListener('fullscreenchange', reposition, true);

  document.addEventListener(
    'ended',
    (event) => {
      if (event.target === pipVideo) hidePipButton();
    },
    true
  );

  window.addEventListener(
    'scroll',
    () => {
      if (pipVideo) placePipButton(pipVideo);
    },
    true
  );

  document.addEventListener(
    'enterpictureinpicture',
    (event) => {
      bindPipControls(event.target || pipVideo);
    },
    true
  );
}

try {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startPipOverlay, { once: true });
  } else {
    startPipOverlay();
  }
} catch {
  /* сайт может блокировать часть API */
}

/* ---------- надёжный пароль для регистрации ---------- */

let pwChip = null;
let pwChipInput = null;
let pwChipTimer = null;

function randomIndex(max) {
  try {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] % max;
  } catch {
    return Math.floor(Math.random() * max);
  }
}

function block(set, length) {
  let result = '';
  for (let i = 0; i < length; i += 1) result += set[randomIndex(set.length)];
  return result;
}

/* Похоже на пароль из примера: J122@-glll1001dl-S */
function strongPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  return (
    block(upper, 1) +
    block(digits, 3) +
    '@-' +
    block(lower, 4) +
    block(digits, 4) +
    block(lower, 2) +
    '-' +
    block(upper, 1)
  );
}

function isNewPassword(input) {
  try {
    const auto = String(input.getAttribute('autocomplete') || '').toLowerCase();
    if (auto.includes('new-password')) return true;
    if (auto.includes('current-password')) return false;
    const hint = `${input.name || ''} ${input.id || ''} ${input.placeholder || ''}`.toLowerCase();
    if (/new|confirm|repeat|повтор|подтвер|придума|созда/.test(hint)) return true;
    const scope = input.form || document;
    const passes = [...scope.querySelectorAll('input[type="password"]')].filter(visible);
    return passes.length >= 2;
  } catch {
    return false;
  }
}

function hidePwChip() {
  clearTimeout(pwChipTimer);
  pwChipInput = null;
  if (pwChip) pwChip.style.display = 'none';
}

function ensurePwChip() {
  if (pwChip && pwChip.isConnected) return pwChip;
  if (!document.body) return null;
  const chip = document.createElement('div');
  chip.setAttribute('data-openbrowser-pass', '');
  chip.style.cssText = [
    'position:fixed',
    'z-index:2147483646',
    'width:28px',
    'height:28px',
    'display:none',
    'align-items:center',
    'justify-content:center',
    'border-radius:8px',
    'background:rgba(24,24,28,.92)',
    'box-shadow:0 4px 14px rgba(0,0,0,.35)',
    'border:1px solid rgba(255,255,255,.14)',
    'cursor:pointer',
    'opacity:.95'
  ].join(';');
  chip.title = 'Предложить надёжный пароль';
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', '#fff');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const circle = document.createElementNS(svgNs, 'circle');
  circle.setAttribute('cx', '8');
  circle.setAttribute('cy', '15.5');
  circle.setAttribute('r', '3.5');
  const key = document.createElementNS(svgNs, 'path');
  key.setAttribute('d', 'M10.6 13L20 3.7M16.2 7.4l2.4 2.4M14 9.6l2.2 2.2');
  svg.appendChild(circle);
  svg.appendChild(key);
  chip.appendChild(svg);
  chip.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  chip.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const input = pwChipInput;
    if (!input) return;
    const value = strongPassword();
    const scope = input.form || document;
    const targets = [...scope.querySelectorAll('input[type="password"]')].filter(visible);
    const list = targets.length ? targets : [input];
    for (const field of list) {
      try {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(field, value);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    try {
      navigator.clipboard.writeText(value).catch(() => {});
    } catch {
      /* буфер обмена может быть недоступен */
    }
    lastCreds = {
      site: location.hostname,
      url: location.href,
      login: '',
      password: value
    };
    lastCredsAt = Date.now();
    chip.textContent = '✓';
    chip.style.color = '#8ef0b0';
    chip.style.fontSize = '15px';
    chip.style.fontWeight = '700';
    clearTimeout(pwChipTimer);
    pwChipTimer = setTimeout(hidePwChip, 1400);
  });
  try {
    document.body.appendChild(chip);
  } catch {
    return null;
  }
  pwChip = chip;
  return chip;
}

function placePwChip(input) {
  const chip = ensurePwChip();
  if (!chip) return;
  const rect = input.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    chip.style.display = 'none';
    return;
  }
  const size = 28;
  const left = Math.min(window.innerWidth - size - 6, Math.max(6, rect.right - size - 6));
  const top = Math.min(window.innerHeight - size - 6, Math.max(6, rect.top + (rect.height - size) / 2));
  /* Иконку собираем узлами: на сайтах с Trusted Types innerHTML запрещён. */
  const first = chip.firstChild;
  if (!first || String(first.nodeName).toLowerCase() !== 'svg') {
    chip.textContent = '';
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', '#fff');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const shapes = [
      { tag: 'circle', attrs: { cx: '8', cy: '15.5', r: '3.5' } },
      { tag: 'path', attrs: { d: 'M10.6 13L20 3.7M16.2 7.4l2.4 2.4M14 9.6l2.2 2.2' } }
    ];
    for (const shape of shapes) {
      const node = document.createElementNS(svgNs, shape.tag);
      const attrs = Object.keys(shape.attrs);
      for (const attr of attrs) node.setAttribute(attr, shape.attrs[attr]);
      svg.appendChild(node);
    }
    chip.appendChild(svg);
  }
  chip.style.color = '';
  chip.style.fontSize = '';
  chip.style.fontWeight = '';
  chip.style.left = `${left}px`;
  chip.style.top = `${top}px`;
  chip.style.display = 'flex';
}

try {
  document.addEventListener(
    'focusin',
    (event) => {
      const input = event.target;
      if (!input || input.tagName !== 'INPUT' || input.type !== 'password') return;
      if (!isNewPassword(input)) {
        hidePwChip();
        return;
      }
      pwChipInput = input;
      placePwChip(input);
    },
    true
  );
  document.addEventListener(
    'focusout',
    (event) => {
      if (event.target === pwChipInput) {
        clearTimeout(pwChipTimer);
        pwChipTimer = setTimeout(hidePwChip, 350);
      }
    },
    true
  );
  window.addEventListener(
    'scroll',
    () => {
      if (pwChipInput && pwChip && pwChip.style.display === 'flex') placePwChip(pwChipInput);
    },
    true
  );
  window.addEventListener('resize', () => {
    if (pwChipInput && pwChip && pwChip.style.display === 'flex') placePwChip(pwChipInput);
  });
} catch {
  /* поле может исчезнуть вместе со страницей */
}


