/* ============================================================
   Open Browser — ИИ-панель
   Никаких ключей: открываются обычные сайты Gemini, ChatGPT и DeepSeek.
   Провайдер переключается одной кнопкой, вход сохраняется в разделе.
   ============================================================ */

window.CBAI = (() => {
  const PROVIDERS = {
    gemini: { label: 'Gemini', url: 'https://gemini.google.com/app' },
    chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/' },
    deepseek: { label: 'DeepSeek', url: 'https://chat.deepseek.com/' },
    claude: { label: 'Claude', url: 'https://claude.ai/new' }
  };

  let frame = null;
  let dock = null;
  let label = null;
  let current = 'gemini';
  let loaded = false;
  let handlers = {};

  function render() {
    if (!dock) return;
    dock.querySelectorAll('#aiSwitch [data-provider]').forEach((button) => {
      button.classList.toggle('active', button.dataset.provider === current);
    });
    if (label) label.textContent = PROVIDERS[current]?.label || 'ИИ';
  }

  function load(force = false) {
    if (!frame) return;
    const item = PROVIDERS[current] || PROVIDERS.gemini;
    if (!loaded || force) {
      loaded = true;
      try {
        frame.setAttribute('src', item.url);
      } catch {
        /* ignore */
      }
    }
  }

  function setProvider(provider, notify = false) {
    if (!PROVIDERS[provider]) provider = 'gemini';
    current = provider;
    render();
    if (loaded) load(true);
    if (notify && handlers.onProvider) handlers.onProvider(provider);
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

    const closeBtn = document.getElementById('aiClose');
    if (closeBtn) closeBtn.addEventListener('click', close);

    const settingsBtn = document.getElementById('aiSettings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        if (handlers.openSettings) handlers.openSettings();
      });
    }

    if (dock) {
      dock.querySelectorAll('#aiSwitch [data-provider]').forEach((button) => {
        button.addEventListener('click', () => {
          setProvider(button.dataset.provider, true);
          load();
          if (handlers.toast) {
            handlers.toast({ kind: 'info', text: `ИИ: ${PROVIDERS[current].label}` });
          }
        });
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

    setProvider(options.provider || 'gemini');
    render();
  }

  return { init, setProvider, open, close, toggle, PROVIDERS };
})();
