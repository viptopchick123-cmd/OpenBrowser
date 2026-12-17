'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function on(channel, handler) {
  const listener = (_event, data) => handler(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('cb', {
  win: {
    minimize: () => ipcRenderer.invoke('win:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('win:toggle-maximize'),
    close: () => ipcRenderer.invoke('win:close'),
    state: () => ipcRenderer.invoke('win:state'),
    onState: (handler) => on('win:state', handler)
  },
  app: {
    versions: () => ipcRenderer.invoke('app:versions'),
    theme: () => ipcRenderer.invoke('app:theme'),
    ready: () => ipcRenderer.invoke('app:ready'),
    openExternal: (url) => ipcRenderer.invoke('app:open-external', { url }),
    onTheme: (handler) => on('theme:changed', handler)
  },
  default: {
    status: () => ipcRenderer.invoke('default:status'),
    register: () => ipcRenderer.invoke('default:register'),
    set: () => ipcRenderer.invoke('default:set')
  },
  state: {
    get: () => ipcRenderer.invoke('state:get'),
    setProfile: (profile) => ipcRenderer.invoke('profile:set', profile),
    clearEmail: () => ipcRenderer.invoke('profile:clear-email'),
    setSettings: (settings) => ipcRenderer.invoke('settings:set', settings),
    addHistory: (entry) => ipcRenderer.invoke('history:add', entry),
    deleteHistory: (id) => ipcRenderer.invoke('history:delete', { id }),
    clearHistory: (range = 'all', clearData = false) => ipcRenderer.invoke('history:clear', { range, clearData }),
    addSearch: (query) => ipcRenderer.invoke('searches:add', { query }),
    clearSearches: () => ipcRenderer.invoke('searches:clear'),
    addPassword: (entry) => ipcRenderer.invoke('passwords:add', entry),
    deletePassword: (id) => ipcRenderer.invoke('passwords:delete', { id }),
    revealPassword: (id) => ipcRenderer.invoke('passwords:reveal', { id }),
    clearIncognito: () => ipcRenderer.invoke('incognito:clear')
  },
  mail: {
    start: (email) => ipcRenderer.invoke('mail:start', { email }),
    verify: (email, code) => ipcRenderer.invoke('mail:verify', { email, code })
  },
  downloads: {
    list: () => ipcRenderer.invoke('downloads:list'),
    open: (id) => ipcRenderer.invoke('downloads:open', { id }),
    reveal: (id) => ipcRenderer.invoke('downloads:reveal', { id }),
    cancel: (id) => ipcRenderer.invoke('downloads:cancel', { id }),
    clear: () => ipcRenderer.invoke('downloads:clear'),
    folder: () => ipcRenderer.invoke('downloads:folder'),
    onChanged: (handler) => on('downloads:changed', handler),
    onShow: (handler) => on('downloads:show', handler)
  },
  privacy: {
    stats: () => ipcRenderer.invoke('privacy:stats'),
    details: () => ipcRenderer.invoke('privacy:details'),
    seen: () => ipcRenderer.invoke('privacy:seen'),
    fingerprint: (site, kind) => ipcRenderer.invoke('privacy:fingerprint', { site, kind }),
    onBlocked: (handler) => on('privacy:blocked', handler)
  },
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    state: () => ipcRenderer.invoke('update:state'),
    open: (path) => ipcRenderer.invoke('update:open', { path }),
    onAvailable: (handler) => on('update:available', handler),
    onProgress: (handler) => on('update:progress', handler),
    onDownloaded: (handler) => on('update:downloaded', handler),
    onNone: (handler) => on('update:none', handler),
    onError: (handler) => on('update:error', handler)
  },
  ai: {
    config: (payload) => ipcRenderer.invoke('ai:config', payload),
    setKey: (provider, key) => ipcRenderer.invoke('ai:setKey', { provider, key }),
    chat: (payload) => ipcRenderer.invoke('ai:chat', payload),
    cancel: (id) => ipcRenderer.invoke('ai:cancel', { id }),
    onChunk: (handler) => on('ai:chunk', handler),
    onDone: (handler) => on('ai:done', handler),
    onError: (handler) => on('ai:error', handler)
  },
  ui: {
    onShortcut: (handler) => on('ui:shortcut', handler),
    onNewWindow: (handler) => on('view:new-window', handler),
    onToast: (handler) => on('toast', handler)
  }
});
