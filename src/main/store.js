'use strict';

/**
 * Локальное хранилище Open Browser.
 * Всё лежит в одном JSON-файле в папке пользователя.
 * Пароли шифруются через safeStorage (DPAPI на Windows).
 */

const fs = require('fs');
const path = require('path');
const { safeStorage } = require('electron');

const THEMES = [
  'system', 'dark', 'light', 'midnight', 'forest', 'rose', 'sand', 'ocean',
  'neon', 'ember', 'coffee', 'matrix', 'crimson', 'dracula', 'nord', 'graphite',
  'sakura', 'lavender', 'mint', 'sky', 'candy',
  'winter', 'nightcity', 'northern', 'cosmos', 'sunset', 'seaside'
];
const WALLPAPER_CHOICES = ['auto', 'none', 'city', 'aurora', 'winter', 'space', 'sunset', 'sea'];
const LANGUAGES = ['ru', 'en', 'de', 'fr', 'es', 'it', 'pt', 'pl', 'uk', 'tr', 'zh', 'ja', 'ko'];
/* Встроенные нейросети для панели помощника (id должны совпадать с renderer/js/ai.js). */
const AI_BUILTINS = ['gemini', 'chatgpt', 'deepseek', 'claude', 'grok', 'copilot', 'perplexity', 'qwen', 'mistral', 'kimi', 'meta', 'gigachat'];
const AI_DEFAULT_ENABLED = ['gemini', 'chatgpt', 'deepseek', 'claude'];
const AI_MAX_CUSTOM = 20;

function cleanAiUrl(value) {
  let text = String(value || '').trim().slice(0, 500);
  if (!text) return '';
  if (!/^https?:\/\//i.test(text)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return '';
    text = `https://${text.replace(/^\/+/, '')}`;
  }
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!url.hostname) return '';
    return url.toString();
  } catch {
    return '';
  }
}

function sanitizeAiEnabled(list) {
  const source = Array.isArray(list) ? list : AI_DEFAULT_ENABLED;
  return AI_BUILTINS.filter((id) => source.includes(id));
}

function sanitizeAiCustom(list) {
  const out = [];
  const seenIds = new Set();
  const seenUrls = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    if (!item || typeof item !== 'object') continue;
    const url = cleanAiUrl(item.url);
    if (!url) continue;
    const key = url.replace(/\/+$/, '').toLowerCase();
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    let id = String(item.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (!id || seenIds.has(id) || AI_BUILTINS.includes(id)) {
      id = `c_${Date.now().toString(36)}_${out.length}_${Math.random().toString(36).slice(2, 6)}`;
    }
    seenIds.add(id);
    let label = String(item.label || '').trim().slice(0, 40);
    if (!label) {
      try {
        label = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        label = 'ИИ';
      }
    }
    out.push({ id, label, url });
    if (out.length >= AI_MAX_CUSTOM) break;
  }
  return out;
}

