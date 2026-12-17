/* ============================================================
   Open Browser — темы
   Три режима: системная, тёмная, светлая. Цвета — CSS-переменные.
   ============================================================ */

window.CBTheme = (() => {
  const PRESETS = {
    dark: {
      label: 'Тёмная',
      note: 'глубокий чёрный',
      scheme: 'dark',
      preview: ['#8f7bff', '#0a0a0b'],
      vars: {
        '--bg': '#0a0a0b',
        '--bg2': '#0e0e10',
        '--panel': '#121214',
        '--panel2': '#17171a',
        '--panel3': '#1d1d21',
        '--border': '#26262b',
        '--border-soft': '#1b1b1f',
        '--text': '#ececee',
        '--text-dim': '#a2a2aa',
        '--muted': '#6b6b75',
        '--accent': '#8f7bff',
        '--accent2': '#3f8cff',
        '--accent-ink': '#0b0b16',
        '--good': '#7ee787',
        '--danger': '#ff6b6b',
        '--warn': '#f2cc60',
        '--glow-a': 'rgba(143,123,255,.12)',
        '--glow-b': 'rgba(63,140,255,.08)',
        '--grid-line': 'rgba(255,255,255,.035)',
        '--glass': 'rgba(18,18,20,.82)',
        '--shadow-color': 'rgba(0,0,0,.55)',
        '--grain-opacity': '.035',
        '--web-bg': '#111113'
      }
    },
    light: {
      label: 'Светлая',
      note: 'дневная бумага',
      scheme: 'light',
      preview: ['#5b4bd6', '#f4f1ea'],
      vars: {
        '--bg': '#f3efe6',
        '--bg2': '#faf7f0',
        '--panel': '#fffdf8',
        '--panel2': '#f7f2e8',
        '--panel3': '#efe8da',
        '--border': '#ddd4c4',
        '--border-soft': '#e8e0d2',
        '--text': '#1b1917',
        '--text-dim': '#5d584f',
        '--muted': '#918a7d',
        '--accent': '#5b4bd6',
        '--accent2': '#1f6feb',
        '--accent-ink': '#ffffff',
        '--good': '#1f7a3a',
        '--danger': '#c13535',
        '--warn': '#a86a06',
        '--glow-a': 'rgba(120,100,255,.16)',
        '--glow-b': 'rgba(31,111,235,.08)',
        '--grid-line': 'rgba(30,25,15,.05)',
        '--glass': 'rgba(255,253,248,.82)',
        '--shadow-color': 'rgba(70,55,30,.16)',
        '--grain-opacity': '.025',
        '--web-bg': '#ffffff'
      }
    }
  };

  const darkBase = PRESETS.dark.vars;
  const lightBase = PRESETS.light.vars;

  PRESETS.midnight = {
    label: 'Полночь',
    note: 'синий сумрак',
    scheme: 'dark',
    preview: ['#6f9dff', '#080d1a'],
    vars: {
      ...darkBase,
      '--bg': '#080d1a',
      '--bg2': '#0b1120',
      '--panel': '#0f1626',
      '--panel2': '#141d30',
      '--panel3': '#1a2439',
      '--border': '#22304a',
      '--border-soft': '#182235',
      '--text': '#e8eefc',
      '--text-dim': '#9fb0cc',
      '--muted': '#64769a',
      '--accent': '#6f9dff',
      '--accent2': '#8f7bff',
      '--accent-ink': '#061020',
      '--glow-a': 'rgba(111,157,255,.14)',
      '--glow-b': 'rgba(143,123,255,.09)',
      '--glass': 'rgba(15,22,38,.84)',
      '--web-bg': '#0b1120'
    }
  };

  PRESETS.forest = {
    label: 'Лес',
    note: 'тихая зелень',
    scheme: 'dark',
    preview: ['#7ee0a3', '#07100c'],
    vars: {
      ...darkBase,
      '--bg': '#07100c',
      '--bg2': '#0a1510',
      '--panel': '#0e1a14',
      '--panel2': '#13231b',
      '--panel3': '#192c22',
      '--border': '#223c2f',
      '--border-soft': '#16281f',
      '--text': '#e6f4ea',
      '--text-dim': '#a0bfa9',
      '--muted': '#6b8a75',
      '--accent': '#7ee0a3',
      '--accent2': '#5fb8d8',
      '--accent-ink': '#04120a',
      '--glow-a': 'rgba(126,224,163,.12)',
      '--glow-b': 'rgba(95,184,216,.08)',
      '--glass': 'rgba(14,26,20,.84)',
      '--web-bg': '#0a1510'
    }
  };

  PRESETS.rose = {
    label: 'Роза',
    note: 'светлый розовый',
    scheme: 'light',
    preview: ['#c24a7a', '#fff4f8'],
    vars: {
      ...lightBase,
      '--bg': '#fff4f8',
      '--bg2': '#fff9fb',
      '--panel': '#ffffff',
      '--panel2': '#fdeaf2',
      '--panel3': '#f8dce8',
      '--border': '#eccbd9',
      '--border-soft': '#f4dbe6',
      '--text': '#24131b',
      '--text-dim': '#6b4a58',
      '--muted': '#a07f8d',
      '--accent': '#c24a7a',
      '--accent2': '#8f5bd6',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(194,74,122,.14)',
      '--glow-b': 'rgba(143,91,214,.09)',
      '--glass': 'rgba(255,255,255,.84)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.sand = {
    label: 'Песок',
    note: 'тёплая бумага',
    scheme: 'light',
    preview: ['#a07a3a', '#f8f1e0'],
    vars: {
      ...lightBase,
      '--bg': '#f8f1e0',
      '--bg2': '#fdf8ec',
      '--panel': '#fffdf6',
      '--panel2': '#f6eeda',
      '--panel3': '#ede2c9',
      '--border': '#ddcfae',
      '--border-soft': '#ebe0c8',
      '--text': '#241f14',
      '--text-dim': '#635b47',
      '--muted': '#968b70',
      '--accent': '#a07a3a',
      '--accent2': '#4f7f6a',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(160,122,58,.16)',
      '--glow-b': 'rgba(79,127,106,.08)',
      '--glass': 'rgba(255,253,246,.84)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.ocean = {
    label: 'Океан',
    note: 'светлая вода',
    scheme: 'light',
    preview: ['#1f7fa8', '#eef8fc'],
    vars: {
      ...lightBase,
      '--bg': '#eef8fc',
      '--bg2': '#f7fcfe',
      '--panel': '#ffffff',
      '--panel2': '#e4f4fa',
      '--panel3': '#d6ecf5',
      '--border': '#bfdde9',
      '--border-soft': '#d8ebf3',
      '--text': '#0d2029',
      '--text-dim': '#456673',
      '--muted': '#7899a5',
      '--accent': '#1f7fa8',
      '--accent2': '#3f8cff',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(31,127,168,.14)',
      '--glow-b': 'rgba(63,140,255,.08)',
      '--glass': 'rgba(255,255,255,.84)',
      '--web-bg': '#ffffff'
    }
  };

  /* ---------- дополнительные цветовые темы ---------- */

  PRESETS.neon = {
    label: 'Неон',
    note: 'киберпанк',
    scheme: 'dark',
    preview: ['#ff3fd8', '#0a0616'],
    vars: {
      ...darkBase,
      '--bg': '#0a0616',
      '--bg2': '#0e0820',
      '--panel': '#130b2a',
      '--panel2': '#1a1038',
      '--panel3': '#23164a',
      '--border': '#3a2570',
      '--border-soft': '#251848',
      '--text': '#f4ecff',
      '--text-dim': '#b9a6e0',
      '--muted': '#7e6aa8',
      '--accent': '#ff3fd8',
      '--accent2': '#22e6ff',
      '--accent-ink': '#14031a',
      '--glow-a': 'rgba(255,63,216,.16)',
      '--glow-b': 'rgba(34,230,255,.10)',
      '--glass': 'rgba(19,11,42,.84)',
      '--web-bg': '#0e0820'
    }
  };

  PRESETS.ember = {
    label: 'Угли',
    note: 'тёплый закат',
    scheme: 'dark',
    preview: ['#ff7a45', '#150b0a'],
    vars: {
      ...darkBase,
      '--bg': '#150b0a',
      '--bg2': '#1b0f0d',
      '--panel': '#221412',
      '--panel2': '#2b1a17',
      '--panel3': '#36211d',
      '--border': '#4a2d27',
      '--border-soft': '#33201c',
      '--text': '#fdeee6',
      '--text-dim': '#c9a99c',
      '--muted': '#8f6d60',
      '--accent': '#ff7a45',
      '--accent2': '#ffb347',
      '--accent-ink': '#1c0903',
      '--glow-a': 'rgba(255,122,69,.15)',
      '--glow-b': 'rgba(255,179,71,.09)',
      '--glass': 'rgba(34,20,18,.84)',
      '--web-bg': '#1b0f0d'
    }
  };

  PRESETS.coffee = {
    label: 'Кофе',
    note: 'крем и эспрессо',
    scheme: 'dark',
    preview: ['#d9a066', '#17110d'],
    vars: {
      ...darkBase,
      '--bg': '#17110d',
      '--bg2': '#1d1611',
      '--panel': '#241b15',
      '--panel2': '#2d221a',
      '--panel3': '#382b21',
      '--border': '#4b3a2c',
      '--border-soft': '#33271d',
      '--text': '#f5ead9',
      '--text-dim': '#c2ad92',
      '--muted': '#8a755d',
      '--accent': '#d9a066',
      '--accent2': '#b97a4a',
      '--accent-ink': '#1a0f06',
      '--glow-a': 'rgba(217,160,102,.13)',
      '--glow-b': 'rgba(185,122,74,.08)',
      '--glass': 'rgba(36,27,21,.85)',
      '--web-bg': '#1d1611'
    }
  };

  PRESETS.matrix = {
    label: 'Матрица',
    note: 'зелёный терминал',
    scheme: 'dark',
    preview: ['#33ff88', '#030904'],
    vars: {
      ...darkBase,
      '--bg': '#030904',
      '--bg2': '#05110a',
      '--panel': '#07190f',
      '--panel2': '#0a2215',
      '--panel3': '#0e2c1b',
      '--border': '#154a2c',
      '--border-soft': '#0c2e1b',
      '--text': '#d9ffe6',
      '--text-dim': '#8fd6a8',
      '--muted': '#578c6b',
      '--accent': '#33ff88',
      '--accent2': '#18c96e',
      '--accent-ink': '#021408',
      '--glow-a': 'rgba(51,255,136,.12)',
      '--glow-b': 'rgba(24,201,110,.08)',
      '--glass': 'rgba(7,25,15,.86)',
      '--web-bg': '#05110a'
    }
  };

  PRESETS.crimson = {
    label: 'Багрянец',
    note: 'тёмный рубин',
    scheme: 'dark',
    preview: ['#ff4d6d', '#120609'],
    vars: {
      ...darkBase,
      '--bg': '#120609',
      '--bg2': '#18090d',
      '--panel': '#200d12',
      '--panel2': '#291218',
      '--panel3': '#34181f',
      '--border': '#4a212b',
      '--border-soft': '#31161d',
      '--text': '#fde8ec',
      '--text-dim': '#cfa0aa',
      '--muted': '#946873',
      '--accent': '#ff4d6d',
      '--accent2': '#ff8a5c',
      '--accent-ink': '#1f0409',
      '--glow-a': 'rgba(255,77,109,.15)',
      '--glow-b': 'rgba(255,138,92,.09)',
      '--glass': 'rgba(32,13,18,.85)',
      '--web-bg': '#18090d'
    }
  };

  PRESETS.dracula = {
    label: 'Дракула',
    note: 'сливовый сумрак',
    scheme: 'dark',
    preview: ['#bd93f9', '#1e1f29'],
    vars: {
      ...darkBase,
      '--bg': '#1e1f29',
      '--bg2': '#232430',
      '--panel': '#282a36',
      '--panel2': '#30323f',
      '--panel3': '#3a3d4d',
      '--border': '#4b4f63',
      '--border-soft': '#343746',
      '--text': '#f8f8f2',
      '--text-dim': '#bfc1d0',
      '--muted': '#7f849c',
      '--accent': '#bd93f9',
      '--accent2': '#ff79c6',
      '--accent-ink': '#160d28',
      '--glow-a': 'rgba(189,147,249,.14)',
      '--glow-b': 'rgba(255,121,198,.09)',
      '--glass': 'rgba(40,42,54,.86)',
      '--web-bg': '#232430'
    }
  };

  PRESETS.nord = {
    label: 'Норд',
    note: 'холодный север',
    scheme: 'dark',
    preview: ['#88c0d0', '#2e3440'],
    vars: {
      ...darkBase,
      '--bg': '#2e3440',
      '--bg2': '#333946',
      '--panel': '#3b4252',
      '--panel2': '#434c5e',
      '--panel3': '#4c566a',
      '--border': '#5b667d',
      '--border-soft': '#434b5c',
      '--text': '#eceff4',
      '--text-dim': '#c0c8d6',
      '--muted': '#8792a6',
      '--accent': '#88c0d0',
      '--accent2': '#81a1c1',
      '--accent-ink': '#12202a',
      '--glow-a': 'rgba(136,192,208,.14)',
      '--glow-b': 'rgba(129,161,193,.10)',
      '--glass': 'rgba(59,66,82,.86)',
      '--web-bg': '#333946'
    }
  };

  PRESETS.graphite = {
    label: 'Графит',
    note: 'строгий монохром',
    scheme: 'dark',
    preview: ['#d7dae0', '#111214'],
    vars: {
      ...darkBase,
      '--bg': '#111214',
      '--bg2': '#16171a',
      '--panel': '#1b1c20',
      '--panel2': '#222328',
      '--panel3': '#2a2c32',
      '--border': '#3a3d45',
      '--border-soft': '#26282d',
      '--text': '#f0f1f3',
      '--text-dim': '#b0b4bd',
      '--muted': '#767b86',
      '--accent': '#d7dae0',
      '--accent2': '#8b93a1',
      '--accent-ink': '#111214',
      '--glow-a': 'rgba(215,218,224,.08)',
      '--glow-b': 'rgba(139,147,161,.06)',
      '--glass': 'rgba(27,28,32,.86)',
      '--web-bg': '#16171a'
    }
  };

  PRESETS.sakura = {
    label: 'Сакура',
    note: 'нежный лепесток',
    scheme: 'light',
    preview: ['#d6548a', '#fdf2f6'],
    vars: {
      ...lightBase,
      '--bg': '#fdf2f6',
      '--bg2': '#fff8fb',
      '--panel': '#ffffff',
      '--panel2': '#fbe8f0',
      '--panel3': '#f6dbe6',
      '--border': '#ebc8d8',
      '--border-soft': '#f4dbe6',
      '--text': '#2a1420',
      '--text-dim': '#6d4a5b',
      '--muted': '#a48192',
      '--accent': '#d6548a',
      '--accent2': '#b06ad6',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(214,84,138,.14)',
      '--glow-b': 'rgba(176,106,214,.09)',
      '--glass': 'rgba(255,255,255,.85)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.lavender = {
    label: 'Лаванда',
    note: 'мягкий фиолет',
    scheme: 'light',
    preview: ['#7a5bd6', '#f4f1fb'],
    vars: {
      ...lightBase,
      '--bg': '#f4f1fb',
      '--bg2': '#faf8fe',
      '--panel': '#ffffff',
      '--panel2': '#ede8f9',
      '--panel3': '#e2dbf4',
      '--border': '#d2c8ea',
      '--border-soft': '#e5dff4',
      '--text': '#1d1830',
      '--text-dim': '#5b5378',
      '--muted': '#9089a8',
      '--accent': '#7a5bd6',
      '--accent2': '#b06ad6',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(122,91,214,.15)',
      '--glow-b': 'rgba(176,106,214,.09)',
      '--glass': 'rgba(255,255,255,.85)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.mint = {
    label: 'Мята',
    note: 'свежая прохлада',
    scheme: 'light',
    preview: ['#1f9d74', '#effaf5'],
    vars: {
      ...lightBase,
      '--bg': '#effaf5',
      '--bg2': '#f6fdfa',
      '--panel': '#ffffff',
      '--panel2': '#e3f5ed',
      '--panel3': '#d4eee3',
      '--border': '#bfe2d3',
      '--border-soft': '#d6ede3',
      '--text': '#0e2620',
      '--text-dim': '#456a5e',
      '--muted': '#7b9d91',
      '--accent': '#1f9d74',
      '--accent2': '#2fa8c9',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(31,157,116,.14)',
      '--glow-b': 'rgba(47,168,201,.08)',
      '--glass': 'rgba(255,255,255,.85)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.sky = {
    label: 'Небо',
    note: 'ясный день',
    scheme: 'light',
    preview: ['#2f7de0', '#eef5fd'],
    vars: {
      ...lightBase,
      '--bg': '#eef5fd',
      '--bg2': '#f6faff',
      '--panel': '#ffffff',
      '--panel2': '#e4eefa',
      '--panel3': '#d6e5f6',
      '--border': '#c0d6ec',
      '--border-soft': '#d8e6f5',
      '--text': '#0e2034',
      '--text-dim': '#46617e',
      '--muted': '#7c93ad',
      '--accent': '#2f7de0',
      '--accent2': '#5b9df0',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(47,125,224,.14)',
      '--glow-b': 'rgba(91,157,240,.09)',
      '--glass': 'rgba(255,255,255,.85)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.candy = {
    label: 'Карамель',
    note: 'тёплый пломбир',
    scheme: 'light',
    preview: ['#e0699a', '#fff6ec'],
    vars: {
      ...lightBase,
      '--bg': '#fff6ec',
      '--bg2': '#fffbf5',
      '--panel': '#ffffff',
      '--panel2': '#fcecdd',
      '--panel3': '#f7dfca',
      '--border': '#ebcfb6',
      '--border-soft': '#f5e3d2',
      '--text': '#2c1b12',
      '--text-dim': '#6f5646',
      '--muted': '#a58d7c',
      '--accent': '#e0699a',
      '--accent2': '#f0a04b',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(224,105,154,.14)',
      '--glow-b': 'rgba(240,160,75,.10)',
      '--glass': 'rgba(255,255,255,.85)',
      '--web-bg': '#ffffff'
    }
  };

  /* ---------- обои ---------- */

  const WALLPAPERS = {
    city: { label: 'Ночной город', note: 'огни мегаполиса', url: 'assets/wallpapers/city.jpg' },
    aurora: { label: 'Северное сияние', note: 'сияние над озером', url: 'assets/wallpapers/aurora.jpg' },
    winter: { label: 'Зимний вечер', note: 'снег и тёплый домик', url: 'assets/wallpapers/winter.jpg' },
    space: { label: 'Космос', note: 'планета и туманности', url: 'assets/wallpapers/space.jpg' },
    sunset: { label: 'Закат', note: 'тёплое небо и вода', url: 'assets/wallpapers/sunset.jpg' },
    sea: { label: 'Море', note: 'маяк и лунная дорожка', url: 'assets/wallpapers/sea.jpg' }
  };

  /* ---------- темы с обоями ---------- */

  PRESETS.winter = {
    label: 'Зима',
    note: 'снежный вечер · обои',
    scheme: 'light',
    preview: ['#8fb8e8', '#fff6f2'],
    wallpaper: 'winter',
    wallpaperDim: 0.28,
    vars: {
      ...lightBase,
      '--bg': '#eef4fb',
      '--bg2': '#f6faff',
      '--panel': '#ffffff',
      '--panel2': '#e8f0f9',
      '--panel3': '#dbe7f5',
      '--border': '#c5d7ea',
      '--border-soft': '#dbe7f3',
      '--text': '#12202f',
      '--text-dim': '#4a6078',
      '--muted': '#8296ab',
      '--accent': '#3d7fc4',
      '--accent2': '#7a6ad6',
      '--accent-ink': '#ffffff',
      '--glow-a': 'rgba(61,127,196,.14)',
      '--glow-b': 'rgba(122,106,214,.09)',
      '--glass': 'rgba(255,255,255,.86)',
      '--web-bg': '#ffffff'
    }
  };

  PRESETS.nightcity = {
    label: 'Ночной город',
    note: 'огни мегаполиса · обои',
    scheme: 'dark',
    preview: ['#ff7ac8', '#141033'],
    wallpaper: 'city',
    wallpaperDim: 0.42,
    vars: {
      ...darkBase,
      '--bg': '#0b0820',
      '--bg2': '#100c2a',
      '--panel': '#151036',
      '--panel2': '#1c1644',
      '--panel3': '#251d56',
      '--border': '#3a2e75',
      '--border-soft': '#251d52',
      '--text': '#f1ecff',
      '--text-dim': '#b4a8dc',
      '--muted': '#7d70a8',
      '--accent': '#ff7ac8',
      '--accent2': '#7be8ff',
      '--accent-ink': '#1b0614',
      '--glow-a': 'rgba(255,122,200,.15)',
      '--glow-b': 'rgba(123,232,255,.09)',
      '--glass': 'rgba(21,16,54,.82)',
      '--web-bg': '#100c2a'
    }
  };

  PRESETS.northern = {
    label: 'Сияние',
    note: 'аврора над озером · обои',
    scheme: 'dark',
    preview: ['#4fe8b0', '#07162b'],
    wallpaper: 'aurora',
    wallpaperDim: 0.38,
    vars: {
      ...darkBase,
      '--bg': '#06111f',
      '--bg2': '#081829',
      '--panel': '#0c1f33',
      '--panel2': '#10283f',
      '--panel3': '#15324d',
      '--border': '#1f4562',
      '--border-soft': '#143048',
      '--text': '#e8f6fb',
      '--text-dim': '#9fbfd0',
      '--muted': '#66879c',
      '--accent': '#4fe8b0',
      '--accent2': '#4fd8ff',
      '--accent-ink': '#03160f',
      '--glow-a': 'rgba(79,232,176,.13)',
      '--glow-b': 'rgba(79,216,255,.09)',
      '--glass': 'rgba(12,31,51,.82)',
      '--web-bg': '#081829'
    }
  };

  PRESETS.cosmos = {
    label: 'Космос',
    note: 'планета и звёзды · обои',
    scheme: 'dark',
    preview: ['#b9a6ff', '#0b0622'],
    wallpaper: 'space',
    wallpaperDim: 0.32,
    vars: {
      ...darkBase,
      '--bg': '#08051a',
      '--bg2': '#0c0824',
      '--panel': '#110d2e',
      '--panel2': '#17123c',
      '--panel3': '#1f184c',
      '--border': '#30266a',
      '--border-soft': '#1e1848',
      '--text': '#f0ecff',
      '--text-dim': '#b0a6d8',
      '--muted': '#776ea6',
      '--accent': '#b9a6ff',
      '--accent2': '#ff9be8',
      '--accent-ink': '#0d0724',
      '--glow-a': 'rgba(185,166,255,.15)',
      '--glow-b': 'rgba(255,155,232,.09)',
      '--glass': 'rgba(17,13,46,.82)',
      '--web-bg': '#0c0824'
    }
  };

  PRESETS.sunset = {
    label: 'Закат',
    note: 'тёплое небо · обои',
    scheme: 'dark',
    preview: ['#ff8a5c', '#3a1550'],
    wallpaper: 'sunset',
    wallpaperDim: 0.36,
    vars: {
      ...darkBase,
      '--bg': '#160c24',
      '--bg2': '#1d102f',
      '--panel': '#25153a',
      '--panel2': '#2f1b48',
      '--panel3': '#3b2359',
      '--border': '#55337a',
      '--border-soft': '#37214f',
      '--text': '#fdeee6',
      '--text-dim': '#d0b0c4',
      '--muted': '#94748f',
      '--accent': '#ff8a5c',
      '--accent2': '#ffcf7a',
      '--accent-ink': '#200b06',
      '--glow-a': 'rgba(255,138,92,.15)',
      '--glow-b': 'rgba(255,207,122,.09)',
      '--glass': 'rgba(37,21,58,.82)',
      '--web-bg': '#1d102f'
    }
  };

  PRESETS.seaside = {
    label: 'Море',
    note: 'маяк и волны · обои',
    scheme: 'dark',
    preview: ['#7fd8e8', '#072438'],
    wallpaper: 'sea',
    wallpaperDim: 0.38,
    vars: {
      ...darkBase,
      '--bg': '#051520',
      '--bg2': '#081d2c',
      '--panel': '#0c2638',
      '--panel2': '#103045',
      '--panel3': '#163c54',
      '--border': '#22506b',
      '--border-soft': '#153648',
      '--text': '#e9f7fb',
      '--text-dim': '#a3c4d2',
      '--muted': '#6c8fa1',
      '--accent': '#7fd8e8',
      '--accent2': '#ffe9a8',
      '--accent-ink': '#04161e',
      '--glow-a': 'rgba(127,216,232,.13)',
      '--glow-b': 'rgba(255,233,168,.07)',
      '--glass': 'rgba(12,38,56,.82)',
      '--web-bg': '#081d2c'
    }
  };

  function luminance(hex) {
    const value = String(hex || '').replace('#', '');
    if (value.length !== 6) return 0.5;
    const r = parseInt(value.slice(0, 2), 16) / 255;
    const g = parseInt(value.slice(2, 4), 16) / 255;
    const b = parseInt(value.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function readable(hex) {
    return luminance(hex) > 0.62 ? '#141414' : '#ffffff';
  }

  function resolveScheme(settings, systemScheme) {
    if (settings && settings.theme && settings.theme !== 'system' && PRESETS[settings.theme]) {
      return settings.theme;
    }
    return systemScheme === 'light' ? 'light' : 'dark';
  }

  function resolveWallpaper(settings, preset) {
    const choice = settings && typeof settings.wallpaper === 'string' ? settings.wallpaper : 'auto';
    if (choice === 'none') return null;
    if (choice === 'auto') {
      return preset.wallpaper && WALLPAPERS[preset.wallpaper] ? preset.wallpaper : null;
    }
    if (WALLPAPERS[choice]) return choice;
    return preset.wallpaper && WALLPAPERS[preset.wallpaper] ? preset.wallpaper : null;
  }

  function wallpaperUrl(id) {
    const item = WALLPAPERS[id];
    if (!item) return '';
    try {
      return new URL(item.url, document.baseURI).href;
    } catch {
      return item.url;
    }
  }

  function apply(settings = {}, systemScheme = 'dark') {
    const scheme = resolveScheme(settings, systemScheme);
    const preset = PRESETS[scheme];
    const root = document.documentElement;
    for (const [key, value] of Object.entries(preset.vars)) {
      root.style.setProperty(key, value);
    }
    root.dataset.theme = scheme;
    root.dataset.scheme = preset.scheme;
    root.dataset.mode = settings.theme || 'system';

    if (settings.accent) {
      root.style.setProperty('--accent', settings.accent);
      root.style.setProperty('--accent-ink', readable(settings.accent));
    } else {
      root.style.removeProperty('--accent');
      root.style.removeProperty('--accent-ink');
    }

    const radius = Number(settings.radius) || 16;
    root.style.setProperty('--radius', `${radius}px`);
    root.style.setProperty('--radius-sm', `${Math.max(7, Math.round(radius * 0.62))}px`);
    root.style.setProperty('--radius-lg', `${Math.round(radius * 1.4)}px`);

    const scale = Number(settings.textScale) || 1;
    root.style.setProperty('--text-scale', String(scale));

    const body = document.body;
    body.classList.toggle('no-glow', settings.glow === false);
    body.classList.toggle('no-grain', settings.grain === false);
    body.classList.toggle('no-anim', settings.animations === false);
    body.classList.toggle('is-light', preset.scheme === 'light');

    /* обои новой вкладки */
    const wp = resolveWallpaper(settings, preset);
    if (wp) {
      const light = preset.scheme === 'light';
      const dim = preset.wallpaperDim != null ? preset.wallpaperDim : light ? 0.32 : 0.42;
      root.style.setProperty('--wp-image', `url("${wallpaperUrl(wp)}")`);
      root.style.setProperty('--wp-overlay', light ? `rgba(248,250,253,${dim})` : `rgba(5,7,16,${dim})`);
      root.dataset.wallpaper = wp;
      body.classList.add('has-wallpaper');
      body.classList.toggle('wp-light', light);
    } else {
      root.style.removeProperty('--wp-image');
      root.style.removeProperty('--wp-overlay');
      delete root.dataset.wallpaper;
      body.classList.remove('has-wallpaper');
      body.classList.remove('wp-light');
    }
    root.dataset.wallpaperChoice = typeof settings.wallpaper === 'string' ? settings.wallpaper : 'auto';

    /* снег на новой вкладке: только включён/выключен */
    body.classList.toggle('snow-on', settings.snow !== false);

    return scheme;
  }

  return { PRESETS, WALLPAPERS, apply, resolveScheme, resolveWallpaper, wallpaperUrl, readable, luminance };
})();
