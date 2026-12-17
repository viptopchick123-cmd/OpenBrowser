'use strict';

/* Google проверяет Client Hints. Без бренда Google Chrome он считает
   встроенный браузер неподдерживаемым и блокирует вход в аккаунт. */
const CHROME_FULL = process.versions.chrome || '128.0.0.0';
const CHROME_MAJOR = CHROME_FULL.split('.')[0];
const CLIENT_HINT_BRANDS =
  `"Google Chrome";v="${CHROME_MAJOR}", "Chromium";v="${CHROME_MAJOR}", "Not_A Brand";v="24"`;
const CLIENT_HINT_FULL =
  `"Google Chrome";v="${CHROME_FULL}", "Chromium";v="${CHROME_FULL}", "Not_A Brand";v="24.0.0.0"`;

function applyClientHints(headers) {
  if (!headers) return;
  for (const name of Object.keys(headers)) {
    if (/^sec-ch-ua/i.test(name)) delete headers[name];
  }
  headers['sec-ch-ua'] = CLIENT_HINT_BRANDS;
  headers['sec-ch-ua-mobile'] = '?0';
  headers['sec-ch-ua-platform'] = '"Windows"';
  headers['sec-ch-ua-platform-version'] = '"19.0.0"';
  headers['sec-ch-ua-arch'] = '"x86"';
  headers['sec-ch-ua-bitness'] = '"64"';
  headers['sec-ch-ua-model'] = '""';
  headers['sec-ch-ua-full-version'] = `"${CHROME_FULL}"`;
  headers['sec-ch-ua-full-version-list'] = CLIENT_HINT_FULL;
}

/**
 * Защита Open Browser: блокировка трекеров, отпечатков и сторонних cookie.
 * Всё считается локально. В журнал попадают только новые хосты, чтобы
 * значок не мигал из-за каждого запроса на странице.
 */

const ANALYTICS = [
  'google-analytics.com',
  'googletagmanager.com',
  'scorecardresearch.com',
  'quantserve.com',
  'hotjar.com',
  'hotjar.io',
  'mixpanel.com',
  'segment.io',
  'segment.com',
  'amplitude.com',
  'fullstory.com',
  'mouseflow.com',
  'crazyegg.com',
  'clarity.ms',
  'mc.yandex.ru',
  'metrika.yandex.ru',
  'top.mail.ru',
  'top100.rambler.ru',
  'counter.rambler.ru',
  'stats.wp.com',
  'pixel.wp.com',
  'sstats.wordpress.com',
  'analytics.tiktok.com'
];

const ADS = [
  'googlesyndication.com',
  'googleadservices.com',
  'doubleclick.net',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'criteo.com',
  'criteo.net',
  'adnxs.com',
  'taboola.com',
  'outbrain.com',
  'adsrvr.org',
  'rubiconproject.com',
  'pubmatic.com',
  'casalemedia.com',
  'openx.net',
  'smartadserver.com',
  'adroll.com',
  'bidswitch.net',
  'yieldmo.com',
  'sharethrough.com',
  'mgid.com',
  'zemanta.com',
  'an.yandex.ru',
  'top-fwz1.mail.ru',
  'ad.mail.ru',
  'bat.bing.com',
  'ads-twitter.com',
  'static.ads-twitter.com',
  'business-api.tiktok.com',
  'sc-static.net',
  'tr.snapchat.com',
  'px.ads.linkedin.com',
  'snap.licdn.com',
  't.co'
];

const SOCIAL = [
  'facebook.net',
  'connect.facebook.net',
  'facebook.com',
  'vk.com',
  'vk.ru',
  'ok.ru',
  'twitter.com',
  'x.com',
  'linkedin.com',
  'tiktok.com'
];

const FINGERPRINT = [
  'fingerprintjs.com',
  'fpjs.io',
  'fingerprint.com',
  'clientjs.org',
  'clientjs.com',
  'deviceatlas.com',
  '51degrees.com',
  'bluecava.com',
  'iovation.com',
  'threatmetrix.com',
  'maxmind.com',
  'fraudlogix.com',
  'seon.io',
  'sift.com',
  'perimeterx.net',
  'datadome.co',
  'kasada.io'
];

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function registrable(host) {
  const parts = String(host || '').split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  return parts.slice(-2).join('.');
}