const DEFAULTS = {
  version: 2,
  profile: {
    name: '',
    email: '',
    emailVerified: false,
    emailVerifiedAt: null,
    createdAt: null,
    lastLogin: null
  },
  settings: {
    engine: 'google',
    theme: 'system',
    wallpaper: 'auto',
    snow: true,
    designCollapsed: false,
    accent: '',
    radius: 16,
    textScale: 1,
    glow: true,
    grain: true,
    animations: true,
    autoFill: true,
    memorySaver: false,
    blockTrackers: true,
    httpsOnly: false,
    blockThirdPartyCookies: false,
    shortcuts: [],
    language: 'ru',
    updateRepo: 'viptopchick123-cmd/OpenBrowser',
    autoUpdateDownload: true,
    plugins: { adblock: true },
    sidebar: { enabled: true, side: 'left', custom: [] },
    ai: {
      provider: 'gemini',
      model: '',
      endpoint: '',
      width: 400,
      side: 'right',
      opacity: 100,
      compact: false,
      enabled: ['gemini', 'chatgpt', 'deepseek', 'claude'],
      custom: []
    }
  },
  history: [],
  searches: [],
  passwords: [],
  aiKeys: {}
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function merge(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (base && typeof base === 'object') {
    const out = clone(base);
    if (extra && typeof extra === 'object') {
      for (const key of Object.keys(extra)) {
        out[key] = key in base ? merge(base[key], extra[key]) : extra[key];
      }
    }
    return out;
  }
  return extra === undefined ? base : extra;
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function cleanEmail(value) {
  const email = String(value || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return '';
  return email.slice(0, 160);
}

class Store {
  constructor(app) {
    this.dir = app.getPath('userData');
    this.file = path.join(this.dir, 'codebrowser.json');
    this.data = this.load();
  }

  load() {
    let raw = null;
    try {
      raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      raw = null;
    }
    const data = merge(DEFAULTS, raw || {});
    /* перенос старых названий тем на три режима */
    if (!THEMES.includes(data.settings.theme)) {
      data.settings.theme = data.settings.theme === 'paper' ? 'light' : 'system';
    }
    if (!Array.isArray(data.settings.shortcuts)) data.settings.shortcuts = [];
    if (!WALLPAPER_CHOICES.includes(data.settings.wallpaper)) data.settings.wallpaper = 'auto';
    if (typeof data.settings.snow !== 'boolean') data.settings.snow = true;
    if (typeof data.settings.designCollapsed !== 'boolean') data.settings.designCollapsed = false;
    if (!LANGUAGES.includes(data.settings.language)) data.settings.language = 'ru';
    if (!data.settings.updateRepo || data.settings.updateRepo === 'open-browser/open-browser') data.settings.updateRepo = 'viptopchick123-cmd/OpenBrowser';
    if (!Array.isArray(data.searches)) data.searches = [];
    if (!data.settings.plugins || typeof data.settings.plugins !== 'object') {
      data.settings.plugins = { adblock: true };
    }
    if (!data.settings.sidebar || typeof data.settings.sidebar !== 'object') {
      data.settings.sidebar = { enabled: true, side: 'left', custom: [] };
    }
    if (!Array.isArray(data.settings.sidebar.custom)) data.settings.sidebar.custom = [];
    data.settings.ai.enabled = sanitizeAiEnabled(data.settings.ai.enabled);
    data.settings.ai.custom = sanitizeAiCustom(data.settings.ai.custom);
    const aiAvailable = [...data.settings.ai.enabled, ...data.settings.ai.custom.map((item) => item.id)];
    if (!aiAvailable.length) {
      data.settings.ai.enabled = AI_DEFAULT_ENABLED.slice();
      aiAvailable.push(...AI_DEFAULT_ENABLED);
    }
    if (!aiAvailable.includes(data.settings.ai.provider)) {
      data.settings.ai.provider = aiAvailable[0];
    }
    return data;
  }

  save() {
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.file);
    } catch (error) {
      console.error('[store] не удалось сохранить данные:', error);
    }
  }

  /* ---------- шифрование ---------- */

  encrypt(text) {
    const value = String(text ?? '');
    if (!value) return '';
    try {
      if (safeStorage.isEncryptionAvailable()) {
        return `v1:${safeStorage.encryptString(value).toString('base64')}`;
      }
    } catch (error) {
      console.warn('[store] safeStorage недоступен:', error.message);
    }
    return `p:${Buffer.from(value, 'utf8').toString('base64')}`;
  }

  decrypt(payload) {
    if (!payload) return '';
    try {
      if (payload.startsWith('v1:')) {
        return safeStorage.decryptString(Buffer.from(payload.slice(3), 'base64'));
      }
      if (payload.startsWith('p:')) {
        return Buffer.from(payload.slice(2), 'base64').toString('utf8');
      }
    } catch (error) {
      console.warn('[store] не удалось расшифровать:', error.message);
    }
    return '';
  }

  /* ---------- общее ---------- */

  snapshot() {
    return {
      profile: this.data.profile,
      settings: this.data.settings,
      history: this.data.history.slice(0, 500),
      searches: this.data.searches.slice(0, 40),
      passwords: this.data.passwords.map((p) => ({
        id: p.id,
        site: p.site,
        login: p.login,
        createdAt: p.createdAt,
        hasSecret: Boolean(p.secret)
      })),
      ai: {
        hasKey: Object.fromEntries(
          Object.entries(this.data.aiKeys).map(([provider, value]) => [provider, Boolean(value)])
        )
      }
    };
  }

  setProfile(patch = {}) {
    const name =
      patch.name !== undefined
        ? String(patch.name).trim().slice(0, 48)
        : this.data.profile.name;
    this.data.profile = {
      ...this.data.profile,
      name,
      createdAt: this.data.profile.createdAt || new Date().toISOString(),
      lastLogin: new Date().toISOString()
    };
    if (patch.email !== undefined) {
      const email = cleanEmail(patch.email);
      const same = email && email.toLowerCase() === String(this.data.profile.email || '').toLowerCase();
      this.data.profile.email = email;
      if (!same) {
        this.data.profile.emailVerified = false;
        this.data.profile.emailVerifiedAt = null;
      }
    }
    this.save();
    return this.data.profile;
  }

  verifyEmail(email) {
    const clean = cleanEmail(email);
    if (!clean) throw new Error('Некорректный адрес почты');
    this.data.profile = {
      ...this.data.profile,
      email: clean,
      emailVerified: true,
      emailVerifiedAt: new Date().toISOString()
    };
    this.save();
    return this.data.profile;
  }

  clearEmail() {
    this.data.profile = {
      ...this.data.profile,
      email: '',
      emailVerified: false,
      emailVerifiedAt: null
    };
    this.save();
    return this.data.profile;
  }

  patchSettings(patch = {}) {
    const allowed = [
      'engine', 'theme', 'wallpaper', 'snow', 'designCollapsed', 'accent', 'radius', 'textScale', 'glow', 'grain',
      'animations', 'autoFill', 'memorySaver', 'blockTrackers', 'httpsOnly',
      'blockThirdPartyCookies', 'shortcuts', 'language', 'updateRepo', 'autoUpdateDownload',
      'plugins', 'sidebar'
    ];
    const next = {};
    for (const key of allowed) {
      if (key in patch) next[key] = patch[key];
    }
    if (Array.isArray(next.shortcuts)) {
      next.shortcuts = next.shortcuts
        .filter((item) => item && typeof item.url === 'string')
        .slice(0, 40)
        .map((item) => ({
          url: String(item.url).slice(0, 2048),
          title: String(item.title || '').slice(0, 80),
          icon: String(item.icon || '').slice(0, 300000)
        }));
    }
    if (next.theme !== undefined && !THEMES.includes(next.theme)) next.theme = 'system';
    if (next.wallpaper !== undefined) {
      const wallpaper = String(next.wallpaper || 'auto').trim().slice(0, 32);
      next.wallpaper = WALLPAPER_CHOICES.includes(wallpaper) ? wallpaper : 'auto';
    }
    if (next.snow !== undefined) next.snow = next.snow !== false && next.snow !== 'false';
    if (next.designCollapsed !== undefined) next.designCollapsed = next.designCollapsed === true || next.designCollapsed === 'true';
    if (next.plugins !== undefined) {
      next.plugins = {
        adblock: patch.plugins?.adblock !== false
      };
    }
    if (next.sidebar !== undefined) {
      const currentSidebar = this.data.settings.sidebar || {};
      const source = patch.sidebar && typeof patch.sidebar === 'object' ? patch.sidebar : {};
      const custom = Array.isArray(source.custom)
        ? source.custom
            .filter((item) => item && typeof item.url === 'string')
            .slice(0, 20)
            .map((item) => ({
              title: String(item.title || '').slice(0, 60),
              url: String(item.url).slice(0, 2048)
            }))
        : Array.isArray(currentSidebar.custom)
          ? currentSidebar.custom
          : [];
      next.sidebar = {
        enabled: source.enabled !== undefined ? Boolean(source.enabled) : currentSidebar.enabled !== false,
        side: (source.side ?? currentSidebar.side) === 'right' ? 'right' : 'left',
        custom
      };
    }
    if (patch.ai && typeof patch.ai === 'object') {
      const current = this.data.settings.ai || {};
      const enabled = sanitizeAiEnabled(patch.ai.enabled ?? current.enabled);
      const custom = sanitizeAiCustom(patch.ai.custom ?? current.custom);
      const available = [...enabled, ...custom.map((item) => item.id)];
      if (!available.length) {
        enabled.push(...AI_DEFAULT_ENABLED);
        available.push(...AI_DEFAULT_ENABLED);
      }
      let provider = String(patch.ai.provider ?? current.provider ?? '');
      if (!available.includes(provider)) provider = available[0];
      next.ai = {
        provider,
        model: String(patch.ai.model ?? current.model ?? ''),
        endpoint: String(patch.ai.endpoint ?? current.endpoint ?? ''),
        width: Math.min(560, Math.max(320, Number(patch.ai.width ?? current.width) || 400)),
        side: (patch.ai.side ?? current.side) === 'left' ? 'left' : 'right',
        opacity: Math.min(100, Math.max(70, Number(patch.ai.opacity ?? current.opacity) || 100)),
        compact: Boolean(patch.ai.compact ?? current.compact),
        enabled,
        custom
      };
    }
    this.data.settings = { ...this.data.settings, ...next };
    this.save();
    return this.data.settings;
  }

  /* ---------- история ---------- */

  addHistory(entry = {}) {
    const url = String(entry.url || '');
    if (!/^https?:/i.test(url)) return;
    const title = String(entry.title || '').slice(0, 300);
    const last = this.data.history[0];
    if (last && last.url === url && Date.now() - last.ts < 15000) {
      if (title && title !== last.title) {
        last.title = title;
        this.save();
      }
      return this.data.history;
    }
    this.data.history.unshift({
      id: uid('h'),
      url,
      title: title || url,
      ts: Date.now()
    });
    if (this.data.history.length > 800) this.data.history.length = 800;
    this.save();
    return this.data.history;
  }

  deleteHistory(id) {
    this.data.history = this.data.history.filter((item) => item.id !== id);
    this.save();
    return this.data.history;
  }

  clearHistory(range = 'all') {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    let cutoff = 0;
    if (range === 'minute') cutoff = now - 60 * 1000;
    else if (range === 'hour') cutoff = now - 60 * 60 * 1000;
    else if (range === 'today') {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      cutoff = start.getTime();
    } else if (range === 'week') cutoff = now - 7 * day;
    else if (range === 'month') cutoff = now - 30 * day;
    else if (range === 'year') cutoff = now - 365 * day;
    if (cutoff > 0) {
      this.data.history = this.data.history.filter((item) => Number(item.ts) < cutoff);
      this.data.searches = this.data.searches.filter((item) => Number(item.ts) < cutoff);
    } else {
      this.data.history = [];
      this.data.searches = [];
    }
    this.save();
    return { history: this.data.history, searches: this.data.searches, range };
  }

  addSearch(query) {
    const q = String(query || '').trim().slice(0, 300);
    if (!q) return this.data.searches;
    this.data.searches = this.data.searches.filter(
      (item) => String(item.q || '').toLowerCase() !== q.toLowerCase()
    );
    this.data.searches.unshift({ q, ts: Date.now() });
    if (this.data.searches.length > 40) this.data.searches.length = 40;
    this.save();
    return this.data.searches;
  }

  clearSearches() {
    this.data.searches = [];
    this.save();
    return [];
  }

  /* ---------- пароли ---------- */

  addPassword({ site, login, password } = {}) {
    const host = this.normalizeSite(site);
    if (!host) throw new Error('Укажите сайт');
    const secret = this.encrypt(String(password || ''));
    const existing = this.data.passwords.findIndex(
      (item) => item.site === host && item.login === String(login || '')
    );
    const record = {
      id: existing >= 0 ? this.data.passwords[existing].id : uid('p'),
      site: host,
      login: String(login || '').slice(0, 200),
      secret,
      createdAt: new Date().toISOString()
    };
    if (existing >= 0) this.data.passwords[existing] = record;
    else this.data.passwords.unshift(record);
    this.save();
    return record.id;
  }

  deletePassword(id) {
    this.data.passwords = this.data.passwords.filter((item) => item.id !== id);
    this.save();
    return true;
  }

  revealPassword(id) {
    const item = this.data.passwords.find((p) => p.id === id);
    return item ? this.decrypt(item.secret) : '';
  }

  normalizeSite(site) {
    let value = String(site || '').trim().toLowerCase();
    if (!value) return '';
    try {
      const url = value.includes('://') ? new URL(value) : new URL(`https://${value}`);
      return url.hostname.replace(/^www\./, '');
    } catch {
      return value.replace(/^www\./, '').replace(/\/.*$/, '');
    }
  }

  credentialsFor(url) {
    let host = '';
    try {
      host = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
    const match = this.data.passwords.find(
      (item) => item.site === host || item.site === `www.${host}`
    );
    if (!match) return null;
    return { login: match.login, password: this.decrypt(match.secret) };
  }

  /* ---------- ИИ ---------- */

  setAiKey(provider, key) {
    if (!provider) throw new Error('Не выбран провайдер');
    const value = String(key || '').trim();
    if (!value) delete this.data.aiKeys[provider];
    else this.data.aiKeys[provider] = this.encrypt(value);
    this.save();
    return true;
  }

  getAiKey(provider) {
    return this.decrypt(this.data.aiKeys[provider]);
  }
}

module.exports = { Store, DEFAULTS, LANGUAGES };
