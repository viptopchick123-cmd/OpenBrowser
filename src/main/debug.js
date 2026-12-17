'use strict';

/**
 * Тестовый прогон интерфейса (включается только переменной окружения CB_DEBUG=1).
 * Делает скриншоты и проверяет ключевые сценарии.
 */

const fs = require('fs');
const path = require('path');

async function run(win) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const js = (code) => win.webContents.executeJavaScript(code);
  const shot = async (name) => {
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(process.cwd(), name), image.toPNG());
    console.log(`[smoke] скриншот ${name}`);
  };

  win.setIgnoreMouseEvents(true);
  win.webContents.on('console-message', (event) => {
    const level = event?.level ?? '?';
    const message = event?.message ?? '';
    if (level === 'error' || level === 'warning' || level === 3 || level === 2) {
      console.log(`[ui:${level}] ${message}`);
    }
  });

  await wait(1400);

  try {
    // экран входа
    await js(`(() => {
      const login = document.getElementById('login');
      login.style.visibility = 'visible';
      login.classList.remove('hide');
      document.getElementById('loginName').value = 'Алекс';
      return true;
    })()`);
    await wait(450);
    await shot('smoke-login.png');

    await js(`document.getElementById('loginForm').requestSubmit()`);
    await wait(1700);
    console.log('[smoke] home', JSON.stringify(await js(`({
      tabs: document.querySelectorAll('.tab').length,
      hi: document.getElementById('ntHi').textContent,
      title: document.getElementById('ntTitle').textContent
    })`)));
    await shot('smoke-home.png');

    // меню
    await js(`document.getElementById('btnMenu').click()`);
    await wait(500);
    await shot('smoke-menu.png');
    await js(`document.getElementById('btnMenu').click()`);
    await wait(300);

    // ИИ
    await js(`document.getElementById('btnAi').click()`);
    await wait(900);
    await shot('smoke-ai.png');

    // настройки
    await js(`(() => {
      document.getElementById('aiClose').click();
      document.getElementById('btnMenu').click();
      document.querySelector('[data-open="settings"]')?.click();
    })()`);
    await wait(700);
    await shot('smoke-settings.png');
    await js(`document.querySelector('[data-modal-close]')?.click()`);
    await wait(300);

    // пароли
    await js(`(() => {
      document.getElementById('btnMenu').click();
      document.querySelector('[data-open="passwords"]')?.click();
    })()`);
    await wait(500);
    await js(`(() => {
      document.getElementById('pSite').value = 'example.com';
      document.getElementById('pLogin').value = 'alex@example.com';
      document.getElementById('pPass').value = 'SuperSecret123';
      document.getElementById('passForm').requestSubmit();
      return true;
    })()`);
    await wait(800);
    await shot('smoke-passwords.png');
    console.log('[smoke] пароли', JSON.stringify(await js(`({
      rows: document.querySelectorAll('.prow').length,
      preview: document.querySelector('.prow .plogin')?.textContent || ''
    })`)));
    await js(`document.querySelector('[data-reveal]')?.click()`);
    await wait(600);
    console.log('[smoke] после показа', JSON.stringify(await js(`document.querySelector('.prow .plogin')?.textContent || ''`)));
    await js(`document.querySelector('[data-modal-close]')?.click()`);
    await wait(300);

    // обычная вкладка + поиск
    await js(`document.querySelectorAll('.tab')[0]?.click()`);
    await wait(400);
    await js(`(() => {
      const input = document.getElementById('ntInput');
      input.value = 'Как скачать гта';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await wait(500);
    console.log('[smoke] подсказки', JSON.stringify(await js(`({
      v: document.getElementById('ntInput').value,
      hidden: document.getElementById('ntSuggest').hidden,
      items: document.querySelectorAll('#ntSuggest .sugg').length,
      chips: getComputedStyle(document.getElementById('ntChips')).opacity,
      focus: document.activeElement?.id || document.activeElement?.tagName
    })`)));
    await shot('smoke-suggest.png');
    await js(`document.getElementById('ntForm').requestSubmit()`);
    await wait(9000);
    console.log('[smoke] поиск', JSON.stringify(await js(`({
      address: document.getElementById('address').value,
      title: document.querySelector('.tab.active .tab-title')?.textContent,
      error: !document.getElementById('errorLayer').hidden,
      isLoading: document.querySelector('webview')?.isLoading() ?? null
    })`)));
    await shot('smoke-search.png');

    // PiP без видео
    await js(`document.getElementById('btnPip').click()`);
    await wait(900);
    console.log('[smoke] pip', JSON.stringify(await js(`document.querySelector('.toast .ttext')?.textContent || ''`)));

    // ошибка загрузки
    await js(`(() => {
      const input = document.getElementById('address');
      input.focus();
      input.value = 'https://definitely-not-a-real-site-9x8y7z.com';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return true;
    })()`);
    await wait(5000);
    console.log('[smoke] ошибка', JSON.stringify(await js(`({
      visible: !document.getElementById('errorLayer').hidden,
      code: document.getElementById('errCode').textContent,
      title: document.getElementById('errTitle').textContent,
      url: document.getElementById('errUrl').textContent
    })`)));
    await shot('smoke-error.png');

    // PiP на локальной странице с видео
    const pipPage = path.join(process.cwd(), 'pip-test.html');
    fs.writeFileSync(
      pipPage,
      '<!doctype html><meta charset="utf-8"><title>PiP test</title>' +
        '<body style="margin:0;background:#111;display:grid;place-items:center;height:100vh">' +
        '<video id="v" src="https://www.w3schools.com/html/mov_bbb.mp4" autoplay muted loop playsinline controls style="width:70%;border-radius:12px"></video>'
    );
    await js(`(() => {
      const input = document.getElementById('address');
      input.focus();
      input.value = ${JSON.stringify('file:///' + pipPage.replace(/\\/g, '/'))};
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return true;
    })()`);
    await wait(7000);
    console.log('[smoke] видео', JSON.stringify(await js(`(() => {
      const wv = document.querySelector('webview');
      return { url: wv?.getURL?.() || '', loading: wv?.isLoading?.() ?? null };
    })()`)));
    await js(`document.getElementById('btnPip').click()`);
    await wait(1800);
    console.log('[smoke] piP', JSON.stringify(await js(`[...document.querySelectorAll('.toast .ttext')].map(el => el.textContent)`)));
    await shot('smoke-pip.png');

    // история
    const before = await js(`document.getElementById('menuHistoryCount').textContent`);
    await js(`(() => {
      document.getElementById('btnMenu').click();
      document.querySelector('[data-open="history"]')?.click();
    })()`);
    await wait(600);
    console.log('[smoke] история', JSON.stringify(await js(`({
      rows: document.querySelectorAll('.hrow').length,
      day: document.querySelector('.list-day')?.textContent || '',
      first: document.querySelector('.hrow .htitle')?.textContent || ''
    })`)));
    await shot('smoke-history.png');
    console.log('[smoke] слои', JSON.stringify(await js(`(() => {
      const back = document.querySelector('.modal-backdrop');
      const modal = document.querySelector('.modal');
      const err = document.getElementById('errorLayer');
      const at = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return {
        atCenter: at ? (at.className || at.id || at.tagName) : null,
        backdropZ: back ? getComputedStyle(back).zIndex : null,
        errZ: getComputedStyle(err).zIndex,
        errHidden: err.hidden,
        modalBg: modal ? getComputedStyle(modal).backgroundColor : null,
        errBg: getComputedStyle(err).backgroundColor
      };
    })()`)));
    await js(`document.querySelector('[data-modal-close]')?.click()`);
    await wait(300);

    // инкогнито
    await js(`(() => {
      document.getElementById('btnMenu').click();
      document.getElementById('incognitoToggle').click();
    })()`);
    await wait(900);
    await js(`(() => {
      document.getElementById('ntInput').value = 'example.com';
      document.getElementById('ntForm').requestSubmit();
      return true;
    })()`);
    await wait(4500);
    const after = await js(`document.getElementById('menuHistoryCount').textContent`);
    console.log('[smoke] инкогнито', JSON.stringify(await js(`({
      note: document.getElementById('incogNoteText').textContent,
      noteVisible: !document.getElementById('incogNote').hidden,
      chip: !document.getElementById('modeChip').hidden,
      address: document.getElementById('address').value
    })`)), 'история до/после:', before, after);
    await shot('smoke-incognito.png');

    // выключение инкогнито
    await js(`(() => {
      document.getElementById('btnMenu').click();
      document.getElementById('incognitoToggle').click();
    })()`);
    await wait(1000);
    console.log('[smoke] инкогнито off', JSON.stringify(await js(`({
      tabs: document.querySelectorAll('.tab').length,
      incognitoTabs: document.querySelectorAll('.tab-favicon.incognito').length,
      chip: !document.getElementById('modeChip').hidden,
      note: !document.getElementById('incogNote').hidden,
      bodyIncognito: document.body.classList.contains('incognito')
    })`)));
    await shot('smoke-incognito-off.png');
  } catch (error) {
    console.log('[smoke] ошибка', error.message);
  }

  console.log('[ui] тестовый запуск завершён');
  require('electron').app.quit();
}

module.exports = { run };
