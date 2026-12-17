'use strict';

/**
 * ИИ-движок Open Browser.
 * Поддерживает DeepSeek и ChatGPT (OpenAI-совместимый API) и Google Gemini.
 * Запросы идут из главного процесса, поэтому ключи не попадают в страницы.
 */

const { net } = require('electron');

const PROVIDERS = {
  deepseek: {
    label: 'DeepSeek',
    kind: 'openai',
    base: 'https://api.deepseek.com',
    model: 'deepseek-chat'
  },
  openai: {
    label: 'ChatGPT',
    kind: 'openai',
    base: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini'
  },
  gemini: {
    label: 'Gemini',
    kind: 'gemini',
    base: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash'
  }
};

const SYSTEM_PROMPT = [
  'Ты — ИИ-ассистент браузера Open Browser.',
  'Ты умеешь писать и объяснять код, отвечать на любые вопросы и рекомендовать полезные сайты.',
  'Отвечай на языке пользователя, дружелюбно и по делу. Не растекайся мыслью.',
  'Код оформляй в markdown-блоках с указанием языка.',
  'Если советуешь сайт — давай полную ссылку вида https://example.com.',
  'Если не уверен в факте — скажи об этом честно.'
].join(' ');

function resolveConfig(settings, override = {}) {
  const provider = override.provider || settings?.ai?.provider || 'deepseek';
  const preset = PROVIDERS[provider];
  if (!preset) throw new Error(`Неизвестный ИИ-провайдер: ${provider}`);
  const model = String(override.model || settings?.ai?.model || preset.model).trim() || preset.model;
  let base = String(override.endpoint || settings?.ai?.endpoint || preset.base).trim() || preset.base;
  base = base.replace(/\/+$/, '');
  return { provider, preset, model, base };
}

async function streamOpenAI({ base, model, key, messages, signal, onDelta }) {
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      temperature: 0.7
    }),
    signal
  });

  if (!response.ok) {
    throw await apiError(response);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) onDelta(delta);
      } catch {
        /* кусок SSE, ждём дальше */
      }
    }
  }
}

async function streamGemini({ base, model, key, messages, signal, onDelta }) {
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

  const response = await fetch(
    `${base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 8192 }
      }),
      signal
    }
  );

  if (!response.ok) {
    throw await apiError(response);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const json = JSON.parse(data);
        const parts = json.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.text) onDelta(part.text);
        }
      } catch {
        /* пропускаем неполный JSON */
      }
    }
  }
}

async function apiError(response) {
  let detail = '';
  try {
    const text = await response.text();
    try {
      const json = JSON.parse(text);
      detail = json.error?.message || json.error?.status || text;
    } catch {
      detail = text;
    }
  } catch {
    /* ignore */
  }
  detail = String(detail || '').slice(0, 400);
  const hints = {
    400: 'Проверьте модель и настройки эндпоинта.',
    401: 'Неверный API-ключ.',
    403: 'Доступ запрещён. Проверьте ключ и права.',
    404: 'Модель или адрес API не найдены.',
    429: 'Слишком много запросов или закончилась квота.',
    500: 'Ошибка на стороне провайдера.',
    502: 'Провайдер временно недоступен.',
    503: 'Провайдер перегружен.'
  };
  const hint = hints[response.status] || 'Не удалось получить ответ.';
  const error = new Error(`${hint}${detail ? ` ${detail}` : ''}`);
  error.code = response.status;
  return error;
}

function register(ipcMain, store) {
  const controllers = new Map();

  ipcMain.handle('ai:config', (_event, payload = {}) => {
    const config = resolveConfig(store.data.settings, payload);
    return {
      provider: config.provider,
      label: config.preset.label,
      kind: config.preset.kind,
      model: config.model,
      base: config.base,
      hasKey: Boolean(store.getAiKey(config.provider))
    };
  });

  ipcMain.handle('ai:setKey', (_event, { provider, key } = {}) => {
    store.setAiKey(String(provider || ''), String(key || ''));
    return store.status().ai;
  });

  ipcMain.handle('ai:chat', async (event, payload = {}) => {
    const id = String(payload.id || '');
    const sender = event.sender;
    const send = (channel, data) => {
      if (!sender.isDestroyed()) sender.send(channel, { id, ...data });
    };

    try {
      const config = resolveConfig(store.data.settings, payload);
      const key = store.getAiKey(config.provider);
      if (!key) {
        throw Object.assign(
          new Error(
            `Добавьте API-ключ ${config.preset.label} в настройках ИИ — без него ассистент не сможет ответить.`
          ),
          { code: 'NO_KEY' }
        );
      }

      const history = Array.isArray(payload.messages) ? payload.messages : [];
      const messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...history
          .filter((m) => m && typeof m.content === 'string')
          .slice(-24)
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content.slice(0, 16000)
          }))
      ];

      const controller = new AbortController();
      controllers.set(id, controller);

      const onDelta = (text) => send('ai:chunk', { text });

      if (config.preset.kind === 'gemini') {
        await streamGemini({
          base: config.base,
          model: config.model,
          key,
          messages,
          signal: controller.signal,
          onDelta
        });
      } else {
        await streamOpenAI({
          base: config.base,
          model: config.model,
          key,
          messages,
          signal: controller.signal,
          onDelta
        });
      }

      send('ai:done', {});
      return { ok: true };
    } catch (error) {
      if (error.name === 'AbortError') {
        send('ai:done', { aborted: true });
        return { ok: true, aborted: true };
      }
      send('ai:error', { message: error.message || 'Ошибка ИИ' });
      return { ok: false, error: error.message };
    } finally {
      controllers.delete(id);
    }
  });

  ipcMain.handle('ai:cancel', (_event, { id } = {}) => {
    const controller = controllers.get(String(id));
    if (controller) controller.abort();
    return true;
  });
}

module.exports = { register, PROVIDERS, SYSTEM_PROMPT };
