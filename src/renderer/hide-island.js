(() => {
  const HIDE_STYLE_ID = 'open-browser-hide-media-island-style';

  // Добавляем жёсткие стили на случай, если элемент перерисовывается
  const style = document.createElement('style');
  style.id = HIDE_STYLE_ID;
  style.textContent = `
    [data-hide-media-island="true"] {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
      width: 0 !important;
      height: 0 !important;
      overflow: hidden !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  function isMediaIslandElement(el) {
    if (!el || el === document.body || el === document.documentElement) return false;

    const idAndClass = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`.toLowerCase();
    if (
      idAndClass.includes('media-island') ||
      idAndClass.includes('media_island') ||
      idAndClass.includes('media-bar') ||
      idAndClass.includes('now-playing')
    ) {
      return true;
    }

    const rect = el.getBoundingClientRect();
    const text = (el.innerText || '').trim();
    const hasDuration = /\b\d{1,2}:\d{2}\s*\/\s*\d{1,2}:\d{2}\b/.test(text);
    const hasSiteAndButtons =
      text.includes('youtube.com') &&
      el.querySelectorAll('button, svg').length >= 3;

    const isBarSize = rect.width > 180 && rect.height > 20 && rect.height < 140;
    return isBarSize && (hasDuration || hasSiteAndButtons);
  }

  function sweepMediaIsland() {
    const candidates = document.querySelectorAll('div, section, aside, header, footer');
    for (const el of candidates) {
      if (isMediaIslandElement(el)) {
        el.setAttribute('data-hide-media-island', 'true');
        el.remove();
      }
    }
  }

  sweepMediaIsland();

  const observer = new MutationObserver(() => {
    sweepMediaIsland();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  // Страховка: повторная проверка каждые 500 мс на случай отложенного рендера
  setInterval(sweepMediaIsland, 500);
})();