/* ============================================================
   Open Browser — маленький markdown-рендер
   Без внешних библиотек. HTML экранируется, ссылки только http(s).
   ============================================================ */

window.CBMarkdown = (() => {
  const ESC = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, (ch) => ESC[ch]);
  }

  function safeHref(url) {
    return /^(https?:\/\/|mailto:)/i.test(url) ? url : '';
  }

  function inline(text) {
    let out = escapeHtml(text);

    // код `...`
    out = out.replace(/`([^`\n]+)`/g, (_m, code) => `<code>${code}</code>`);

    // markdown-ссылки
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (m, label, url) => {
      const href = safeHref(url);
      return href ? `<a data-href="${href}">${label}</a>` : m;
    });

    // жирный / курсив / зачёркнутый
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');

    // «голые» ссылки
    out = out.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (m, pre, url) => {
      const clean = url.replace(/[.,;:!?]+$/, '');
      const tail = url.slice(clean.length);
      const href = safeHref(clean);
      return href ? `${pre}<a data-href="${href}">${clean}</a>${tail}` : m;
    });

    return out;
  }

  function render(source) {
    const text = String(source ?? '').replace(/\r\n?/g, '\n');
    const codeBlocks = [];

    // вырезаем блоки кода, чтобы не форматировать их содержимое
    const cleaned = text.replace(/```([\w+#.-]*)\n([\s\S]*?)(?:```|$)/g, (_m, lang, code) => {
      const index = codeBlocks.length;
      codeBlocks.push({ lang: (lang || 'code').toLowerCase(), code: code.replace(/\n$/, '') });
      return `\u0000CODE${index}\u0000`;
    });

    const lines = cleaned.split('\n');
    const html = [];
    let i = 0;

    const isBlockStart = (line) =>
      /^\s*$/.test(line) ||
      /^#{1,4}\s+/.test(line) ||
      /^\s*[-*]\s+/.test(line) ||
      /^\s*\d+[.)]\s+/.test(line) ||
      /^>\s?/.test(line) ||
      /^(-{3,}|\*{3,}|_{3,})$/.test(line) ||
      /^\u0000CODE\d+\u0000$/.test(line);

    while (i < lines.length) {
      const line = lines[i];

      if (/^\s*$/.test(line)) {
        i += 1;
        continue;
      }

      const codeToken = line.match(/^\u0000CODE(\d+)\u0000$/);
      if (codeToken) {
        const block = codeBlocks[Number(codeToken[1])];
        if (block) {
          html.push(
            `<div class="codeblock"><div class="code-head"><span>${escapeHtml(block.lang)}</span>` +
              `<button type="button" class="copy-code"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5A1.5 1.5 0 0013.5 4h-8A1.5 1.5 0 004 5.5v8A1.5 1.5 0 005.5 15"/></svg>копировать</button>` +
              `</div><pre><code>${escapeHtml(block.code)}</code></pre></div>`
          );
        }
        i += 1;
        continue;
      }

      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = heading[1].length;
        html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
        i += 1;
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
        html.push('<hr />');
        i += 1;
        continue;
      }

      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          items.push(`<li>${inline(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>`);
          i += 1;
        }
        html.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          items.push(`<li>${inline(lines[i].replace(/^\s*\d+[.)]\s+/, ''))}</li>`);
          i += 1;
        }
        html.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      if (/^>\s?/.test(line)) {
        const quoted = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoted.push(lines[i].replace(/^>\s?/, ''));
          i += 1;
        }
        html.push(`<blockquote>${inline(quoted.join(' '))}</blockquote>`);
        continue;
      }

      // параграф
      const paragraph = [];
      while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])) {
        paragraph.push(lines[i]);
        i += 1;
      }
      if (paragraph.length) {
        html.push(`<p>${inline(paragraph.join('\n')).replace(/\n/g, '<br />')}</p>`);
      } else {
        i += 1;
      }
    }

    return html.join('\n');
  }

  return { render, escapeHtml, inline };
})();
