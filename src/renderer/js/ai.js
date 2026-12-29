/* ============================================================
   Open Browser — ИИ-панель
   Никаких ключей: открываются обычные сайты нейросетей.
   Набор сервисов настраивается: встроенные ИИ и свои ссылки.
   ============================================================ */

window.CBAI = (() => {
  const BUILTIN = {
    gemini: { label: 'Gemini', url: 'https://gemini.google.com/app' },
    chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/' },
    deepseek: { label: 'DeepSeek', url: 'https://chat.deepseek.com/' },
    claude: { label: 'Claude', url: 'https://claude.ai/new' },
    grok: { label: 'Grok', url: 'https://grok.com/' },
    copilot: { label: 'Copilot', url: 'https://copilot.microsoft.com/' },
    perplexity: { label: 'Perplexity', url: 'https://www.perplexity.ai/' },
    qwen: { label: 'Qwen', url: 'https://chat.qwen.ai/' },
    mistral: { label: 'Le Chat', url: 'https://chat.mistral.ai/chat' },
    kimi: { label: 'Kimi', url: 'https://www.kimi.com/' },
    meta: { label: 'Meta AI', url: 'https://www.meta.ai/' },
    gigachat: { label: 'GigaChat', url: 'https://giga.chat/' }
  };
  const DEFAULT_ENABLED = ['gemini', 'chatgpt', 'deepseek', 'claude'];

  const esc = (text) =>
    String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  let frame = null;
  let dock = null;
  let label = null;
  let switchEl = null;
  let current = 'gemini';
  let loaded = false;
  let loadedId = '';
  let handlers = {};

  /* видимые сервисы: id -> { label, url, custom } */
  let catalog = {};
  /* порядок кнопок в переключателе */
  let order = [];
  /* выбранные встроенные ИИ и свои нейросети (из настроек) */
  let enabled = DEFAULT_ENABLED.slice();
  let custom = [];

  function rebuild() {
    catalog = {};
    for (const [id, item] of Object.entries(BUILTIN)) {
      catalog[id] = { label: item.label, url: item.url, custom: false };
    }
    const visible = [];
    for (const id of enabled) {
      if (catalog[id] && !catalog[id].custom) visible.push(id);
    }
    for (const item of custom) {
      if (!item || !item.id || !item.url) continue;
      if (catalog[item.id]) continue;
      const host = (() => {
        try {
          return new URL(item.url).hostname.replace(/^www\./, '');
        } catch {
          return '';
        }
      })();
      catalog[item.id] = {
        label: String(item.label || host || 'ИИ'),
        url: String(item.url),
        custom: true
      };
      visible.push(item.id);
    }
    if (!visible.length) {
      /* без нейросети панель бессмысленна — возвращаем набор по умолчанию */
      enabled = DEFAULT_ENABLED.slice();
      custom = [];
      return rebuild();
    }
    order = visible;
    if (!order.includes(current)) current = order[0];
    return order;
  }

  function render() {
    if (switchEl) {
      const buttons = order
        .map((id) => {
          const item = catalog[id];
          if (!item) return '';
          return (
            `<button type="button" data-provider="${esc(id)}" data-no-i18n title="${esc(item.label)}"` +
            ` class="${id === current ? 'active' : ''}">${esc(item.label)}</button>`
          );
        })
        .join('');
      switchEl.innerHTML =
        buttons +
        `<button type="button" class="ai-add" id="aiAdd" data-no-i18n title="Выбрать нейросеть" aria-label="Выбрать нейросеть">` +
        `<svg><use href="#i-plus" /></svg></button>`;
    }
    if (label) label.textContent = catalog[current]?.label || 'ИИ';
  }

  function load(force = false) {
    if (!frame) return;
    const item = catalog[current] || catalog[order[0]] || BUILTIN.gemini;
    if (!item) return;
    if (!loaded || force) {
      loaded = true;
      loadedId = current;
      try {
        frame.setAttribute('src', item.url);
      } catch {
        /* ignore */
      }
    }
  }

  function setProvider(provider, notify = false) {
    if (!catalog[provider]) provider = order[0] || 'gemini';
    const changed = provider !== current;
    current = provider;
    render();
    if (loaded && (changed || loadedId !== current)) load(true);
    if (notify && handlers.onProvider) handlers.onProvider(provider);
  }

  /* Применить настройки: какие встроенные ИИ включены и какие свои добавлены. */
  function configure(ai = {}) {
    const source = ai && typeof ai === 'object' ? ai : {};
    enabled = Array.isArray(source.enabled)
      ? source.enabled.filter((id) => Boolean(BUILTIN[id]))
      : DEFAULT_ENABLED.slice();
    custom = Array.isArray(source.custom)
      ? source.custom
          .filter((item) => item && item.id && item.url)
          .map((item) => ({ id: String(item.id), label: String(item.label || ''), url: String(item.url) }))
      : [];
    rebuild();
    if (source.provider && catalog[source.provider]) current = String(source.provider);
    else if (!order.includes(current)) current = order[0] || 'gemini';
    if (dock) {
      render();
      if (loaded && loadedId !== current) load(true);
    }
    return { current, list: list() };
  }

  function list() {
    return order.map((id) => ({ id, label: catalog[id].label, url: catalog[id].url, custom: catalog[id].custom }));
  }

  function getCatalog() {
    return Object.entries(BUILTIN).map(([id, item]) => ({ id, label: item.label, url: item.url }));
  }

  function open() {
    if (!dock) return;
    load();
    dock.classList.add('open');
    dock.setAttribute('aria-hidden', 'false');
    document.body.classList.add('ai-open');
  }

  function close() {
    if (!dock) return;
    dock.classList.remove('open');
    dock.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('ai-open');
  }

  function toggle() {
    if (!dock) return;
    if (dock.classList.contains('open')) close();
    else open();
  }

  function init(options = {}) {
    handlers = options;
    frame = document.getElementById('aiFrame');
    dock = document.getElementById('aiDock');
    label = document.getElementById('aiProviderLabel');
    switchEl = document.getElementById('aiSwitch');

    const closeBtn = document.getElementById('aiClose');
    if (closeBtn) closeBtn.addEventListener('click', close);

    const settingsBtn = document.getElementById('aiSettings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        if (handlers.openSettings) handlers.openSettings();
      });
    }

    if (switchEl) {
      switchEl.addEventListener('click', (event) => {
        const add = event.target.closest('#aiAdd');
        if (add) {
          if (handlers.openChooser) handlers.openChooser();
          else if (handlers.openSettings) handlers.openSettings();
          return;
        }
        const button = event.target.closest('[data-provider]');
        if (!button || !catalog[button.dataset.provider]) return;
        setProvider(button.dataset.provider, true);
        if (handlers.toast) {
          handlers.toast({ kind: 'info', text: `ИИ: ${catalog[current].label}` });
        }
      });
    }

    if (frame) {
      frame.addEventListener('did-fail-load', (event) => {
        if (event && event.errorCode === -3) return;
        if (handlers.toast && dock && dock.classList.contains('open')) {
          handlers.toast({ kind: 'warn', text: 'Сервис не открылся', sub: 'Проверьте подключение к интернету' });
        }
      });
    }

    configure(options.ai || { provider: options.provider || 'gemini' });
  }

  return {
    init,
    setProvider,
    configure,
    list,
    getCatalog,
    open,
    close,
    toggle,
    DEFAULT_ENABLED,
    PROVIDERS: BUILTIN,
    get provider() {
      return current;
    }
  };
})();
