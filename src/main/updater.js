'use strict';

/**
 * Фоновый автоапдейтер Open Browser.
 * Раз в 90 минут проверяет последний релиз на GitHub, скачивает ZIP-архив
 * и сообщает интерфейсу. Никаких сторонних библиотек.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const CHECK_INTERVAL = 90 * 60 * 1000;
const DEFAULT_REPO = 'viptopchick123-cmd/OpenBrowser';
const USER_AGENT = 'OpenBrowser-Updater/1.0';

function normalizeRepo(value) {
  return String(value || '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
}

function versionParts(value) {
  return String(value || '')
    .replace(/^v/i, '')
    .split(/[.\-+]/)
    .map((part) => parseInt(part, 10) || 0);
}

function isNewer(candidate, current) {
  const a = versionParts(candidate);
  const b = versionParts(current);
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    const left = a[i] || 0;
    const right = b[i] || 0;
    if (left > right) return true;
    if (left < right) return false;
  }
  return false;
}

function requestJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/vnd.github+json'
        },
        timeout: 20000
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          requestJson(res.headers.location).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`GitHub ответил ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (error) {
            reject(error);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Истекло время ожидания')));
    req.on('error', reject);
  });
}

class Updater {
  constructor(app, store) {
    this.app = app;
    this.store = store;
    this.timer = null;
    this.checking = false;
    this.downloading = false;
    this.last = null;
    this.emit = null;
  }

  get repo() {
    return normalizeRepo(this.store?.data?.settings?.updateRepo || DEFAULT_REPO);
  }

  get currentVersion() {
    try {
      return this.app.getVersion() || '1.0.0';
    } catch {
      return '1.0.0';
    }
  }

  get updateDir() {
    return path.join(this.app.getPath('userData'), 'updates');
  }

  start(send) {
    this.emit = send;
    if (this.timer) return;
    setTimeout(() => this.check(false), 7000);
    this.timer = setInterval(() => this.check(false), CHECK_INTERVAL);
    if (this.timer.unref) this.timer.unref();
  }

  notify(channel, payload) {
    if (typeof this.emit === 'function') this.emit(channel, payload);
  }

  async check(manual) {
    if (this.checking || this.downloading) return this.last;
    this.checking = true;
    try {
      if (!this.repo || !this.repo.includes('/')) {
        throw new Error('Не указан репозиторий обновлений');
      }
      const release = await requestJson(`https://api.github.com/repos/${this.repo}/releases/latest`);
      const version = String(release.tag_name || release.name || '').replace(/^v/i, '');
      if (!version) throw new Error('В релизе нет номера версии');
      this.last = { version, repo: this.repo, checkedAt: Date.now() };
      if (!isNewer(version, this.currentVersion)) {
        if (manual) {
          this.notify('update:none', { version: this.currentVersion, repo: this.repo });
        }
        return this.last;
      }
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const asset =
        assets.find((item) => /\.zip$/i.test(item.name || '') && /app|browser|update/i.test(item.name || '')) ||
        assets.find((item) => /\.zip$/i.test(item.name || ''));
      if (!asset) throw new Error('В релизе нет ZIP-архива');
      this.notify('update:available', {
        version,
        current: this.currentVersion,
        notes: String(release.body || '').slice(0, 4000),
        asset: { name: asset.name, url: asset.browser_download_url, size: asset.size }
      });
      if (this.store?.data?.settings?.autoUpdateDownload !== false) {
        await this.download({ version, asset });
      }
      return this.last;
    } catch (error) {
      this.last = { error: String(error.message || error), checkedAt: Date.now() };
      if (manual) this.notify('update:error', { message: this.last.error });
      return this.last;
    } finally {
      this.checking = false;
    }
  }

  download(payload) {
    if (this.downloading) return Promise.resolve(null);
    const asset = payload?.asset;
    const version = payload?.version;
    if (!asset || !asset.url) return Promise.resolve(null);
    this.downloading = true;
    fs.mkdirSync(this.updateDir, { recursive: true });
    const filename = String(asset.name || `OpenBrowser-${version}.zip`).replace(/[\\/:*?"<>|]/g, '_');
    const target = path.join(this.updateDir, filename);

    return new Promise((resolve) => {
      const follow = (url, redirects = 0) => {
        if (redirects > 5) {
          this.downloading = false;
          this.notify('update:error', { message: 'Слишком много перенаправлений' });
          resolve(null);
          return;
        }
        https
          .get(url, { headers: { 'User-Agent': USER_AGENT }, timeout: 30000 }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
              res.resume();
              follow(res.headers.location, redirects + 1);
              return;
            }
            if (res.statusCode !== 200) {
              res.resume();
              this.downloading = false;
              this.notify('update:error', { message: `Не удалось скачать архив: ${res.statusCode}` });
              resolve(null);
              return;
            }
            const total = Number(res.headers['content-length']) || Number(asset.size) || 0;
            let received = 0;
            let lastPercent = -1;
            const file = fs.createWriteStream(target);
            res.on('data', (chunk) => {
              received += chunk.length;
              if (!total) return;
              const percent = Math.round((received / total) * 100);
              if (percent !== lastPercent && percent % 5 === 0) {
                lastPercent = percent;
                this.notify('update:progress', { version, percent, received, total });
              }
            });
            res.pipe(file);
            file.on('finish', () => {
              file.close(() => {
                this.downloading = false;
                this.notify('update:downloaded', { version, path: target, filename });
                resolve({ path: target, version });
              });
            });
            file.on('error', (error) => {
              this.downloading = false;
              this.notify('update:error', { message: String(error.message || error) });
              resolve(null);
            });
          })
          .on('timeout', function onTimeout() {
            this.destroy(new Error('Истекло время ожидания'));
          })
          .on('error', (error) => {
            this.downloading = false;
            this.notify('update:error', { message: String(error.message || error) });
            resolve(null);
          });
      };
      follow(asset.url);
    });
  }
}

module.exports = { Updater, isNewer, normalizeRepo, CHECK_INTERVAL };