function matches(host, domains) {
  if (!host) return false;
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/* Доверенные сервисы: на них защита не вмешивается и не показывает
   предупреждений — иначе Google и YouTube ломаются на каждом запросе. */
const TRUSTED = [
  'google.com',
  'google.ru',
  'googleapis.com',
  'gstatic.com',
  'googleusercontent.com',
  'googlevideo.com',
  'gmail.com',
  'youtube.com',
  'youtu.be',
  'ytimg.com',
  'yt3.ggpht.com',
  'ggpht.com',
  'google-analytics.com',
  'googletagmanager.com'
];

class Privacy {
  constructor({ getSettings, emit }) {
    this.getSettings = getSettings;
    this.emit = emit;
    this.total = 0;
    this.newTotal = 0;
    this.cookies = 0;
    this.entries = [];
    this.recent = new Map();
    this.perWc = new Map();
  }

  categoryOf(host) {
    if (matches(host, FINGERPRINT)) return 'fingerprint';
    if (matches(host, SOCIAL)) return 'social';
    if (matches(host, ADS)) return 'ads';
    if (matches(host, ANALYTICS)) return 'analytics';
    return '';
  }

  isTracker(host) {
    return Boolean(this.categoryOf(host));
  }

  isTrusted(host) {
    return matches(host, TRUSTED);
  }

  resetPage(wcId) {
    if (wcId == null) return;
    const prefix = `${wcId}|`;
    for (const key of [...this.recent.keys()]) {
      if (key.startsWith(prefix)) this.recent.delete(key);
    }
  }

  record(wcId, host, category, quiet = false) {
    const now = Date.now();
    /* Одно событие — одно предупреждение. Повторные запросы того же
       трекера на той же странице молчат, пока страница не перезагрузится. */
    const key = `${wcId == null ? 0 : wcId}|${host}|${category}`;
    const gap = quiet ? 10 * 60 * 1000 : 30 * 60 * 1000;
    if (now - (this.recent.get(key) || 0) < gap) return;
    this.recent.set(key, now);

    if (quiet) {
      this.cookies += 1;
    } else {
      this.total += 1;
      this.newTotal += 1;
    }

    this.entries.unshift({ host, category, wcId, at: now });
    if (this.entries.length > 120) this.entries.length = 120;

    if (this.emit) {
      this.emit(wcId, {
        host,
        category,
        total: this.total,
        newTotal: this.newTotal,
        cookies: this.cookies
      });
    }
  }

  attach(ses) {
    if (!ses || ses.__openBrowserPrivacy) return;
    ses.__openBrowserPrivacy = true;

    ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
      try {
        const wcId = details.webContentsId;
        if (details.resourceType === 'mainFrame') {
          this.resetPage(wcId);
          callback({});
          return;
        }
        const settings = this.getSettings() || {};
        const host = hostOf(details.url);
        const pageHost = hostOf(details.initiator || details.referrer || '');
        if (!host || this.isTrusted(pageHost) || this.isTrusted(host)) {
          callback({});
          return;
        }
        const category = this.categoryOf(host);
        const adblock = !settings.plugins || settings.plugins.adblock !== false;
        const trackers = settings.blockTrackers !== false;
        const shouldBlock = Boolean(category) && (category === 'ads' ? adblock : trackers);
        if (shouldBlock) {
          if (wcId != null) this.perWc.set(wcId, (this.perWc.get(wcId) || 0) + 1);
          this.record(wcId, host, category);
          callback({ cancel: true });
          return;
        }
      } catch {
        /* не мешаем загрузке */
      }
      callback({});
    });

    ses.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'] }, (details, callback) => {
      const headers = details.requestHeaders || {};
      try {
        applyClientHints(headers);
        const settings = this.getSettings() || {};
        const target = hostOf(details.url);
        const initiator = hostOf(details.initiator || details.referrer || '');
        if (
          target &&
          initiator &&
          !this.isTrusted(target) &&
          !this.isTrusted(initiator) &&
          registrable(target) !== registrable(initiator)
        ) {
          let hasCookie = false;
          for (const name of Object.keys(headers)) {
            if (name.toLowerCase() === 'cookie') {
              hasCookie = true;
              if (settings.blockThirdPartyCookies) delete headers[name];
            }
          }
          if (hasCookie && details.webContentsId != null) {
            this.record(details.webContentsId, target, 'cookie', true);
          }
        }
      } catch {
        /* заголовки оставляем как есть */
      }
      callback({ requestHeaders: headers });
    });
  }

  noteFingerprint(site, kind) {
    let host = String(site || '').trim().toLowerCase();
    if (!host) host = 'страница';
    else {
      try {
        const parsed = new URL(host);
        host = parsed.hostname || (parsed.protocol === 'file:' ? 'локальная страница' : 'страница');
      } catch {
        /* это уже имя сайта */
      }
    }
    const type = String(kind || 'canvas');
    const key = `fp|${host}|${type}`;
    const now = Date.now();
    if (now - (this.recent.get(key) || 0) < 2 * 60 * 1000) return;

    this.recent.set(key, now);
    this.total += 1;
    this.newTotal += 1;
    this.entries.unshift({ host, category: 'fingerprint', kind: type, wcId: 0, at: now });
    if (this.entries.length > 120) this.entries.length = 120;

    if (this.emit) {
      this.emit(0, {
        host,
        category: 'fingerprint',
        total: this.total,
        newTotal: this.newTotal,
        cookies: this.cookies
      });
    }
  }

  stats() {
    return { total: this.total, newTotal: this.newTotal, cookies: this.cookies };
  }

  details() {
    return {
      total: this.total,
      newTotal: this.newTotal,
      cookies: this.cookies,
      entries: this.entries.slice(0, 80)
    };
  }

  seen() {
    const count = this.newTotal;
    this.newTotal = 0;
    this.entries = [];
    return count;
  }

  blockedFor(wcId) {
    return this.perWc.get(wcId) || 0;
  }
}

module.exports = { Privacy };
