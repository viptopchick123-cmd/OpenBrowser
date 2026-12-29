/* ============================================================
   Open Browser — интерфейс браузера
   Один файл: вкладки, поиск, панели, настройки, защита.
   ============================================================ */

(() => {
  'use strict';

  /* Дополнительные языки подключаются из js/locales.js (window.OB_LOCALES). */
  const OB_LOCALES = window.OB_LOCALES || {};
  const LANGUAGES = [
    ['ru', 'Русский'],
    ['en', 'English'],
    ...Object.entries(OB_LOCALES).map(([code, item]) => [code, item.label || code])
  ];
  const LANG_CODES = LANGUAGES.map(([code]) => code);

  const $ = (id) => document.getElementById(id);
  const esc = (text) => CBMarkdown.escapeHtml(text);
  const uid = () => Math.random().toString(36).slice(2, 9);

  const ENGINES = {
    google: { label: 'Google', url: 'https://www.google.com/search?q=' },
    yandex: { label: 'Яндекс', url: 'https://yandex.ru/search/?text=' },
    duckduckgo: { label: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
    bing: { label: 'Bing', url: 'https://www.bing.com/search?q=' }
  };

  const PROVIDERS = {
    gemini: { label: 'Gemini', url: 'https://gemini.google.com/app' },
    chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/' },
    deepseek: { label: 'DeepSeek', url: 'https://chat.deepseek.com/' },
    claude: { label: 'Claude', url: 'https://claude.ai/new' }
  };

  const I18N = {
    ru: {
      search: 'Введите в поиск…',
      profile: 'Профиль',
      history: 'История',
      downloads: 'Загрузки',
      passwords: 'Пароли',
      privacy: 'Защита и приватность',
      incognito: 'Режим инкогнито',
      settings: 'Настройки',
      newtab: 'Новая вкладка',
      about: 'Об Open Browser',
      plugins: 'Плагины',
      sidebar: 'Боковая панель',
      shortcutAdd: 'Добавить',
      loginTitle: 'Как тебя зовут?',
      noMail: 'почта не добавлена'
    },
    en: {
      search: 'Search the web…',
      profile: 'Profile',
      history: 'History',
      downloads: 'Downloads',
      passwords: 'Passwords',
      privacy: 'Privacy & protection',
      incognito: 'Incognito mode',
      settings: 'Settings',
      newtab: 'New tab',
      about: 'About Open Browser',
      plugins: 'Plugins',
      sidebar: 'Sidebar',
      shortcutAdd: 'Add',
      loginTitle: 'What’s your name?',
      noMail: 'no email added'
    }
  };

  function currentLang() {
    const value = S.settings && S.settings.language;
    return typeof value === 'string' && LANG_CODES.includes(value) ? value : 'ru';
  }

  function localeTag(lang = currentLang()) {
    if (lang === 'ru') return 'ru-RU';
    if (lang === 'en') return 'en-US';
    const item = OB_LOCALES[lang];
    return (item && item.locale) || lang;
  }

  function phraseDict(lang) {
    if (lang === 'ru') return null;
    if (lang === 'en') return PHRASES;
    const item = OB_LOCALES[lang];
    return item && item.phrases ? item.phrases : null;
  }

  function t(key) {
    const lang = currentLang();
    const ru = I18N.ru[key] ?? key;
    if (lang === 'ru') return ru;
    if (lang === 'en') return I18N.en[key] ?? ru;
    const dict = phraseDict(lang);
    return (dict && dict[ru]) || PHRASES[ru] || I18N.en[key] || ru;
  }

  /* Перевод русской фразы для текущего языка — для строк, которые JS собирает сам. */
  function L(ru) {
    const lang = currentLang();
    if (lang === 'ru') return ru;
    const dict = phraseDict(lang);
    if (dict && Object.prototype.hasOwnProperty.call(dict, ru) && dict[ru]) return dict[ru];
    if (lang !== 'en' && Object.prototype.hasOwnProperty.call(PHRASES, ru)) return PHRASES[ru];
    return ru;
  }

  /* English UI is applied to the rendered DOM, so every dynamic dialog,
     toast and status message is translated without touching each template. */
  const PHRASES = {
    'Свернуть': 'Minimize',
    'Развернуть': 'Maximize',
    'Восстановить': 'Restore',
    'Закрыть': 'Close',
    'Закрыть вкладку': 'Close tab',
    'Новая вкладка (Ctrl+T)': 'New tab (Ctrl+T)',
    'Назад (Alt+←)': 'Back (Alt+←)',
    'Вперёд (Alt+→)': 'Forward (Alt+→)',
    'Обновить (Ctrl+R)': 'Reload (Ctrl+R)',
    'Обновить': 'Reload',
    'Домой': 'Home',
    'Защита и приватность': 'Privacy & protection',
    'Загрузки (Ctrl+J)': 'Downloads (Ctrl+J)',
    'Помощник': 'Assistant',
    'ИИ': 'AI',
    'Меню': 'Menu',
    'Введите в поиск…': 'Search the web…',
    'Инкогнито': 'Incognito',
    'Страница не загрузилась': 'Page failed to load',
    'Проверьте подключение к интернету и попробуйте ещё раз.': 'Check your internet connection and try again.',
    'На главную': 'Home',
    'Искать в интернете': 'Search the web',
    'Новая вкладка': 'New tab',
    'Гость': 'Guest',
    'Профиль': 'Profile',
    'Профиль и почта': 'Profile',
    'Проверить обновления': 'Check for updates',
    'Плагины': 'Plugins',
    'Боковая панель': 'Sidebar',
    'Как тебя зовут?': 'What’s your name?',
    'Например, Алекс': 'e.g. Alex',
    'Войти': 'Sign in',
    'Загрузки': 'Downloads',
    'Открыть папку загрузок': 'Open downloads folder',
    'Очистить': 'Clear',
    'Сохранить пароль?': 'Save password?',
    'Обновить пароль?': 'Update password?',
    'без логина': 'no username',
    'Сохранить': 'Save',
    'Не сейчас': 'Not now',
    'Кастомизация': 'Customize',
    'Об Open Browser': 'About Open Browser',

    'История': 'History',
    'Поиск по истории…': 'Search history…',
    'Очистить всё': 'Clear all',
    'Очистить историю': 'Clear history',
    'Точно очистить?': 'Clear for sure?',
    'Ничего не найдено': 'Nothing found',
    'Попробуйте другой запрос': 'Try another query',
    'История пока пуста': 'History is empty',
    'Страницы, которые вы открываете, появятся здесь': 'Pages you open will appear here',
    'История очищена': 'History cleared',
    'История и данные сайтов очищены': 'History and site data cleared',
    'Удалить записи за период': 'Delete entries for a period',
    'Пока нет собственных ссылок.': 'No custom links yet.',
    'Блокировщик включён': 'Ad blocker enabled',
    'Блокировщик выключен': 'Ad blocker disabled',
    'Удалить': 'Delete',
    'Сегодня': 'Today',
    'Вчера': 'Yesterday',
    'за минуту': 'last minute',
    'за час': 'last hour',
    'за сегодня': 'today',
    'за неделю': 'last 7 days',
    'за месяц': 'last 30 days',
    'за год': 'last year',
    'за всё время': 'all time',
    'Удалить за': 'Delete for',
    'Также удалить запросы, cookie и данные сайтов': 'Also clear searches, cookies and site data',
    'Также удалить запросы, cookie и данные сайтов. Сайты забудут вас. Это действие нельзя отменить.':
      'Also clear searches, cookies and site data. Sites will forget you. This cannot be undone.',
    'Сайты забудут вас. Это действие нельзя отменить.': 'Sites will forget you. This cannot be undone.',

    'Пароли': 'Passwords',
    'надёжно хранятся на этом компьютере': 'stored securely on this computer',
    'Open Browser предложит сохранить пароль сам': 'Open Browser asks to save passwords automatically',
    'После входа на сайт внизу появится небольшое окно. Нажмите «Сохранить» — и в следующий раз пароль подставится автоматически.':
      'After you sign in, a small prompt appears at the bottom. Press “Save” and the password will be filled in next time.',
    'Паролей пока нет': 'No passwords yet',
    'Open Browser предложит сохранить пароль сам, когда вы войдёте на сайт':
      'Open Browser will offer to save your password when you sign in',
    'Скрыть': 'Hide',
    'Показать': 'Show',
    'Свернуть темы': 'Collapse themes',
    'Показать темы': 'Show themes',
    'Копировать пароль': 'Copy password',
    'Открыть сайт': 'Open site',
    'Пароль скопирован': 'Password copied',
    'Пароль удалён': 'Password deleted',
    'Пароль сохранён': 'Password saved',
    'Не удалось сохранить пароль': 'Could not save the password',
    'Создать пароль': 'Generate password',
    'Надёжный пароль': 'Strong password',
    'Скопировать': 'Copy',
    'Пароль создан и скопирован': 'Password generated and copied',
    'Длина пароля': 'Password length',

    'локальный аккаунт Open Browser': 'local Open Browser account',
    'Имя': 'Name',
    'Как к вам обращаться': 'What should we call you?',
    'Сменить пользователя': 'Switch user',
    'Отмена': 'Cancel',
    'Готово': 'Done',
    'Имя не может быть пустым': 'Name cannot be empty',
    'Профиль обновлён': 'Profile updated',
    'Профиль хранится только на этом компьютере.': 'Your profile is stored only on this computer.',
    'Локальный профиль': 'Local profile',

    'Настройки': 'Settings',
    'всё меняется сразу': 'changes apply instantly',
    'Тема': 'Theme',
    'Скругление': 'Corner radius',
    'форма панелей и кнопок': 'shape of panels and buttons',
    'Размер текста': 'Text size',
    'масштаб интерфейса': 'interface scale',
    'Свечение фона': 'Background glow',
    'мягкие цветные ореолы': 'soft colored halos',
    'Зерно': 'Film grain',
    'лёгкая плёночная текстура': 'subtle film texture',
    'Анимации': 'Animations',
    'плавные переходы': 'smooth transitions',
    'Браузер': 'Browser',
    'Поисковая система': 'Search engine',
    'для запросов из адресной строки': 'for address bar queries',
    'Язык интерфейса': 'Interface language',
    'подписи меню и подсказок': 'menu and hint labels',
    'Автозаполнение паролей': 'Password autofill',
    'подставлять сохранённые данные на сайтах': 'fill saved credentials on sites',
    'Экономия памяти': 'Memory saver',
    'усыплять неактивные вкладки через 20 минут': 'sleep inactive tabs after 20 minutes',
    'Защита': 'Protection',
    'Блокировка трекеров': 'Tracker blocking',
    'реклама и счётчики не загружаются': 'ads and counters are not loaded',
    'Только HTTPS': 'HTTPS only',
    'по возможности переходить на защищённый протокол': 'use a secure protocol whenever possible',
    'переходить на защищённое соединение автоматически': 'switch to a secure connection automatically',
    'Блокировать сторонние cookie': 'Block third-party cookies',
    'сайты не смогут следить между страницами': 'sites cannot track you across pages',
    'Сброс': 'Reset',
    'Вернуть оформление по умолчанию': 'Reset appearance',
    'Оформление сброшено': 'Appearance reset',
    'Экономия памяти включена': 'Memory saver enabled',
    'Неактивные вкладки будут засыпать': 'Inactive tabs will go to sleep',
    'Системная': 'System',
    'как в системе': 'match the system',
    'Тёмная': 'Dark',
    'Светлая': 'Light',
    'Полночь': 'Midnight',
    'Лес': 'Forest',
    'Роза': 'Rose',
    'Песок': 'Sand',
    'Океан': 'Ocean',
    'глубокий чёрный': 'deep black',
    'дневная бумага': 'daylight paper',
    'тёплая бумага': 'warm paper',
    'тихая зелень': 'quiet green',
    'светлый розовый': 'soft pink',
    'синий сумрак': 'blue dusk',
    'светлая вода': 'clear water',

    'Настройки ИИ': 'AI settings',
    'только оформление панели': 'panel appearance only',
    'Панель помощника': 'Assistant panel',
    'Ширина панели': 'Panel width',
    'сколько места занимает помощник': 'how much space the assistant takes',
    'Сторона': 'Side',
    'где открывать панель': 'where the panel opens',
    'Справа': 'Right',
    'Слева': 'Left',
    'Прозрачность': 'Opacity',
    'насколько панель сливается с фоном': 'how much the panel blends into the background',
    'Компактный вид': 'Compact view',
    'меньше отступов и подписей': 'less padding and fewer labels',
    'Сервис не открылся': 'The service did not open',
    'Проверьте подключение к интернету': 'Check your internet connection',
    'Провайдер ИИ': 'AI provider',
    'какой сервис открывать в панели': 'which service opens in the panel',
    'Оформление панели': 'Panel appearance',
    'ширина, сторона и прозрачность': 'width, side and opacity',
    'быстрый доступ к разделам': 'quick access to sections',
    'слева или справа': 'left or right',
    'Добавить ссылки в панель': 'Add links to the sidebar',
    'встроенный плагин Open Browser': 'built-in Open Browser plugin',
    'Яндекс': 'Yandex',

    'автор: Open Browser©': 'author: Open Browser©',
    'Версия': 'Version',

    'что сайты пытались узнать о вас': 'what sites tried to learn about you',
    'Заблокировано попыток': 'Blocked attempts',
    'трекеры, отпечатки и лишние cookie': 'trackers, fingerprints and extra cookies',
    'Что заметили': 'What we noticed',
    'Проверяем, что успели собрать сайты…': 'Checking what sites managed to collect…',
    'Сторонние cookie': 'Third-party cookies',
    'не давать сайтам следить между страницами': 'stop sites from tracking you across pages',
    'Реклама': 'Ads',
    'рекламные сети и пиксели': 'ad networks and pixels',
    'Счётчики': 'Analytics',
    'статистика посещений': 'visit statistics',
    'Соцсети': 'Social',
    'кнопки и виджеты': 'buttons and widgets',
    'Отпечатки': 'Fingerprints',
    'данные об устройстве': 'device data',
    'слежка между сайтами': 'cross-site tracking',
    'Другое': 'Other',
    'похожие запросы': 'similar requests',
    'появились новые попытки — подробности ниже': 'new attempts appeared — details below',
    'Пока чисто': 'All clear',
    'На открытых страницах не было новых попыток слежки.': 'No new tracking attempts on open pages.',
    'Не удалось загрузить': 'Could not load',
    'Попробуйте открыть этот раздел ещё раз.': 'Try opening this section again.',

    'Скачайте файл на любой странице — он появится здесь': 'Download a file on any page and it will appear here',
    'Загрузок пока нет': 'No downloads yet',
    'Открыть': 'Open',
    'Показать в папке': 'Show in folder',
    'Отменить': 'Cancel',
    'готово': 'done',
    'прервано': 'interrupted',
    'файл': 'file',
    'из': 'of',

    'Сайт не найден': 'Site not found',
    'Не удалось найти такой адрес. Проверьте написание или подключение к интернету.':
      'This address could not be found. Check the spelling or your connection.',
    'Нет подключения': 'No connection',
    'Похоже, интернет пропал. Проверьте сеть и попробуйте снова.': 'The internet seems to be down. Check your network and try again.',
    'Соединение отклонено': 'Connection refused',
    'Сайт отклонил подключение. Возможно, он временно недоступен.': 'The site refused the connection. It may be temporarily unavailable.',
    'Сайт не отвечает': 'Site is not responding',
    'Время ожидания истекло. Попробуйте обновить страницу.': 'The request timed out. Try reloading the page.',
    'Соединение сброшено': 'Connection reset',
    'Соединение оборвалось. Попробуйте ещё раз.': 'The connection dropped. Try again.',
    'Адрес недоступен': 'Address unreachable',
    'Не удалось достучаться до сайта.': 'Could not reach the site.',
    'Небезопасный сертификат': 'Unsafe certificate',
    'Сайт использует сертификат, которому нельзя доверять.': 'The site uses a certificate that cannot be trusted.',
    'Сертификат истёк': 'Certificate expired',
    'Защищённое соединение с этим сайтом невозможно.': 'A secure connection to this site is impossible.',
    'Ошибка защищённого соединения': 'Secure connection error',
    'Сайт не смог установить безопасное соединение.': 'The site could not establish a secure connection.',
    'Пустой ответ': 'Empty response',
    'Сайт закрыл соединение, ничего не отправив.': 'The site closed the connection without sending anything.',
    'Заблокировано': 'Blocked',
    'Запрос был заблокирован.': 'The request was blocked.',
    'Что-то пошло не так. Проверьте адрес и попробуйте снова.': 'Something went wrong. Check the address and try again.',

    'Проверяем обновления…': 'Checking for updates…',
    'Не удалось проверить обновления': 'Could not check for updates',
    'Невозможно проверить наличие обновлений': 'Unable to check for updates',
    'Обновление скачано': 'Update downloaded',
    'Обновлений нет': 'You are up to date',
    'Скачиваем в фоне…': 'Downloading in the background…',
    'С возвращением': 'Welcome back',
    'Ссылка добавлена': 'Shortcut added',
    'Не похоже на адрес сайта': 'That does not look like a site address',
    'Добавить сайт': 'Add site',
    'Адрес сайта': 'Site address',
    'например, youtube.com': 'e.g. youtube.com',
    'Значок': 'Icon',
    'Выбрать картинку': 'Choose image',
    'Убрать': 'Remove',
    'сайт': 'site',
    'Искать': 'Search',
    'Добавить': 'Add',
    'поиск': 'search',

    'Плагины': 'Plugins',
    'Встроенные возможности браузера': 'Built-in browser features',
    'Блокировщик рекламы': 'Ad blocker',
    'Собственный блокировщик Open Browser. Убирает рекламные сети, баннеры и всплывающие окна.':
      'Open Browser’s own blocker. Removes ad networks, banners and pop-ups.',
    'Включён': 'On',
    'Выключен': 'Off',
    'Встроенный плагин': 'Built-in plugin',
    'Заблокировано рекламных запросов': 'Ad requests blocked',
    'Правила обновляются вместе с браузером.': 'Rules ship with the browser.',
    'Плагин работает внутри браузера и не требует установки. Он отключается для сайтов, которым вы доверяете.':
      'The plugin runs inside the browser and needs no installation. It is disabled for sites you trust.',
    'Плагины и блокировка рекламы': 'Plugins and ad blocking',

    'Медиа': 'Media',
    'Воспроизведение': 'Playback',
    'Пауза': 'Pause',
    'Играть': 'Play',
    'Выключить звук': 'Mute',
    'Включить звук': 'Unmute',
    'Картинка в картинке': 'Picture in picture',
    'Предыдущее медиа': 'Previous media',
    'Следующее медиа': 'Next media',
    'Назад на 10 секунд': 'Back 10 seconds',
    'Вперёд на 10 секунд': 'Forward 10 seconds',
    'Ничего не воспроизводится': 'Nothing is playing',

    'Боковая панель': 'Sidebar',
    'Положение панели': 'Sidebar position',
    'Элементы панели': 'Sidebar items',
    'Добавить ссылку': 'Add link',
    'Название': 'Title',
    'Ссылка': 'Link',
    'Добавить ссылку': 'Add link',
    'Удалить ссылку': 'Remove link',
    'Открыть помощника': 'Open assistant',
    'Открыть историю': 'Open history',
    'Открыть настройки': 'Open settings',
    'Открыть плагины': 'Open plugins',
    'Панель включена': 'Sidebar enabled',
    'Показывать боковую панель': 'Show sidebar',
    'положение и собственные ссылки': 'position and custom links',
    'появится внизу панели': 'appears at the bottom of the sidebar',
    'Слева': 'Left',
    'Справа': 'Right',

    'Неон': 'Neon',
    'киберпанк': 'cyberpunk',
    'Угли': 'Embers',
    'тёплый закат': 'warm sunset',
    'Кофе': 'Coffee',
    'крем и эспрессо': 'cream & espresso',
    'Матрица': 'Matrix',
    'зелёный терминал': 'green terminal',
    'Багрянец': 'Crimson',
    'тёмный рубин': 'dark ruby',
    'Дракула': 'Dracula',
    'сливовый сумрак': 'plum dusk',
    'Норд': 'Nord',
    'холодный север': 'cold north',
    'Графит': 'Graphite',
    'строгий монохром': 'strict monochrome',
    'Сакура': 'Sakura',
    'нежный лепесток': 'soft petal',
    'Лаванда': 'Lavender',
    'мягкий фиолет': 'soft violet',
    'Мята': 'Mint',
    'свежая прохлада': 'fresh cool',
    'Небо': 'Sky',
    'ясный день': 'clear day',
    'Карамель': 'Candy',
    'тёплый пломбир': 'warm ice cream',
    'Зима': 'Winter',
    'снежный вечер · обои': 'snowy evening · wallpaper',
    'Ночной город': 'Night City',
    'огни мегаполиса · обои': 'city lights · wallpaper',
    'Сияние': 'Aurora',
    'аврора над озером · обои': 'aurora over a lake · wallpaper',
    'Космос': 'Cosmos',
    'планета и звёзды · обои': 'planet & stars · wallpaper',
    'Закат': 'Sunset',
    'тёплое небо · обои': 'warm sky · wallpaper',
    'Море': 'Seaside',
    'маяк и волны · обои': 'lighthouse & waves · wallpaper',

    'Обои': 'Wallpaper',
    'фон новой вкладки': 'new tab background',
    'Как в теме': 'Theme default',
    'обои из выбранной темы': 'wallpaper from the active theme',
    'Без обоев': 'No wallpaper',
    'чистый фон темы': 'plain theme background',
    'Снег': 'Snow',
    'падающие снежинки на новой вкладке': 'falling snowflakes on the new tab',
    'Северное сияние': 'Aurora',
    'сияние над озером': 'glow over a lake',
    'Зимний вечер': 'Winter Evening',
    'снег и тёплый домик': 'snow & a warm cabin',
    'планета и туманности': 'planet & nebula',
    'тёплое небо и вода': 'warm sky & water',
    'маяк и лунная дорожка': 'lighthouse & moonlit sea',
    'огни мегаполиса': 'city lights',

    'Браузер по умолчанию': 'Default browser',
    'Сделать браузером по умолчанию': 'Make default browser',
    'Проверяем…': 'Checking…',
    'Open Browser уже браузер по умолчанию': 'Open Browser is already your default browser',
    'Open Browser не выбран браузером по умолчанию': 'Open Browser is not your default browser',
    'Регистрируем браузер…': 'Registering the browser…',
    'Открываем настройки Windows…': 'Opening Windows settings…',
    'Выберите Open Browser в разделе «Браузер по умолчанию»': 'Choose Open Browser under “Default apps”',
    'Не удалось зарегистрировать браузер': 'Could not register the browser',
    'Не поддерживается на этой системе': 'Not supported on this system',

    'Режим инкогнито': 'Incognito mode',
    'почта не добавлена': 'no email added',
    'Не удалось загрузить состояние': 'Could not load state',
    'Здравствуйте': 'Hello',
    'хранится локально': 'stored locally',
    'запись': 'entry',
    'записи': 'entries',
    'записей': 'entries',
    'файла': 'files',
    'файлов': 'files',
    'Свечение': 'Glow',
    'Автозаполнение': 'Autofill',
    'Работает режим «Картинка в картинке»': 'Picture-in-picture mode is on',
    'Воспроизвести': 'Play',
    'Звук': 'Sound',
    'Перемотка': 'Seek',
    'копировать': 'Copy'
  };

  const PHRASE_PATTERNS = [
    [/^Искать «(.+)»$/, 'Search for “$1”'],
    [/^С возвращением, (.+)$/, 'Welcome back, $1'],
    [/^Доступно обновление (.+)$/, 'Update $1 is available'],
    [/^Версия (.+) актуальна$/, 'Version $1 is up to date'],
    [/^Open Browser (.+) · откройте папку через «Проверить обновления»$/, 'Open Browser $1 · open the folder via “Check for updates”'],
    [/^(\d+) записей · хранится локально$/, '$1 entries · stored locally'],
    [/^(\d+) записи · хранится локально$/, '$1 entries · stored locally'],
    [/^(\d+) запись · хранится локально$/, '$1 entry · stored locally'],
    [/^(\d+) (файл|файла|файлов)$/, '$1 files'],
    [/^(.+) · (.+) из (.+) · (.+)$/, '$1 · $2 of $3 · $4'],
    [/^(.+) · с (.+)$/, '$1 · since $2'],
    [/^с (.+)$/, 'since $1'],
    [/^Пароль создан: (.+)$/, 'Password generated: $1'],
    [/^ИИ: (.+)$/, 'AI: $1']
  ];

  function phrasePatterns(lang) {
    if (lang === 'en') return PHRASE_PATTERNS;
    const item = OB_LOCALES[lang];
    if (!item || !Array.isArray(item.patterns)) return PHRASE_PATTERNS;
    return PHRASE_PATTERNS.map(([re], index) => [re, item.patterns[index] || PHRASE_PATTERNS[index][1]]);
  }

  const originalText = new WeakMap();
  const originalAttr = new WeakMap();
  const lastText = new WeakMap();
  const lastAttr = new WeakMap();

  function translateString(value) {
    const text = String(value == null ? '' : value);
    if (!text) return text;
    const lang = currentLang();
    if (lang === 'ru') return text;
    const lead = (text.match(/^\s*/) || [''])[0];
    const trail = (text.match(/\s*$/) || [''])[0];
    const core = text.trim();
    if (!core) return text;
    const dict = phraseDict(lang);
    if (dict && Object.prototype.hasOwnProperty.call(dict, core) && dict[core]) {
      return `${lead}${dict[core]}${trail}`;
    }
    if (lang !== 'en' && Object.prototype.hasOwnProperty.call(PHRASES, core)) {
      return `${lead}${PHRASES[core]}${trail}`;
    }
    for (const [re, replacement] of phrasePatterns(lang)) {
      if (re.test(core)) return `${lead}${core.replace(re, replacement)}${trail}`;
    }
    if (lang !== 'en') {
      for (const [re, replacement] of PHRASE_PATTERNS) {
        if (re.test(core)) return `${lead}${core.replace(re, replacement)}${trail}`;
      }
    }
    return text;
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    if (node.parentElement && node.parentElement.closest('script,style,textarea,[data-no-i18n]')) return;
    const value = node.nodeValue;
    if (!value || !value.trim()) return;
    if (lastText.get(node) === value) return;
    originalText.set(node, value);
    const next = translateString(value);
    lastText.set(node, next);
    if (next !== value) node.nodeValue = next;
  }

  function translateAttr(el, name) {
    if (!el || el.nodeType !== 1 || !el.hasAttribute(name)) return;
    const value = el.getAttribute(name);
    if (!value || !value.trim()) return;
    const key = `${name}:${value}`;
    if (lastAttr.get(el) === key) return;
    const stored = originalAttr.get(el) || {};
    if (!(name in stored)) stored[name] = value;
    originalAttr.set(el, stored);
    const next = translateString(value);
    lastAttr.set(el, `${name}:${next}`);
    if (next !== value) el.setAttribute(name, next);
  }

  function localizeNode(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (root.matches('script,style,textarea,[data-no-i18n]')) return;
    for (const name of ['title', 'placeholder', 'aria-label', 'alt']) translateAttr(root, name);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (node.nodeType === 3) translateTextNode(node);
      else if (node.nodeType === 1 && !node.matches('script,style,textarea,[data-no-i18n]')) {
        for (const name of ['title', 'placeholder', 'aria-label', 'alt']) translateAttr(node, name);
      }
      node = walker.nextNode();
    }
  }

  function restoreNode(root) {
    if (!root) return;
    const nodes = [];
    if (root.nodeType === 3) nodes.push(root);
    else if (root.nodeType === 1) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        nodes.push(node);
        node = walker.nextNode();
      }
      nodes.push(root);
    }
    for (const node of nodes) {
      if (node.nodeType === 3) {
        if (originalText.has(node)) node.nodeValue = originalText.get(node);
        lastText.delete(node);
      } else if (node.nodeType === 1) {
        const stored = originalAttr.get(node);
        if (stored) {
          for (const [name, value] of Object.entries(stored)) node.setAttribute(name, value);
        }
        lastAttr.delete(node);
      }
    }
  }

  let langObserver = null;

  function ensureLangObserver() {
    if (!langObserver) {
      langObserver = new MutationObserver((records) => {
        if (currentLang() === 'ru') return;
        langObserver.disconnect();
        for (const record of records) {
          if (record.type === 'characterData') translateTextNode(record.target);
          else if (record.type === 'attributes') translateAttr(record.target, record.attributeName);
          else {
            for (const node of record.addedNodes) localizeNode(node);
          }
        }
        observeLang();
      });
    }
    if (currentLang() !== 'ru') observeLang();
    else langObserver.disconnect();
  }

  function observeLang() {
    if (!langObserver || currentLang() === 'ru') return;
    langObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['title', 'placeholder', 'aria-label', 'alt']
    });
  }

  function applyLanguage() {
    const lang = currentLang();
    document.documentElement.lang = lang;
    /* Сначала возвращаем русские оригиналы, чтобы переключение работало
       и между двумя нерусскими языками (например, de → fr). */
    restoreNode(document.body);
    /* Тексты, которыми управляет JS, снова делаем русскими оригиналами —
       localizeNode ниже переведёт их на выбранный язык. */
    if (E.ntInput) E.ntInput.placeholder = I18N.ru.search;
    if (E.address) E.address.placeholder = I18N.ru.search;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = I18N.ru[el.dataset.i18n] ?? el.textContent;
    });
    const loginTitle = document.querySelector('.login-card h1');
    if (loginTitle) loginTitle.textContent = I18N.ru.loginTitle;
    const add = document.querySelector('#ntAddShortcut .ns-name');
    if (add) add.textContent = I18N.ru.shortcutAdd;
    if (lang !== 'ru') localizeNode(document.body);
    ensureLangObserver();
    if (S.tabs && S.tabs.length) renderTabs();
    updateProfileUI();
  }

  const S = {
    ready: false,
    started: false,
    profile: { name: '', email: '', emailVerified: false },
    settings: {
      engine: 'google',
      theme: 'system',
      wallpaper: 'auto',
      snow: true,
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
      plugins: { adblock: true },
      sidebar: { enabled: true, side: 'left', custom: [] },
      ai: { provider: 'gemini', width: 400, side: 'right', opacity: 100, compact: false }
    },
    history: [],
    searches: [],
    passwords: [],
    ai: { hasKey: {} },
    versions: {},
    update: {},
    tabs: [],
    activeId: null,
    incognito: false,
    tabIncrement: 0,
    sleepTimer: null,
    clockTimer: null,
    saveTimer: null,
    shieldTimer: null,
    modal: null,
    reveal: new Map(),
    media: new Map(),
    downloads: [],
    privacyTotal: 0,
    privacyNew: 0,
    systemScheme: 'dark',
    passPrompt: null,
    dismissedPass: new Set(),
    passTimer: null
  };

  const E = {};

  function cache() {
    [
      'login', 'loginForm', 'loginName', 'app', 'titlebar',
      'tabs', 'newTabBtn', 'modeChip',
      'btnBack', 'btnFwd', 'btnReload', 'btnHome',
      'omnibox', 'address', 'omniState', 'omniSuggest',
      'btnShield', 'shieldCount', 'btnDownloads', 'dlBadge',
      'btnAi', 'btnMenu',
      'progress', 'progressBar', 'work', 'viewport', 'frames', 'newtab', 'loadVeil',
      'errorLayer', 'errCode', 'errTitle', 'errDesc', 'errUrl', 'errRetry', 'errHome', 'errSearch',
      'ntForm', 'ntInput', 'ntSuggest', 'ntShortcuts', 'ntGreeting',
      'aiDock',
      'menu', 'menuAvatar', 'menuName', 'menuMail', 'menuHistoryCount', 'menuDownloadCount',
      'menuPassCount', 'incognitoToggle', 'incogSwitch', 'menuNewWindow',
      'winMin', 'winMax', 'winClose', 'modalRoot', 'toasts',
      'dlPanel', 'dlList', 'dlSummary', 'dlFolder', 'dlClear', 'dlClose',
      'savePass', 'spTitle', 'spSite', 'spLogin', 'spSave', 'spLater',
      'sidebar', 'sidebarList', 'sidebarSwitch', 'menuPluginState',
      'mediaIsland', 'miArt', 'miTitle', 'miMeta', 'miSeek', 'miPrev', 'miPlay',
      'miNext', 'miMute', 'miPip'
    ].forEach((id) => { E[id] = $(id); });
  }

  /* ================= утилиты ================= */

  function activeTab() {
    return S.tabs.find((tab) => tab.id === S.activeId) || null;
  }

  function engineUrl(query) {
    const engine = ENGINES[S.settings.engine] || ENGINES.google;
    return engine.url + encodeURIComponent(query);
  }

  function engineLabel() {
    return (ENGINES[S.settings.engine] || ENGINES.google).label;
  }

  function looksLikeUrl(value) {
    const text = value.trim();
    if (!text || /\s/.test(text)) return false;
    if (/^(https?|file|about|data):/i.test(text)) return true;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return true;
    if (/^localhost(:\d+)?([/?#].*)?$/i.test(text)) return true;
    if (/^[\wа-яё-]+(\.[\wа-яё-]+)+([/?#:].*)?$/i.test(text)) return true;
    return false;
  }

  function resolveInput(raw) {
    const text = String(raw || '').trim();
    if (!text) return '';
    if (/^(https?|file|about|data|mailto):/i.test(text)) return text;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text;
    if (looksLikeUrl(text)) return `https://${text}`;
    return engineUrl(text);
  }

  function displayUrl(url) {
    if (!url) return '';
    if (url === 'about:blank') return '';
    return url;
  }

  function prettyUrl(url) {
    try {
      const parsed = new URL(url);
      let tail = parsed.pathname + parsed.search;
      try {
        tail = decodeURI(tail);
      } catch {
        /* оставляем как есть */
      }
      if (tail === '/') tail = '';
      return `${parsed.hostname.replace(/^www\./, '')}${tail}`;
    } catch {
      return url;
    }
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  function safeUrl(value) {
    try {
      return new URL(value);
    } catch {
      return null;
    }
  }

  function timeLabel(ts) {
    return new Date(ts).toLocaleTimeString(localeTag(), {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function dayLabel(ts) {
    const date = new Date(ts);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (date.getTime() >= start) return L('Сегодня');
    if (date.getTime() >= start - 86400000) return L('Вчера');
    return date.toLocaleDateString(localeTag(), {
      day: 'numeric',
      month: 'long'
    });
  }

  function initials(name) {
    return (name || '?').trim().charAt(0).toUpperCase() || '?';
  }

  const pluralRulesCache = {};

  function plural(count, one, few, many) {
    const n = Math.abs(Number(count) || 0);
    let form = 'many';
    try {
      const lang = currentLang();
      if (typeof Intl !== 'undefined' && Intl.PluralRules) {
        if (!pluralRulesCache[lang]) pluralRulesCache[lang] = new Intl.PluralRules(localeTag(lang));
        const category = pluralRulesCache[lang].select(n);
        if (category === 'one') form = 'one';
        else if (category === 'few') form = 'few';
      }
    } catch {
      const n100 = n % 100;
      const n10 = n100 % 10;
      if (n10 === 1 && n100 !== 11) form = 'one';
      else if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) form = 'few';
    }
    const word = form === 'one' ? one : form === 'few' ? few : many;
    return L(word);
  }

  function prettySize(bytes) {
    const value = Number(bytes) || 0;
    const lang = currentLang();
    const units =
      lang === 'ru'
        ? ['Б', 'КБ', 'МБ', 'ГБ']
        : lang === 'en'
          ? ['B', 'KB', 'MB', 'GB']
          : (OB_LOCALES[lang] && OB_LOCALES[lang].units) || ['B', 'KB', 'MB', 'GB'];
    if (value < 1024) return `${value} ${units[0]}`;
    if (value < 1048576) return `${(value / 1024).toFixed(1)} ${units[1]}`;
    if (value < 1073741824) return `${(value / 1048576).toFixed(1)} ${units[2]}`;
    return `${(value / 1073741824).toFixed(2)} ${units[3]}`;
  }

  function normalizeHost(value) {
    let host = String(value || '').trim().toLowerCase();
    if (!host) return '';
    try {
      host = new URL(host.includes('://') ? host : `https://${host}`).hostname;
    } catch {
      /* оставляем как есть */
    }
    return host.replace(/^www\./, '');
  }

  /* ================= уведомления ================= */

  function toast({ kind = 'info', text = '', sub = '' } = {}) {
    const icons = {
      good: 'i-check',
      check: 'i-check',
      error: 'i-warn',
      warn: 'i-warn',
      download: 'i-download',
      key: 'i-key',
      info: 'i-info'
    };
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML =
      `<div class="ticon"><svg><use href="#${icons[kind] || 'i-info'}"/></svg></div>` +
      `<div><div class="ttext">${esc(text)}</div>${sub ? `<div class="tsub">${esc(sub)}</div>` : ''}</div>`;
    E.toasts.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, 3800);
    while (E.toasts.children.length > 4) E.toasts.firstElementChild.remove();
  }

  /* ================= снег на новой вкладке ================= */

  const snow = (() => {
    let layer = null;
    let ctx = null;
    let flakes = [];
    let raf = 0;
    let running = false;
    let enabled = true;
    let lastTs = 0;
    let width = 0;
    let height = 0;
    let time = 0;

    function ensure() {
      if (layer) return Boolean(ctx);
      if (!E.newtab) return false;
      layer = document.createElement('canvas');
      layer.className = 'nt-snow';
      layer.setAttribute('aria-hidden', 'true');
      const inner = E.newtab.querySelector('.nt-inner');
      if (inner) E.newtab.insertBefore(layer, inner);
      else E.newtab.appendChild(layer);
      ctx = layer.getContext('2d');
      return Boolean(ctx);
    }

    function measure() {
      if (!layer || !E.newtab) return;
      const rect = E.newtab.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
      height = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
      layer.width = Math.round(width * dpr);
      layer.height = Math.round(height * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function makeFlake(anywhere) {
      const depth = Math.random();
      return {
        x: Math.random() * (width + 80) - 40,
        y: anywhere ? Math.random() * height : -20 - Math.random() * 60,
        r: 1 + depth * 2.4,
        vy: 18 + depth * 46,
        drift: 8 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        sway: 0.5 + Math.random() * 1.1,
        alpha: 0.35 + depth * 0.5
      };
    }

    function seed() {
      const target = Math.max(28, Math.min(130, Math.round((width * height) / 17000)));
      flakes = [];
      for (let i = 0; i < target; i += 1) flakes.push(makeFlake(true));
    }

    function render(seconds) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        const x = flake.x + Math.sin(seconds * flake.sway + flake.phase) * flake.drift;
        ctx.beginPath();
        ctx.arc(x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${flake.alpha.toFixed(3)})`;
        ctx.shadowColor = 'rgba(255,255,255,.55)';
        ctx.shadowBlur = flake.r * 2.4;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }

    function frame(ts) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
      lastTs = ts;
      if (E.newtab && !E.newtab.hidden && ctx) {
        time += dt;
        const wind = 14 + Math.sin(time * 0.35) * 10;
        for (const flake of flakes) {
          flake.y += flake.vy * dt;
          flake.x += (wind * dt * flake.r) / 2.4;
          if (flake.y - flake.r > height + 6) {
            const next = makeFlake(false);
            flake.y = next.y;
            flake.x = Math.random() * (width + 80) - 40;
            flake.r = next.r;
            flake.vy = next.vy;
            flake.drift = next.drift;
            flake.phase = next.phase;
            flake.sway = next.sway;
            flake.alpha = next.alpha;
          }
          if (flake.x > width + 40) flake.x = -40;
          if (flake.x < -40) flake.x = width + 40;
        }
        render(ts / 1000);
      }
      raf = requestAnimationFrame(frame);
    }

    function onResize() {
      if (!running) return;
      measure();
      seed();
      if (S.settings.animations === false) render(0);
    }

    function start() {
      if (!enabled || running) return;
      if (!ensure()) return;
      running = true;
      lastTs = 0;
      measure();
      seed();
      window.removeEventListener('resize', onResize);
      window.addEventListener('resize', onResize);
      if (S.settings.animations === false) {
        render(0);
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener('resize', onResize);
      if (ctx) ctx.clearRect(0, 0, width, height);
    }

    function setEnabled(value) {
      enabled = value !== false;
      if (enabled) start();
      else stop();
    }

    function refresh() {
      if (!enabled || !running) return;
      if (S.settings.animations === false) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        measure();
        render(0);
      } else if (!raf) {
        lastTs = 0;
        raf = requestAnimationFrame(frame);
      }
    }

    return { setEnabled, refresh, start, stop };
  })();

  /* ================= тема ================= */

  function applySettings() {
    CBTheme.apply(S.settings, S.systemScheme);
    snow.setEnabled(S.settings.snow !== false);
    snow.refresh();

    const ai = S.settings.ai || {};
    if (E.aiDock) {
      const width = Math.min(560, Math.max(320, Number(ai.width) || 400));
      const opacity = Math.min(100, Math.max(70, Number(ai.opacity) || 100));
      E.aiDock.style.setProperty('--ai-width', `${width}px`);
      E.aiDock.style.setProperty('--ai-opacity', String(opacity / 100));
      E.aiDock.classList.toggle('left', ai.side === 'left');
      E.aiDock.classList.toggle('compact', ai.compact === true);
    }
    /* Набор нейросетей в панели: встроенные + свои ссылки. */
    if (window.CBAI && window.CBAI.configure) window.CBAI.configure(ai);

    applyLanguage();
    renderSidebar();
    if (E.menuPluginState) {
      E.menuPluginState.textContent = S.settings.plugins?.adblock === false ? 'OFF' : 'ON';
    }
  }

  function saveSettings(patch, immediate = false) {
    S.settings = { ...S.settings, ...patch, ai: { ...S.settings.ai, ...(patch.ai || {}) } };
    applySettings();
    renderShortcuts();
    clearTimeout(S.saveTimer);
    const push = () => {
      window.cb.state.setSettings({
        engine: S.settings.engine,
        theme: S.settings.theme,
        wallpaper: S.settings.wallpaper,
        snow: S.settings.snow,
        designCollapsed: S.settings.designCollapsed,
        accent: S.settings.accent,
        radius: S.settings.radius,
        textScale: S.settings.textScale,
        glow: S.settings.glow,
        grain: S.settings.grain,
        animations: S.settings.animations,
        autoFill: S.settings.autoFill,
        memorySaver: S.settings.memorySaver,
        blockTrackers: S.settings.blockTrackers,
        httpsOnly: S.settings.httpsOnly,
        blockThirdPartyCookies: S.settings.blockThirdPartyCookies,
        shortcuts: S.settings.shortcuts,
        language: S.settings.language,
        plugins: S.settings.plugins,
        sidebar: S.settings.sidebar,
        ai: S.settings.ai
      }).catch(() => {});
    };
    if (immediate) push();
    else S.saveTimer = setTimeout(push, 320);
  }

  /* ================= профиль ================= */

  function updateProfileUI() {
    const greetName = String(S.profile.name || '').trim();
    if (E.ntGreeting) {
      E.ntGreeting.textContent = greetName ? `${L('Здравствуйте')}, ${greetName}` : '';
      E.ntGreeting.hidden = !greetName;
    }
    E.menuName.textContent = S.profile.name || L('Гость');
    E.menuMail.textContent = L('Локальный профиль');
    E.menuAvatar.textContent = initials(S.profile.name);
    E.menuHistoryCount.textContent = String(S.history.length);
    E.menuPassCount.textContent = String(S.passwords.length);
    E.incogSwitch.classList.toggle('on', S.incognito);
  }

  function recordHistory(tab) {
    if (!tab || tab.incognito || tab.error) return;
    if (!tab.url || !/^https?:/i.test(tab.url)) return;
    window.cb.state
      .addHistory({ url: tab.url, title: tab.title || tab.url })
      .then((list) => {
        if (Array.isArray(list)) {
          S.history = list;
          E.menuHistoryCount.textContent = String(S.history.length);
        }
      })
      .catch(() => {});
    autoShortcut(tab);
  }

  function isServiceHost(host) {
    return /^(accounts|login|auth|signin|oauth|sso)\./.test(host) || host === 'accounts.google.com';
  }

  function autoShortcut(tab) {
    if (!tab || tab.incognito || tab.view !== 'web') return;
    if (!tab.url || !/^https?:/i.test(tab.url)) return;
    const host = hostOf(tab.url);
    if (!host || isServiceHost(host)) return;
    const list = S.settings.shortcuts || [];
    if (list.some((item) => normalizeHost(item.url) === host)) return;
    list.push({ url: `https://${host}/`, title: host, icon: tab.favicon || '' });
    if (list.length > 14) list.splice(0, list.length - 14);
    S.settings.shortcuts = list;
    saveSettings({ shortcuts: list });
    renderShortcuts();
  }

  function seedShortcuts() {
    const current = S.settings.shortcuts || [];
    const cleaned = current.filter((item) => !isServiceHost(normalizeHost(item.url)));
    if (cleaned.length !== current.length) {
      S.settings.shortcuts = cleaned;
      saveSettings({ shortcuts: cleaned }, true);
    }
    if (cleaned.length) return;
    const seen = new Set();
    const list = [];
    for (const item of S.history) {
      if (!item || !/^https?:/i.test(item.url)) continue;
      const host = hostOf(item.url);
      if (!host || seen.has(host) || isServiceHost(host)) continue;
      seen.add(host);
      list.push({ url: `https://${host}/`, title: host });
      if (list.length >= 6) break;
    }
    if (list.length) {
      S.settings.shortcuts = list;
      saveSettings({ shortcuts: list }, true);
    }
  }

  function hideLogin(instant = false) {
    E.login.classList.add('hide');
    if (instant) E.login.style.visibility = 'hidden';
    setTimeout(() => {
      if (E.login.classList.contains('hide')) E.login.style.visibility = 'hidden';
    }, 480);
  }

  function showLogin() {
    E.login.style.visibility = 'visible';
    E.login.classList.remove('hide');
    E.loginName.value = '';
    setTimeout(() => E.loginName.focus(), 250);
  }

  /* ================= вкладки ================= */

  function createTab(options = {}) {
    const tab = {
      id: `t${++S.tabIncrement}_${uid()}`,
      title: 'Новая вкладка',
      url: '',
      favicon: '',
      loading: false,
      view: 'newtab',
      error: null,
      webview: null,
      incognito: Boolean(options.incognito ?? S.incognito),
      lastActive: Date.now(),
      sleeping: false
    };
    S.tabs.push(tab);
    if (options.activate !== false) activateTab(tab.id);
    if (options.url) navigate(tab, options.url);
    return tab;
  }

  function closeTab(id) {
    const index = S.tabs.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const tab = S.tabs[index];
    if (tab.webview) {
      try {
        tab.webview.remove();
      } catch {
        /* уже удалена */
      }
    }
    S.media.delete(id);
    S.tabs.splice(index, 1);

    if (!S.tabs.length) {
      S.activeId = null;
      if (S.started) {
        window.cb.win.close();
        return;
      }
      createTab({ incognito: S.incognito });
      return;
    }
    if (S.activeId === id) {
      const next = S.tabs[Math.min(index, S.tabs.length - 1)];
      activateTab(next.id);
    } else {
      renderTabs();
      updateChrome();
    }
  }

  function scrollActiveTab() {
    if (!E.tabs) return;
    const el = E.tabs.querySelector('.tab.active');
    if (!el) return;
    try {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } catch {
      /* ignore */
    }
  }

  function activateTab(id) {
    const tab = S.tabs.find((item) => item.id === id);
    if (!tab) return;
    S.activeId = id;
    tab.lastActive = Date.now();
    if (tab.sleeping && tab.url) {
      tab.sleeping = false;
      createWebview(tab, tab.url);
    }
    renderTabs();
    updateChrome();
    requestAnimationFrame(scrollActiveTab);
    if (tab.webview && tab.view === 'web') {
      setTimeout(() => {
        try {
          tab.webview.focus();
        } catch {
          /* ignore */
        }
      }, 60);
    }
  }

  function siteLetter(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, '');
      const part = host.split('.').slice(-2, -1)[0] || host;
      return String(part || '?').charAt(0).toUpperCase();
    } catch {
      return '?';
    }
  }

  function siteHue(url) {
    let hash = 0;
    for (const char of String(url || '')) hash = (hash * 31 + char.charCodeAt(0)) % 360;
    return hash;
  }

  function renderTabs() {
    E.tabs.innerHTML = '';
    for (const tab of S.tabs) {
      const el = document.createElement('div');
      el.className = `tab${tab.id === S.activeId ? ' active' : ''}`;
      el.dataset.id = tab.id;
      el.title = tab.url ? `${tab.title}\n${tab.url}` : tab.title;

      const favicon = document.createElement('span');
      favicon.className = 'tab-favicon';
      if (tab.incognito) favicon.classList.add('incognito');

      if (tab.loading) {
        const spinner = document.createElement('span');
        spinner.className = 'tab-spinner';
        favicon.appendChild(spinner);
      } else if (tab.favicon && !tab.incognito) {
        const img = document.createElement('img');
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.src = tab.favicon;
        img.addEventListener('error', () => {
          img.remove();
          const letter = document.createElement('span');
          letter.className = 'tab-letter';
          letter.textContent = siteLetter(tab.url);
          letter.style.setProperty('--fav-hue', String(siteHue(tab.url)));
          favicon.appendChild(letter);
        });
        favicon.appendChild(img);
      } else if (tab.incognito) {
        favicon.innerHTML = '<svg><use href="#i-ghost"/></svg>';
      } else if (!tab.url) {
        favicon.innerHTML = '<svg><use href="#i-globe"/></svg>';
      } else {
        const letter = document.createElement('span');
        letter.className = 'tab-letter';
        letter.textContent = siteLetter(tab.url);
        letter.style.setProperty('--fav-hue', String(siteHue(tab.url)));
        favicon.appendChild(letter);
      }

      const title = document.createElement('span');
      title.className = 'tab-title';
      title.setAttribute('data-no-i18n', '');
      const fallbackTitle = L('Новая вкладка');
      title.textContent =
        !tab.title || tab.title === 'Новая вкладка' || tab.title === 'New tab'
          ? fallbackTitle
          : tab.title;

      const close = document.createElement('button');
      close.className = 'tab-close';
      close.dataset.close = tab.id;
      close.title = 'Закрыть вкладку';
      close.innerHTML = '<svg><use href="#i-close"/></svg>';

      el.append(favicon, title, close);
      E.tabs.appendChild(el);
    }
  }

  function refreshFavicon(tab) {
    if (!tab || tab.incognito || !tab.webview || tab.favicon || tab.faviconPending) return;
    const view = tab.webview;
    tab.faviconPending = true;
    const script =
      "(() => {" +
      "const links = [...document.querySelectorAll('link[rel~=\"icon\" i], link[rel=\"apple-touch-icon\" i], link[rel=\"mask-icon\" i]')];" +
      "const href = links.map((item) => item.href).filter(Boolean)[0];" +
      "return href || (location.protocol.startsWith('http') ? location.origin + '/favicon.ico' : '');" +
      "})()";
    view
      .executeJavaScript(script, true)
      .then((url) => {
        tab.faviconPending = false;
        if (!url || !tab.webview || tab.favicon) return;
        tab.favicon = url;
        renderTabs();
      })
      .catch(() => {
        tab.faviconPending = false;
      });
  }

  function createWebview(tab, url) {
    const existing = tab.webview;
    if (existing) {
      try {
        existing.remove();
      } catch {
        /* ignore */
      }
    }

    const wv = document.createElement('webview');
    wv.className = 'frame';
    wv.setAttribute('partition', tab.incognito ? 'incognito' : 'persist:codebrowser');
    wv.setAttribute('allowpopups', '');
    wv.setAttribute('src', url);
    wv.setAttribute('webpreferences', 'nativeWindowOpen=yes');
    E.frames.appendChild(wv);
    tab.webview = wv;

    wv.addEventListener('ipc-message', (event) => {
      if (event.channel === 'openbrowser:credentials') {
        offerPasswordSave(event.args && event.args[0]);
      } else if (event.channel === 'openbrowser:fingerprint') {
        const data = (event.args && event.args[0]) || {};
        window.cb.privacy.fingerprint(data.site || tab.url || '', data.kind || 'canvas').catch(() => {});
      }
    });

    wv.addEventListener('did-start-loading', () => {
      tab.loading = true;
      tab.error = null;
      tab.favicon = '';
      tab.faviconPending = false;
      if (tab.id === S.activeId) {
        E.errorLayer.hidden = true;
      }
      renderTabs();
      updateChrome();
    });

    wv.addEventListener('did-stop-loading', () => {
      tab.loading = false;
      recordHistory(tab);
      renderTabs();
      updateChrome();
      refreshFavicon(tab);
    });

    wv.addEventListener('did-fail-load', (event) => {
      if (!event.isMainFrame) return;
      if (event.errorCode === -3) return; // ERR_ABORTED — это нормально
      tab.loading = false;
      tab.error = {
        code: event.errorDescription || 'ERR_FAILED',
        description: event.errorDescription || '',
        url: event.validatedURL || tab.url
      };
      if (tab.id === S.activeId) showError(tab);
      renderTabs();
      updateChrome();
    });

    wv.addEventListener('page-title-updated', (event) => {
      tab.title = event.title || tab.title;
      renderTabs();
      updateChrome();
      recordHistory(tab);
    });

    wv.addEventListener('page-favicon-updated', (event) => {
      if (Array.isArray(event.favicons) && event.favicons[0]) {
        tab.favicon = event.favicons[0];
        renderTabs();
      } else {
        refreshFavicon(tab);
      }
    });

    const onNavigate = (url) => {
      if (!url) return;
      tab.url = url;
      tab.view = 'web';
      tab.error = null;
      if (tab.id === S.activeId) {
        E.errorLayer.hidden = true;
        setAddress(url);
        updateChrome();
      }
      renderTabs();
      recordHistory(tab);
    };

    wv.addEventListener('did-navigate', (event) => onNavigate(event.url));
    wv.addEventListener('did-navigate-in-page', (event) => {
      if (event.isMainFrame) onNavigate(event.url);
    });

    wv.addEventListener('dom-ready', () => {
      try {
        wv.insertCSS(
          '::-webkit-scrollbar{width:12px;height:12px;background:transparent}' +
          '::-webkit-scrollbar-thumb{background:rgba(130,130,142,.5);border:3px solid transparent;background-clip:padding-box;border-radius:999px;min-height:32px}' +
          '::-webkit-scrollbar-thumb:hover{background:rgba(140,140,152,.72);background-clip:padding-box;border:3px solid transparent}' +
          '::-webkit-scrollbar-corner{background:transparent}'
        ).catch(() => {});
      } catch {
        /* ignore */
      }
      updateChrome();
      refreshFavicon(tab);
    });

    wv.addEventListener('enter-html-full-screen', () => document.body.classList.add('web-fs'));
    wv.addEventListener('leave-html-full-screen', () => document.body.classList.remove('web-fs'));

    wv.addEventListener('destroyed', () => {
      tab.webview = null;
    });

    return wv;
  }

  function navigate(tab, raw, focus = true) {
    if (!tab) return;
    const text = String(raw || '').trim();
    if (!text) return;
    const url = resolveInput(text);
    if (!url) return;
    if (!looksLikeUrl(text)) {
      window.cb.state.addSearch(text).then((list) => {
        if (Array.isArray(list)) S.searches = list;
      }).catch(() => {});
    }
    if (tab.sleeping) tab.sleeping = false;
    tab.view = 'web';
    tab.url = url;
    tab.error = null;
    E.errorLayer.hidden = true;
    if (!tab.webview) createWebview(tab, url);
    else {
      try {
        const pending = tab.webview.loadURL(url);
        if (pending && typeof pending.catch === 'function') pending.catch(() => {});
      } catch {
        createWebview(tab, url);
      }
    }
    tab.lastActive = Date.now();
    if (tab.id === S.activeId) {
      setAddress(url);
      updateChrome();
    }
    renderTabs();
    if (focus && tab.id === S.activeId) {
      setTimeout(() => {
        if (tab.webview) {
          try {
            tab.webview.focus();
          } catch {
            /* ignore */
          }
        }
      }, 120);
    }
  }

  function goHome(tab = activeTab()) {
    if (!tab) return;
    if (tab.webview) {
      try {
        tab.webview.remove();
      } catch {
        /* ignore */
      }
    }
    tab.webview = null;
    tab.url = '';
    tab.view = 'newtab';
    tab.title = 'Новая вкладка';
    tab.error = null;
    tab.favicon = '';
    tab.loading = false;
    S.media.delete(tab.id);
    E.errorLayer.hidden = true;
    updateChrome();
    renderTabs();
    renderShortcuts();
    E.ntInput.focus();
  }

  function reloadActive() {
    const tab = activeTab();
    if (!tab) return;
    if (tab.webview) {
      tab.error = null;
      E.errorLayer.hidden = true;
      try {
        tab.webview.reload();
      } catch {
        if (tab.url) createWebview(tab, tab.url);
      }
    }
  }

  function setAddress(url) {
    if (document.activeElement === E.address) return;
    E.address.value = url || '';
  }

  function updateChrome() {
    const tab = activeTab();
    const isNewtab = !tab || tab.view === 'newtab';

    E.newtab.hidden = !isNewtab;
    if (isNewtab) {
      renderShortcuts();
      hideMediaIsland();
    }

    for (const item of S.tabs) {
      if (item.webview) {
        item.webview.classList.toggle('gone', item.id !== S.activeId || item.view === 'newtab');
      }
    }

    if (tab && tab.error) {
      showError(tab);
    } else {
      E.errorLayer.hidden = true;
    }

    const addrFocused = document.activeElement === E.address;
    if (!addrFocused) {
      E.address.value = !tab || isNewtab ? '' : displayUrl(tab.url);
    }

    let secure = 'globe';
    let secureClass = '';
    if (tab && tab.url) {
      if (/^https:/i.test(tab.url)) {
        secure = 'lock';
        secureClass = 'secure';
      } else if (/^http:/i.test(tab.url)) {
        secure = 'warn';
        secureClass = 'warn';
      }
    }
    E.omniState.className = `omni-state ${secureClass}`.trim();
    E.omniState.querySelector('use').setAttribute('href', `#i-${secure}`);

    let canBack = false;
    let canFwd = false;
    try {
      canBack = Boolean(tab && tab.webview && tab.webview.canGoBack());
      canFwd = Boolean(tab && tab.webview && tab.webview.canGoForward());
    } catch {
      /* ignore */
    }
    E.btnBack.disabled = !canBack;
    E.btnFwd.disabled = !canFwd;

    const loading = Boolean(tab && tab.loading);
    E.progress.classList.toggle('loading', loading);
    E.loadVeil.classList.toggle('on', loading && !isNewtab && !(tab && tab.error));

    const incog = Boolean(tab && tab.incognito);
    document.body.classList.toggle('incognito', incog);
    E.modeChip.hidden = !incog;
    E.incogSwitch.classList.toggle('on', S.incognito);

    E.menuHistoryCount.textContent = String(S.history.length);
    E.menuPassCount.textContent = String(S.passwords.length);
  }

  /* ================= ошибки ================= */

  const ERRORS = {
    ERR_NAME_NOT_RESOLVED: ['Сайт не найден', 'Не удалось найти такой адрес. Проверьте написание или подключение к интернету.'],
    ERR_INTERNET_DISCONNECTED: ['Нет подключения', 'Похоже, интернет пропал. Проверьте сеть и попробуйте снова.'],
    ERR_CONNECTION_REFUSED: ['Соединение отклонено', 'Сайт отклонил подключение. Возможно, он временно недоступен.'],
    ERR_CONNECTION_TIMED_OUT: ['Сайт не отвечает', 'Время ожидания истекло. Попробуйте обновить страницу.'],
    ERR_CONNECTION_RESET: ['Соединение сброшено', 'Соединение оборвалось. Попробуйте ещё раз.'],
    ERR_ADDRESS_UNREACHABLE: ['Адрес недоступен', 'Не удалось достучаться до сайта.'],
    ERR_CERT_AUTHORITY_INVALID: ['Небезопасный сертификат', 'Сайт использует сертификат, которому нельзя доверять.'],
    ERR_CERT_DATE_INVALID: ['Сертификат истёк', 'Защищённое соединение с этим сайтом невозможно.'],
    ERR_SSL_PROTOCOL_ERROR: ['Ошибка защищённого соединения', 'Сайт не смог установить безопасное соединение.'],
    ERR_EMPTY_RESPONSE: ['Пустой ответ', 'Сайт закрыл соединение, ничего не отправив.'],
    ERR_BLOCKED_BY_CLIENT: ['Заблокировано', 'Запрос был заблокирован.'],
    ERR_FAILED: ['Страница не загрузилась', 'Что-то пошло не так. Проверьте адрес и попробуйте снова.']
  };

  function showError(tab) {
    const error = tab.error;
    if (!error) return;
    const info = ERRORS[error.code] || ERRORS.ERR_FAILED;
    E.errCode.textContent = error.code || 'ERR_FAILED';
    E.errTitle.textContent = info[0];
    E.errDesc.textContent = info[1];
    E.errUrl.textContent = error.url || tab.url || '';
    E.errorLayer.hidden = false;
    E.loadVeil.classList.remove('on');
  }

  /* ================= инкогнито ================= */

  function toggleIncognito() {
    S.incognito = !S.incognito;
    closeMenu();
    if (S.incognito) {
      createTab({ incognito: true });
    } else {
      for (const tab of [...S.tabs]) {
        if (tab.incognito) closeTab(tab.id);
      }
      window.cb.state.clearIncognito().catch(() => {});
      if (!S.tabs.length) createTab({ incognito: false });
    }
    updateChrome();
  }

  /* ================= поиск и подсказки ================= */

  function recentQueries() {
    return (S.searches || []).map((item) => String(item.q || '')).filter(Boolean);
  }

  function suggestionsFor(query) {
    const q = String(query || '').trim();
    const items = [];
    const lower = q.toLowerCase();

    if (!q) {
      for (const value of recentQueries().slice(0, 6)) {
        items.push({ kind: 'query', title: value, value });
      }
      return items;
    }

    if (!looksLikeUrl(q)) {
      items.push({
        kind: 'search',
        title: `Искать «${q}»`,
        value: q
      });
    }

    const seen = new Set();
    const seenTitle = new Set();
    for (const value of recentQueries()) {
      if (items.length >= 7) break;
      if (!value.toLowerCase().includes(lower)) continue;
      if (value.toLowerCase() === lower) continue;
      if (seen.has(value.toLowerCase()) || seenTitle.has(value.toLowerCase())) continue;
      seen.add(value.toLowerCase());
      seenTitle.add(value.toLowerCase());
      items.push({ kind: 'query', title: value, value });
    }

    for (const item of S.history) {
      if (items.length >= 7) break;
      const title = item.title || item.url;
      if (!title.toLowerCase().includes(lower)) continue;
      if (seen.has(item.url) || seenTitle.has(title.toLowerCase())) continue;
      seen.add(item.url);
      seenTitle.add(title.toLowerCase());
      items.push({ kind: 'history', title, value: item.url });
    }

    return items;
  }

  function renderSuggest(container, query) {
    const items = suggestionsFor(query);
    if (!items.length) {
      container.hidden = true;
      container.innerHTML = '';
      container._items = [];
      return;
    }
    const iconFor = (kind) =>
      kind === 'history'
        ? '<svg><use href="#i-history"/></svg>'
        : kind === 'query'
          ? '<svg><use href="#i-clock"/></svg>'
          : '<svg><use href="#i-search"/></svg>';
    container.innerHTML = items
      .map(
        (item, index) =>
          `<button type="button" class="sugg plain" data-index="${index}">` +
          `${iconFor(item.kind)}` +
          `<div class="sugg-main"><div class="sugg-title">${esc(item.title)}</div></div>` +
          `</button>`
      )
      .join('');
    container._items = items;
    container.hidden = false;
    container.querySelectorAll('.sugg').forEach((button) => {
      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
        const item = items[Number(button.dataset.index)];
        if (item) chooseSuggestion(item);
      });
    });
  }

  function chooseSuggestion(item) {
    hideSuggest();
    if (!item) return;
    if (item.kind === 'history') {
      navigate(activeTab(), item.value);
    } else {
      window.cb.state.addSearch(item.value).then((list) => {
        if (Array.isArray(list)) S.searches = list;
      }).catch(() => {});
      navigate(activeTab(), engineUrl(item.value));
    }
  }

  function hideSuggest() {
    E.omniSuggest.hidden = true;
    E.ntSuggest.hidden = true;
    E.omniSuggest._items = [];
    E.ntSuggest._items = [];
  }

  function moveSuggestion(container, dir) {
    if (container.hidden) return;
    const buttons = [...container.querySelectorAll('.sugg')];
    if (!buttons.length) return;
    let index = buttons.findIndex((button) => button.classList.contains('sel'));
    buttons.forEach((button) => button.classList.remove('sel'));
    if (index < 0) index = dir > 0 ? 0 : buttons.length - 1;
    else index = (index + dir + buttons.length) % buttons.length;
    buttons[index].classList.add('sel');
    buttons[index].scrollIntoView({ block: 'nearest' });
  }

  function pickSelected(container) {
    const selected = container.querySelector('.sugg.sel');
    if (!selected) return null;
    return (container._items || [])[Number(selected.dataset.index)] || null;
  }

  /* ================= быстрые ссылки ================= */

  function renderShortcuts() {
    if (!E.ntShortcuts) return;
    const list = S.settings.shortcuts || [];
    const items = list
      .map((item) => {
        const host = hostOf(item.url) || normalizeHost(item.url) || item.url;
        const label = host || item.title || 'сайт';
        const letter = (label || '•').charAt(0).toUpperCase();
        const src = item.icon || (host ? `https://${host}/favicon.ico` : '');
        return (
          `<div class="nt-shortcut" data-url="${esc(item.url)}" title="${esc(item.url)}">` +
          `<button class="nt-shortcut-open" type="button" data-open-url="${esc(item.url)}">` +
          `<span class="ns-badge" data-letter="${esc(letter)}">` +
          (src
            ? `<img class="ns-icon" src="${esc(src)}" alt="" data-host="${esc(host)}" loading="lazy" />`
            : esc(letter)) +
          `</span>` +
          `<span class="ns-name">${esc(label)}</span>` +
          `</button>` +
          `<button class="nt-shortcut-del" type="button" data-del-url="${esc(item.url)}" title="Убрать">` +
          `<svg><use href="#i-close"/></svg></button>` +
          `</div>`
        );
      })
      .join('');
    E.ntShortcuts.innerHTML =
      items +
      `<button class="nt-shortcut add" id="ntAddShortcut" type="button" title="Добавить сайт">` +
      `<svg><use href="#i-plus"/></svg><span class="ns-name">${esc(t('shortcutAdd'))}</span></button>`;

    E.ntShortcuts.querySelectorAll('.ns-icon').forEach((img) => {
      img.addEventListener('error', () => {
        const badge = img.closest('.ns-badge');
        if (!badge) return;
        if (img.dataset.stage !== 'fallback') {
          img.dataset.stage = 'fallback';
          const host = img.dataset.host || '';
          img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
          return;
        }
        img.remove();
        badge.textContent = badge.dataset.letter || '•';
      });
    });
  }

  const SIDEBAR_ITEMS = [
    { key: 'ai', icon: 'i-spark', label: 'Помощник' },
    { key: 'history', icon: 'i-history', label: 'История' },
    { key: 'downloads', icon: 'i-download', label: 'Загрузки' },
    { key: 'passwords', icon: 'i-key', label: 'Пароли' },
    { key: 'plugins', icon: 'i-plug', label: 'Плагины' },
    { key: 'settings', icon: 'i-palette', label: 'Настройки' },
    { key: 'profile', icon: 'i-user', label: 'Профиль' }
  ];

  function renderSidebar() {
    if (!E.sidebar || !E.sidebarList) return;
    const cfg = S.settings.sidebar || {};
    const enabled = cfg.enabled !== false;
    E.sidebar.classList.toggle('visible', enabled);
    E.sidebar.classList.toggle('right', cfg.side === 'right');
    E.sidebar.setAttribute('aria-hidden', enabled ? 'false' : 'true');
    if (E.sidebarSwitch) E.sidebarSwitch.classList.toggle('on', enabled);
    const items = SIDEBAR_ITEMS.map(
      (item) =>
        `<button type="button" class="sidebar-btn" data-side="${item.key}" title="${esc(item.label)}">` +
        `<svg><use href="#${item.icon}"/></svg></button>`
    );
    const custom = Array.isArray(cfg.custom) ? cfg.custom : [];
    items.push('<span class="sidebar-sep"></span>');
    for (const link of custom) {
      const letter = String(link.title || hostOf(link.url) || '•').charAt(0).toUpperCase();
      const icon = link.icon
        ? `<img src="${esc(link.icon)}" alt="" />`
        : `<span style="font-size:.8rem;font-weight:600">${esc(letter)}</span>`;
      items.push(
        `<button type="button" class="sidebar-btn" data-side-url="${esc(link.url)}" title="${esc(link.title || link.url)}" data-no-i18n>${icon}</button>`
      );
    }
    items.push(
      `<button type="button" class="sidebar-btn" id="sidebarAdd" title="Добавить ссылку"><svg><use href="#i-plus"/></svg></button>`
    );
    E.sidebarList.innerHTML = items.join('');
  }

  function addShortcut() {
    let icon = '';
    const backdrop = openModal({
      title: 'Добавить сайт',
      body:
        `<div class="field"><label>Адрес сайта</label>` +
        `<input id="scUrl" placeholder="например, youtube.com" autocomplete="off" spellcheck="false" /></div>` +
        `<div class="field"><label>Значок</label>` +
        `<div class="icon-picker"><span class="icon-preview" id="scPreview"><svg><use href="#i-plus"/></svg></span>` +
        `<label class="btn sm" for="scIcon">Выбрать картинку</label>` +
        `<input id="scIcon" type="file" accept="image/*" hidden /></div></div>`,
      footer:
        `<div class="spacer"></div>` +
        `<button class="btn" data-close-2>Отмена</button>` +
        `<button class="btn primary" id="scSave">Добавить</button>`
    });
    const input = backdrop.querySelector('#scUrl');
    const file = backdrop.querySelector('#scIcon');
    const preview = backdrop.querySelector('#scPreview');

    file.addEventListener('change', () => {
      const picked = file.files && file.files[0];
      if (!picked) return;
      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 64;
          canvas.height = 64;
          const ctx = canvas.getContext('2d');
          const size = Math.min(image.width, image.height);
          ctx.drawImage(
            image,
            (image.width - size) / 2,
            (image.height - size) / 2,
            size,
            size,
            0,
            0,
            64,
            64
          );
          icon = canvas.toDataURL('image/png');
          preview.innerHTML = `<img src="${icon}" alt="" />`;
        };
        image.src = String(reader.result || '');
      };
      reader.readAsDataURL(picked);
    });

    const save = () => {
      const raw = input.value.trim();
      if (!raw) {
        input.focus();
        return;
      }
      const url = looksLikeUrl(raw) ? resolveInput(raw) : `https://${raw.replace(/^\/+/, '')}`;
      const host = hostOf(url);
      if (!host) {
        toast({ kind: 'error', text: 'Не похоже на адрес сайта' });
        return;
      }
      const list = S.settings.shortcuts || [];
      if (!list.some((item) => normalizeHost(item.url) === host)) {
        list.push({ url: `https://${host}/`, title: host, icon });
        saveSettings({ shortcuts: list }, true);
        renderShortcuts();
      }
      closeModal();
      toast({ kind: 'good', text: 'Ссылка добавлена', sub: host });
    };
    backdrop.querySelector('#scSave').addEventListener('click', save);
    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        save();
      }
    });
    setTimeout(() => input.focus(), 80);
  }

  /* ================= меню ================= */

  function openMenu() {
    E.menu.classList.add('open');
    E.menu.setAttribute('aria-hidden', 'false');
  }

  function closeMenu() {
    E.menu.classList.remove('open');
    E.menu.setAttribute('aria-hidden', 'true');
  }

  /* ================= модальные окна ================= */

  function closeModal() {
    if (!S.modal) return;
    S.modal.remove();
    S.modal = null;
  }

  function openModal({ title, sub = '', body = '', footer = '', cls = '' }) {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML =
      `<div class="modal ${cls}" role="dialog" aria-modal="true">` +
      `<div class="modal-head"><div><div class="mtitle">${esc(title)}</div>` +
      (sub ? `<div class="msub">${esc(sub)}</div>` : '') +
      `</div><button class="iconbtn" data-modal-close title="Закрыть"><svg><use href="#i-close"/></svg></button></div>` +
      `<div class="modal-body">${body}</div>` +
      (footer ? `<div class="modal-foot">${footer}</div>` : '') +
      `</div>`;
    backdrop.addEventListener('mousedown', (event) => {
      if (event.target === backdrop) closeModal();
    });
    backdrop.querySelector('[data-modal-close]').addEventListener('click', closeModal);
    E.modalRoot.appendChild(backdrop);
    S.modal = backdrop;
    return backdrop;
  }

  /* ---------- история ---------- */

  function historyCountLabel(count) {
    const n = Number(count) || 0;
    const word = plural(n, 'запись', 'записи', 'записей');
    return `${n} ${word} · ${L('хранится локально')}`;
  }

  const HISTORY_RANGES = [
    ['minute', 'за минуту'],
    ['hour', 'за час'],
    ['today', 'за сегодня'],
    ['week', 'за неделю'],
    ['month', 'за месяц'],
    ['year', 'за год'],
    ['all', 'за всё время']
  ];

  function openHistory() {
    closeMenu();
    const backdrop = openModal({
      title: 'История',
      sub: historyCountLabel(S.history.length),
      cls: 'wide',
      body:
        `<div class="field"><input id="histSearch" placeholder="Поиск по истории…" autocomplete="off" /></div>` +
        `<div class="list" id="histList"></div>`,
      footer:
        `<div class="hist-menu">` +
        `<button class="btn danger" id="histClear">Очистить историю</button>` +
        `<div class="hist-pop" id="histPop" hidden>` +
        `<div class="hint" style="padding:4px 10px 8px">Удалить записи за период</div>` +
        HISTORY_RANGES.map(
          ([key, label]) => `<button type="button" data-range="${key}"><span>${label}</span></button>`
        ).join('') +
        `<label class="hint" style="display:flex;gap:8px;align-items:flex-start;padding:9px 10px;border-top:1px solid var(--border-soft);margin-top:4px">` +
        `<input type="checkbox" id="histData" checked style="margin-top:2px;accent-color:var(--accent)" />` +
        `<span>Также удалить запросы, cookie и данные сайтов. Сайты забудут вас. Это действие нельзя отменить.</span></label>` +
        `</div></div>` +
        `<div class="spacer"></div>` +
        `<button class="btn" data-close-2>Закрыть</button>`
    });

    const list = backdrop.querySelector('#histList');
    const search = backdrop.querySelector('#histSearch');
    const sub = backdrop.querySelector('.msub');

    const updateSub = () => {
      if (sub) sub.textContent = historyCountLabel(S.history.length);
      if (sub) localizeNode(sub);
    };

    const render = (filter = '') => {
      const lower = filter.trim().toLowerCase();
      const items = S.history.filter(
        (item) =>
          !lower ||
          (item.title || '').toLowerCase().includes(lower) ||
          item.url.toLowerCase().includes(lower)
      );
      if (!items.length) {
        list.innerHTML =
          `<div class="empty"><svg><use href="#i-history"/></svg>` +
          `<div class="et">${filter ? 'Ничего не найдено' : 'История пока пуста'}</div>` +
          `<div class="ed">${filter ? 'Попробуйте другой запрос' : 'Страницы, которые вы открываете, появятся здесь'}</div></div>`;
        return;
      }
      let html = '';
      let lastDay = '';
      for (const item of items) {
        const day = dayLabel(item.ts);
        if (day !== lastDay) {
          html += `<div class="list-day">${esc(day)}</div>`;
          lastDay = day;
        }
        const host = safeUrl(item.url)?.hostname || '';
        html +=
          `<div class="hrow" data-url="${esc(item.url)}" data-id="${item.id}">` +
          `<div class="hfav">${esc((host || '•').charAt(0).toUpperCase())}</div>` +
          `<div class="hmain"><div class="htitle" data-no-i18n>${esc(item.title || item.url)}</div>` +
          `<div class="hurl" data-no-i18n>${esc(prettyUrl(item.url))}</div></div>` +
          `<div class="hmeta">${timeLabel(item.ts)}</div>` +
          `<button class="iconbtn sm" data-del="${item.id}" title="Удалить"><svg><use href="#i-trash"/></svg></button>` +
          `</div>`;
      }
      list.innerHTML = html;
    };

    render();
    updateSub();

    search.addEventListener('input', () => render(search.value));

    list.addEventListener('click', async (event) => {
      const del = event.target.closest('[data-del]');
      if (del) {
        event.stopPropagation();
        await window.cb.state.deleteHistory(del.dataset.del).catch(() => {});
        S.history = S.history.filter((item) => item.id !== del.dataset.del);
        updateProfileUI();
        render(search.value);
        updateSub();
        return;
      }
      const row = event.target.closest('.hrow');
      if (row && row.dataset.url) {
        closeModal();
        navigate(activeTab(), row.dataset.url);
      }
    });

    const clearBtn = backdrop.querySelector('#histClear');
    const pop = backdrop.querySelector('#histPop');
    clearBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      pop.hidden = !pop.hidden;
    });
    pop.addEventListener('click', async (event) => {
      event.stopPropagation();
      const range = event.target.closest('[data-range]');
      if (!range) return;
      const clearData = Boolean(backdrop.querySelector('#histData')?.checked);
      pop.hidden = true;
      try {
        const result = await window.cb.state.clearHistory(range.dataset.range, clearData);
        S.history = (result && result.history) || [];
        if (result && Array.isArray(result.searches)) S.searches = result.searches;
      } catch {
        S.history = [];
        S.searches = [];
      }
      updateProfileUI();
      render(search.value);
      updateSub();
      toast({
        kind: 'good',
        text: clearData ? 'История и данные сайтов очищены' : 'История очищена'
      });
    });
    backdrop.addEventListener('click', (event) => {
      if (!pop.hidden && !event.target.closest('.hist-menu')) pop.hidden = true;
    });

    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
    setTimeout(() => search.focus(), 80);
  }

  /* ---------- пароли ---------- */

  function openPasswords() {
    closeMenu();
    S.reveal = new Map();
    const backdrop = openModal({
      title: 'Пароли',
      sub: 'надёжно хранятся на этом компьютере',
      cls: 'wide',
      body:
        `<div class="pass-note">` +
        `<div class="pn-icon"><svg><use href="#i-key"/></svg></div>` +
        `<div><b>Open Browser предложит сохранить пароль сам</b>` +
        `<span>После входа на сайт внизу появится небольшое окно. Нажмите «Сохранить» — и в следующий раз пароль подставится автоматически.</span></div>` +
        `</div>` +
        `<div class="pass-gen">` +
        `<div style="flex:1;min-width:150px"><div class="hint" style="margin:0">Надёжный пароль</div>` +
        `<div class="pass-gen-output" id="passGenOut">—</div></div>` +
        `<button class="btn sm" id="passGenNew">Создать пароль</button>` +
        `<button class="btn sm primary" id="passGenCopy">Скопировать</button>` +
        `</div>` +
        `<div class="list" id="passList"></div>`,
      footer: `<button class="btn" data-close-2>Готово</button>`
    });

    const list = backdrop.querySelector('#passList');
    const genOut = backdrop.querySelector('#passGenOut');
    const makePassword = () => {
      const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
      const lower = 'abcdefghijkmnopqrstuvwxyz';
      const digits = '23456789';
      const symbols = '@#$%&*+-_=?!';
      const pick = (set) => set[Math.floor(Math.random() * set.length)];
      const block = (set, n) => Array.from({ length: n }, () => pick(set)).join('');
      const rand = (min, max) => String(Math.floor(min + Math.random() * (max - min + 1)));
      return (
        pick(upper) + rand(100, 999) + pick(symbols) + '-' +
        block(lower, 4) + rand(1000, 9999) + block(lower, 2) + '-' + pick(upper)
      );
    };
    const regenerate = () => {
      if (!genOut) return;
      genOut.textContent = makePassword();
    };
    regenerate();
    backdrop.querySelector('#passGenNew').addEventListener('click', regenerate);
    backdrop.querySelector('#passGenCopy').addEventListener('click', async () => {
      const value = genOut ? genOut.textContent : '';
      if (!value || value === '—') return;
      await navigator.clipboard.writeText(value).catch(() => {});
      toast({ kind: 'good', text: 'Пароль создан и скопирован' });
    });

    const render = () => {
      if (!S.passwords.length) {
        list.innerHTML =
          `<div class="empty"><svg><use href="#i-key"/></svg>` +
          `<div class="et">Паролей пока нет</div>` +
          `<div class="ed">Open Browser предложит сохранить пароль сам, когда вы войдёте на сайт</div></div>`;
        return;
      }
      list.innerHTML = S.passwords
        .map((item) => {
          const revealed = S.reveal.get(item.id);
          const site = item.site || '';
          return (
            `<div class="prow" data-id="${item.id}">` +
            `<div class="psite-badge">${esc(site.charAt(0) || '•')}</div>` +
            `<div class="pmain"><div class="psite">${esc(site)}</div>` +
            `<div class="plogin">${esc(item.login || 'без логина')} · ${revealed ? `<span style="color:var(--text-dim)">${esc(revealed)}</span>` : '••••••••'}</div></div>` +
            `<div class="pacts">` +
            `<button class="iconbtn sm" data-reveal="${item.id}" title="${revealed ? 'Скрыть' : 'Показать'}"><svg><use href="#i-${revealed ? 'eye-off' : 'eye'}"/></svg></button>` +
            `<button class="iconbtn sm" data-copy="${item.id}" title="Копировать пароль"><svg><use href="#i-copy"/></svg></button>` +
            `<button class="iconbtn sm" data-open-site="${esc(site)}" title="Открыть сайт"><svg><use href="#i-external"/></svg></button>` +
            `<button class="iconbtn sm" data-del="${item.id}" title="Удалить"><svg><use href="#i-trash"/></svg></button>` +
            `</div></div>`
          );
        })
        .join('');
    };

    render();

    list.addEventListener('click', async (event) => {
      const revealBtn = event.target.closest('[data-reveal]');
      if (revealBtn) {
        const id = revealBtn.dataset.reveal;
        if (S.reveal.has(id)) S.reveal.delete(id);
        else {
          const value = await window.cb.state.revealPassword(id).catch(() => '');
          S.reveal.set(id, value);
        }
        render();
        return;
      }
      const copyBtn = event.target.closest('[data-copy]');
      if (copyBtn) {
        const id = copyBtn.dataset.copy;
        let value = S.reveal.get(id);
        if (!value) value = await window.cb.state.revealPassword(id).catch(() => '');
        if (value) {
          await navigator.clipboard.writeText(value).catch(() => {});
          toast({ kind: 'good', text: 'Пароль скопирован' });
        }
        return;
      }
      const openBtn = event.target.closest('[data-open-site]');
      if (openBtn) {
        closeModal();
        navigate(activeTab(), openBtn.dataset.openSite);
        return;
      }
      const delBtn = event.target.closest('[data-del]');
      if (delBtn) {
        await window.cb.state.deletePassword(delBtn.dataset.del).catch(() => {});
        S.passwords = S.passwords.filter((item) => item.id !== delBtn.dataset.del);
        S.reveal.delete(delBtn.dataset.del);
        render();
        updateProfileUI();
        toast({ kind: 'info', text: 'Пароль удалён' });
      }
    });

    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
  }

  /* ---------- автосохранение пароля ---------- */

  function hidePassPrompt() {
    clearTimeout(S.passTimer);
    E.savePass.hidden = true;
    S.passPrompt = null;
  }

  function offerPasswordSave(payload) {
    if (!payload || !payload.password) return;
    const site = normalizeHost(payload.site || payload.url);
    if (!site) return;
    const login = String(payload.login || '').trim();
    const key = `${site}|${login}|${payload.password}`;
    if (S.dismissedPass.has(key)) return;
    const existing = S.passwords.find((item) => item.site === site && item.login === login);
    if (S.passPrompt && S.passPrompt.key === key) return;

    S.passPrompt = { site, login, password: payload.password, key, update: Boolean(existing) };
    if (E.spTitle) E.spTitle.textContent = existing ? 'Обновить пароль?' : 'Сохранить пароль?';
    E.spSite.textContent = site;
    E.spLogin.textContent = login || 'без логина';
    E.savePass.hidden = false;
    clearTimeout(S.passTimer);
    S.passTimer = setTimeout(() => {
      if (S.passPrompt && S.passPrompt.key === key) {
        S.dismissedPass.add(key);
        hidePassPrompt();
      }
    }, 30000);
  }

  async function saveOfferedPassword() {
    if (!S.passPrompt) return;
    const { site, login, password, key } = S.passPrompt;
    try {
      const result = await window.cb.state.addPassword({ site, login, password });
      const existing = S.passwords.findIndex((item) => item.site === site && item.login === login);
      const entry = { id: result.id, site, login, hasSecret: true, createdAt: new Date().toISOString() };
      if (existing >= 0) S.passwords[existing] = entry;
      else S.passwords.unshift(entry);
      S.dismissedPass.add(key);
      hidePassPrompt();
      updateProfileUI();
      toast({ kind: 'good', text: 'Пароль сохранён', sub: site });
    } catch (error) {
      toast({ kind: 'error', text: 'Не удалось сохранить пароль', sub: error.message });
    }
  }

  /* ---------- профиль и почта ---------- */

  function openProfile() {
    closeMenu();
    const created = S.profile.createdAt
      ? new Date(S.profile.createdAt).toLocaleDateString(localeTag(), {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        })
      : '—';
    const backdrop = openModal({
      title: 'Профиль',
      sub: 'локальный аккаунт Open Browser',
      body:
        `<div class="profile-hero">` +
        `<div class="avatar">${esc(initials(S.profile.name))}</div>` +
        `<div><div class="pn" data-no-i18n>${esc(S.profile.name || 'Гость')}</div>` +
        `<div class="pe">с ${esc(created)}</div></div>` +
        `</div>` +
        `<div class="field"><label>Имя</label><input id="profName" maxlength="32" value="${esc(S.profile.name)}" placeholder="Как к вам обращаться" /></div>` +
        `<div class="hint">Профиль хранится только на этом компьютере.</div>`,
      footer:
        `<button class="btn ghost" id="profSwitch">Сменить пользователя</button>` +
        `<div class="spacer"></div>` +
        `<button class="btn" data-close-2>Отмена</button>` +
        `<button class="btn primary" id="profSave">Сохранить</button>`
    });

    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
    backdrop.querySelector('#profSwitch').addEventListener('click', () => {
      closeModal();
      showLogin();
    });

    backdrop.querySelector('#profSave').addEventListener('click', async () => {
      const name = backdrop.querySelector('#profName').value.trim();
      if (!name) {
        toast({ kind: 'error', text: 'Имя не может быть пустым' });
        return;
      }
      try {
        S.profile = await window.cb.state.setProfile({ name });
      } catch {
        S.profile = { ...S.profile, name };
      }
      updateProfileUI();
      closeModal();
      toast({ kind: 'good', text: 'Профиль обновлён', sub: name });
    });

    setTimeout(() => backdrop.querySelector('#profName').focus(), 80);
  }

  /* ---------- настройки ---------- */

  function themeCards(current) {
    const entries = [
      ['system', 'Системная', 'как в системе', 'i-monitor', '', false],
      ...Object.entries(CBTheme.PRESETS).map(([key, preset]) => {
        const hasWp = Boolean(preset.wallpaper && CBTheme.WALLPAPERS[preset.wallpaper]);
        const style = hasWp
          ? `background:linear-gradient(135deg, ${preset.preview[0]}66, ${preset.preview[1]}cc), url("${CBTheme.wallpaperUrl(preset.wallpaper)}") center/cover`
          : `background:linear-gradient(135deg, ${preset.preview[0]}, ${preset.preview[1]})`;
        return [key, preset.label, preset.note, '', style, hasWp];
      })
    ];
    return entries
      .map(
        ([key, label, note, icon, style, hasWp]) =>
          `<button type="button" class="preset${current.theme === key ? ' active' : ''}${hasWp ? ' wp' : ''}" data-theme="${key}">` +
          `<span class="swatch theme-swatch ${key}"${style ? ` style="${style}"` : ''}>` +
          (icon ? `<svg><use href="#${icon}"/></svg>` : '') +
          `</span>` +
          `<span class="plabel">${label}</span>` +
          `<span class="pnote">${note}</span>` +
          `</button>`
      )
      .join('');
  }

  function wallpaperCards(current) {
    const choice = typeof current.wallpaper === 'string' ? current.wallpaper : 'auto';
    const entries = [
      ['auto', 'Как в теме', 'обои из выбранной темы', 'i-palette', 'plain'],
      ['none', 'Без обоев', 'чистый фон темы', 'i-monitor', 'plain'],
      ...Object.entries(CBTheme.WALLPAPERS).map(([key, item]) => [
        key,
        item.label,
        item.note,
        '',
        `background-image:url('${CBTheme.wallpaperUrl(key)}')`
      ])
    ];
    return entries
      .map(([key, label, note, icon, extra]) => {
        const isStyle = typeof extra === 'string' && extra.startsWith('background-image');
        const thumbClass = isStyle ? 'wp-thumb' : `wp-thumb ${extra}`;
        return (
          `<button type="button" class="wp-card${choice === key ? ' active' : ''}" data-wallpaper="${key}">` +
          `<span class="${thumbClass}"${isStyle ? ` style="${extra}"` : ''}>` +
          (icon ? `<svg><use href="#${icon}"/></svg>` : '') +
          `</span>` +
          `<span class="plabel">${label}</span>` +
          `<span class="pnote">${note}</span>` +
          `</button>`
        );
      })
      .join('');
  }

  function openSettings(section) {
    closeMenu();
    const current = S.settings;
    const themeHtml = themeCards(current);
    const wallpaperHtml = wallpaperCards(current);

    const engineOptions = Object.entries(ENGINES)
      .map(([key, engine]) => `<option value="${key}"${current.engine === key ? ' selected' : ''}>${engine.label}</option>`)
      .join('');

    const languageOptions = LANGUAGES.map(
      ([key, label]) =>
        `<option value="${key}"${(current.language || 'ru') === key ? ' selected' : ''}>${label}</option>`
    ).join('');

    const designCollapsed = current.designCollapsed === true;
    const body =
      `<div class="settings-section" id="section-design">` +
      `<div class="section-head"><h3>Тема</h3>` +
      `<button type="button" class="section-toggle" id="toggleDesign" aria-expanded="${designCollapsed ? 'false' : 'true'}" aria-controls="designCollapse" title="${designCollapsed ? 'Показать темы' : 'Свернуть темы'}">` +
      `<span class="section-toggle-text">${designCollapsed ? 'Показать темы' : 'Свернуть темы'}</span>` +
      `<svg class="section-chev"><use href="#i-chev"/></svg></button></div>` +
      `<div class="design-collapse${designCollapsed ? ' collapsed' : ''}" id="designCollapse"><div class="design-collapse-inner">` +
      `<div class="presets">${themeHtml}</div>` +
      `<h3 style="margin-top:16px">Обои</h3>` +
      `<div class="d" style="font-size:.67rem;color:var(--muted);margin:-4px 0 6px;line-height:1.4">фон новой вкладки</div>` +
      `<div class="wp-grid">${wallpaperHtml}</div>` +
      `</div></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Скругление</div><div class="d">форма панелей и кнопок</div></div>` +
      `<input type="range" class="slider" id="setRadius" min="8" max="26" step="1" value="${Number(current.radius)}" />` +
      `<span class="slider-val" id="radiusVal">${Number(current.radius)}</span></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Размер текста</div><div class="d">масштаб интерфейса</div></div>` +
      `<input type="range" class="slider" id="setScale" min="0.85" max="1.2" step="0.05" value="${Number(current.textScale)}" />` +
      `<span class="slider-val" id="scaleVal">${Math.round(Number(current.textScale) * 100)}%</span></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Свечение фона</div><div class="d">мягкие цветные ореолы</div></div>` +
      `<button class="switch${current.glow ? ' on' : ''}" data-flag="glow" aria-label="Свечение"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Зерно</div><div class="d">лёгкая плёночная текстура</div></div>` +
      `<button class="switch${current.grain ? ' on' : ''}" data-flag="grain" aria-label="Зерно"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Анимации</div><div class="d">плавные переходы</div></div>` +
      `<button class="switch${current.animations ? ' on' : ''}" data-flag="animations" aria-label="Анимации"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Снег</div><div class="d">падающие снежинки на новой вкладке</div></div>` +
      `<button class="switch${current.snow !== false ? ' on' : ''}" data-flag="snow" aria-label="Снег"></button></div>` +
      `</div>` +

      `<div class="settings-section" id="section-browser">` +
      `<h3>Браузер</h3>` +
      `<div class="set-row"><div class="txt"><div class="t">Поисковая система</div><div class="d">для запросов из адресной строки</div></div>` +
      `<select id="setEngine" class="engine-select">${engineOptions}</select></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Язык интерфейса</div><div class="d">подписи меню и подсказок</div></div>` +
      `<select id="setLanguage" class="engine-select">${languageOptions}</select></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Браузер по умолчанию</div><div class="d default-status" id="defaultBrowserStatus">Проверяем…</div></div>` +
      `<button class="btn sm" id="setDefaultBrowser">Сделать браузером по умолчанию</button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Автозаполнение паролей</div><div class="d">подставлять сохранённые данные на сайтах</div></div>` +
      `<button class="switch${current.autoFill ? ' on' : ''}" data-flag="autoFill" aria-label="Автозаполнение"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Экономия памяти</div><div class="d">усыплять неактивные вкладки через 20 минут</div></div>` +
      `<button class="switch${current.memorySaver ? ' on' : ''}" data-flag="memorySaver" aria-label="Экономия памяти"></button></div>` +
      `</div>` +

      `<div class="settings-section" id="section-privacy">` +
      `<h3>Защита</h3>` +
      `<div class="set-row"><div class="txt"><div class="t">Блокировка трекеров</div><div class="d">реклама и счётчики не загружаются</div></div>` +
      `<button class="switch${current.blockTrackers ? ' on' : ''}" data-flag="blockTrackers" aria-label="Блокировка трекеров"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Только HTTPS</div><div class="d">по возможности переходить на защищённый протокол</div></div>` +
      `<button class="switch${current.httpsOnly ? ' on' : ''}" data-flag="httpsOnly" aria-label="Только HTTPS"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Блокировать сторонние cookie</div><div class="d">сайты не смогут следить между страницами</div></div>` +
      `<button class="switch${current.blockThirdPartyCookies ? ' on' : ''}" data-flag="blockThirdPartyCookies" aria-label="Сторонние cookie"></button></div>` +
      `</div>` +

      `<div class="settings-section" id="section-ai">` +
      `<h3>Провайдер ИИ</h3>` +
      (() => {
        const services = aiServiceList();
        const active = services.some((item) => item.id === current.ai?.provider) ? current.ai.provider : services[0].id;
        return (
          `<div class="set-row"><div class="txt"><div class="t">Помощник</div><div class="d">какой сервис открывать в панели</div></div>` +
          `<select id="setAiProvider" class="engine-select">` +
          services
            .map((item) => `<option value="${esc(item.id)}"${item.id === active ? ' selected' : ''}>${esc(item.label)}</option>`)
            .join('') +
          `</select></div>`
        );
      })() +
      `<div class="set-row"><div class="txt"><div class="t">Нейросети в панели</div><div class="d">выбрать, какие ИИ показывать в переключателе, или добавить свою</div></div>` +
      `<button class="btn sm" id="openAiChooser">Выбрать</button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Оформление панели</div><div class="d">ширина, сторона и прозрачность</div></div>` +
      `<button class="btn sm" id="openAiSettings">Открыть</button></div>` +
      `</div>` +

      `<div class="settings-section" id="section-sidebar">` +
      `<h3>Боковая панель</h3>` +
      `<div class="set-row"><div class="txt"><div class="t">Показывать боковую панель</div><div class="d">быстрый доступ к разделам</div></div>` +
      `<button class="switch${current.sidebar?.enabled !== false ? ' on' : ''}" data-flag="sidebarEnabled" aria-label="Боковая панель"></button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Положение панели</div><div class="d">слева или справа</div></div>` +
      `<select id="setSidebarSide" class="engine-select"><option value="left"${current.sidebar?.side === 'right' ? '' : ' selected'}>Слева</option><option value="right"${current.sidebar?.side === 'right' ? ' selected' : ''}>Справа</option></select></div>` +
      `<button class="btn sm" id="openSidebarSettings">Добавить ссылки в панель</button>` +
      `</div>` +

      `<div class="settings-section" id="section-plugins">` +
      `<h3>Плагины</h3>` +
      `<div class="set-row"><div class="txt"><div class="t">Блокировщик рекламы</div><div class="d">встроенный плагин Open Browser</div></div>` +
      `<button class="switch${current.plugins?.adblock !== false ? ' on' : ''}" data-flag="adblock" aria-label="Блокировщик рекламы"></button></div>` +
      `<button class="btn sm" id="openPlugins">Открыть плагины</button>` +
      `</div>` +

      `<div class="settings-section">` +
      `<h3>Сброс</h3>` +
      `<button class="btn sm" id="resetDesign">Вернуть оформление по умолчанию</button>` +
      `</div>`;

    const backdrop = openModal({
      title: 'Настройки',
      sub: 'всё меняется сразу',
      cls: 'wide',
      body,
      footer: `<button class="btn primary" data-close-2>Готово</button>`
    });

    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);

    const designCollapse = backdrop.querySelector('#designCollapse');
    const designToggle = backdrop.querySelector('#toggleDesign');
    if (designToggle && designCollapse) {
      designToggle.addEventListener('click', () => {
        const collapsed = !designCollapse.classList.contains('collapsed');
        designCollapse.classList.toggle('collapsed', collapsed);
        designToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        designToggle.title = collapsed ? 'Показать темы' : 'Свернуть темы';
        const label = designToggle.querySelector('.section-toggle-text');
        if (label) label.textContent = collapsed ? 'Показать темы' : 'Свернуть темы';
        saveSettings({ designCollapsed: collapsed }, true);
      });
    }

    const radius = backdrop.querySelector('#setRadius');
    const scale = backdrop.querySelector('#setScale');

    const paintRange = (input) => {
      if (!input) return;
      const min = Number(input.min);
      const max = Number(input.max);
      const value = Number(input.value);
      const pct = ((value - min) / (max - min)) * 100;
      input.style.setProperty('--fill', `${pct}%`);
    };
    paintRange(radius);
    paintRange(scale);

    backdrop.querySelectorAll('.preset').forEach((button) => {
      button.addEventListener('click', () => {
        backdrop.querySelectorAll('.preset').forEach((item) => item.classList.remove('active'));
        button.classList.add('active');
        saveSettings({ theme: button.dataset.theme }, true);
      });
    });

    backdrop.querySelectorAll('.wp-card').forEach((button) => {
      button.addEventListener('click', () => {
        backdrop.querySelectorAll('.wp-card').forEach((item) => item.classList.remove('active'));
        button.classList.add('active');
        saveSettings({ wallpaper: button.dataset.wallpaper }, true);
      });
    });

    const defaultStatusEl = backdrop.querySelector('#defaultBrowserStatus');
    const defaultBtn = backdrop.querySelector('#setDefaultBrowser');
    const paintDefaultStatus = (info) => {
      if (!defaultStatusEl || !info) return;
      if (!info.supported) {
        defaultStatusEl.textContent = 'Не поддерживается на этой системе';
        defaultStatusEl.className = 'd default-status';
        if (defaultBtn) defaultBtn.hidden = true;
        return;
      }
      if (info.isDefault) {
        defaultStatusEl.textContent = 'Open Browser уже браузер по умолчанию';
        defaultStatusEl.className = 'd default-status ok';
      } else {
        defaultStatusEl.textContent = 'Open Browser не выбран браузером по умолчанию';
        defaultStatusEl.className = 'd default-status warn';
      }
    };
    const refreshDefaultStatus = () => {
      if (!window.cb.default || !window.cb.default.status) {
        paintDefaultStatus({ supported: false });
        return;
      }
      window.cb.default
        .status()
        .then(paintDefaultStatus)
        .catch(() => {});
    };
    refreshDefaultStatus();
    if (defaultBtn) {
      defaultBtn.addEventListener('click', async () => {
        if (!window.cb.default || !window.cb.default.set) return;
        defaultBtn.disabled = true;
        const prevLabel = defaultBtn.textContent;
        defaultBtn.textContent = 'Регистрируем браузер…';
        try {
          const result = await window.cb.default.set();
          if (result && result.ok) {
            paintDefaultStatus(result);
            toast({
              kind: 'info',
              text: 'Открываем настройки Windows…',
              sub: 'Выберите Open Browser в разделе «Браузер по умолчанию»'
            });
          } else {
            defaultStatusEl.textContent = 'Не удалось зарегистрировать браузер';
            defaultStatusEl.className = 'd default-status warn';
            toast({ kind: 'error', text: 'Не удалось зарегистрировать браузер' });
          }
        } catch {
          toast({ kind: 'error', text: 'Не удалось зарегистрировать браузер' });
        }
        defaultBtn.disabled = false;
        defaultBtn.textContent = prevLabel;
      });
    }

    radius.addEventListener('input', () => {
      paintRange(radius);
      backdrop.querySelector('#radiusVal').textContent = radius.value;
      saveSettings({ radius: Number(radius.value) });
    });
    scale.addEventListener('input', () => {
      paintRange(scale);
      backdrop.querySelector('#scaleVal').textContent = `${Math.round(Number(scale.value) * 100)}%`;
      saveSettings({ textScale: Number(scale.value) });
    });

    backdrop.querySelectorAll('[data-flag]').forEach((button) => {
      button.addEventListener('click', () => {
        const flag = button.dataset.flag;
        if (flag === 'sidebarEnabled') {
          const value = !button.classList.contains('on');
          button.classList.toggle('on', value);
          saveSettings({ sidebar: { ...(S.settings.sidebar || {}), enabled: value } }, true);
          return;
        }
        if (flag === 'adblock') {
          const value = !button.classList.contains('on');
          button.classList.toggle('on', value);
          saveSettings({ plugins: { ...(S.settings.plugins || {}), adblock: value } }, true);
          if (E.menuPluginState) E.menuPluginState.textContent = value ? 'ON' : 'OFF';
          return;
        }
        const value = !S.settings[flag];
        button.classList.toggle('on', value);
        saveSettings({ [flag]: value }, true);
        if (flag === 'memorySaver' && value) {
          toast({ kind: 'info', text: 'Экономия памяти включена', sub: 'Неактивные вкладки будут засыпать' });
        }
      });
    });

    const aiProvider = backdrop.querySelector('#setAiProvider');
    if (aiProvider) {
      aiProvider.addEventListener('change', (event) => {
        saveSettings({ ai: { provider: event.target.value } }, true);
        window.CBAI.setProvider(event.target.value);
      });
    }
    const openAi = backdrop.querySelector('#openAiSettings');
    if (openAi) openAi.addEventListener('click', () => openAiSettings());
    const openAiPick = backdrop.querySelector('#openAiChooser');
    if (openAiPick) openAiPick.addEventListener('click', () => openAiChooser());
    const sideSide = backdrop.querySelector('#setSidebarSide');
    if (sideSide) {
      sideSide.addEventListener('change', (event) => {
        saveSettings({ sidebar: { ...(S.settings.sidebar || {}), side: event.target.value } }, true);
      });
    }
    const openSide = backdrop.querySelector('#openSidebarSettings');
    if (openSide) openSide.addEventListener('click', () => openSidebarSettings());
    const openPlug = backdrop.querySelector('#openPlugins');
    if (openPlug) openPlug.addEventListener('click', () => openPlugins());

    backdrop.querySelector('#setEngine').addEventListener('change', (event) => {
      saveSettings({ engine: event.target.value }, true);
    });

    backdrop.querySelector('#setLanguage').addEventListener('change', (event) => {
      saveSettings({ language: event.target.value }, true);
      applyLanguage();
    });

    backdrop.querySelector('#resetDesign').addEventListener('click', () => {
      saveSettings(
        {
          theme: 'system',
          wallpaper: 'auto',
          snow: true,
          accent: '',
          radius: 16,
          textScale: 1,
          glow: true,
          grain: true,
          animations: true
        },
        true
      );
      closeModal();
      toast({ kind: 'good', text: 'Оформление сброшено' });
    });

    if (section) {
      setTimeout(() => {
        const target = backdrop.querySelector(section === 'privacy' ? '#section-privacy' : '#section-design');
        if (target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 60);
    }
  }

  /* ---------- нейросети в панели ---------- */

  function aiServiceList() {
    const ai = S.settings.ai || {};
    const catalog = window.CBAI && window.CBAI.getCatalog ? window.CBAI.getCatalog() : [];
    const defaults = (window.CBAI && window.CBAI.DEFAULT_ENABLED) || ['gemini', 'chatgpt', 'deepseek', 'claude'];
    const enabled = Array.isArray(ai.enabled) ? ai.enabled : defaults;
    const list = catalog
      .filter((item) => enabled.includes(item.id))
      .map((item) => ({ id: item.id, label: item.label }));
    for (const item of Array.isArray(ai.custom) ? ai.custom : []) {
      if (item && item.id && item.url) list.push({ id: item.id, label: item.label || hostOf(item.url) || 'ИИ' });
    }
    if (!list.length) {
      const first = catalog.find((item) => defaults.includes(item.id)) || catalog[0];
      if (first) list.push({ id: first.id, label: first.label });
      else list.push({ id: 'gemini', label: 'Gemini' });
    }
    return list;
  }

  function aiPickState() {
    const ai = S.settings.ai || {};
    const catalog = window.CBAI.getCatalog();
    const ids = catalog.map((item) => item.id);
    const defaults = window.CBAI.DEFAULT_ENABLED || ['gemini', 'chatgpt', 'deepseek', 'claude'];
    const enabled = (Array.isArray(ai.enabled) ? ai.enabled : defaults).filter((id) => ids.includes(id));
    const custom = (Array.isArray(ai.custom) ? ai.custom : []).filter((item) => item && item.id && item.url);
    return { provider: String(ai.provider || ''), enabled, custom };
  }

  /* Сохранить набор нейросетей; вернуть false, если не осталось ни одной. */
  function commitAiPick(enabled, custom, provider) {
    const catalog = window.CBAI.getCatalog();
    const ids = catalog.map((item) => item.id);
    const nextEnabled = ids.filter((id) => enabled.includes(id));
    const nextCustom = custom.map((item) => ({ id: item.id, label: item.label, url: item.url }));
    const available = [...nextEnabled, ...nextCustom.map((item) => item.id)];
    if (!available.length) {
      toast({
        kind: 'warn',
        text: 'Должен остаться хотя бы один ИИ',
        sub: 'включите другой сервис, прежде чем убирать этот'
      });
      return false;
    }
    let nextProvider = String(provider || '');
    if (!available.includes(nextProvider)) nextProvider = available[0];
    saveSettings({ ai: { enabled: nextEnabled, custom: nextCustom, provider: nextProvider } }, true);
    return true;
  }

  function openAiChooser() {
    closeMenu();
    const catalog = window.CBAI.getCatalog();
    const backdrop = openModal({
      title: 'Нейросети в панели',
      sub: 'выберите, какие ИИ показывать в переключателе, или добавьте свою ссылку',
      body:
        `<div class="settings-section">` +
        `<h3>Популярные</h3>` +
        `<div class="ai-choose-list" id="aiChooseList"></div>` +
        `</div>` +
        `<div class="settings-section">` +
        `<h3>Своя нейросеть</h3>` +
        `<div class="ai-choose-form">` +
        `<input class="engine-select" id="aiCustomName" placeholder="Название" maxlength="40" autocomplete="off" spellcheck="false" />` +
        `<input class="engine-select" id="aiCustomUrl" placeholder="https://example.com" maxlength="500" autocomplete="off" spellcheck="false" />` +
        `<button class="btn sm primary" id="aiCustomAdd">Добавить</button>` +
        `</div>` +
        `<div class="hint ai-choose-hint">Подойдёт любой сайт с чатом: укажите адрес, по которому он открывается. Название можно не заполнять — возьмём адрес сайта. Новая нейросеть сразу появится в панели.</div>` +
        `<div class="ai-choose-custom" id="aiCustomList"></div>` +
        `</div>`,
      footer: `<div class="spacer"></div><button class="btn primary" data-close-2>Готово</button>`
    });

    const listEl = backdrop.querySelector('#aiChooseList');
    const customEl = backdrop.querySelector('#aiCustomList');
    const nameInput = backdrop.querySelector('#aiCustomName');
    const urlInput = backdrop.querySelector('#aiCustomUrl');

    const paint = () => {
      const state = aiPickState();
      listEl.innerHTML = catalog
        .map((item) => {
          const on = state.enabled.includes(item.id);
          const letter = String(item.label || 'ИИ').charAt(0).toUpperCase();
          return (
            `<div class="side-set-row ai-choose-row">` +
            `<span class="ai-choose-letter">${esc(letter)}</span>` +
            `<div class="grow"><b>${esc(item.label)}</b><small>${esc(hostOf(item.url))}</small></div>` +
            `<button class="switch${on ? ' on' : ''}" data-ai-toggle="${esc(item.id)}" aria-label="${esc(item.label)}"></button>` +
            `</div>`
          );
        })
        .join('');
      customEl.innerHTML = state.custom.length
        ? state.custom
            .map(
              (item) =>
                `<div class="side-set-row">` +
                `<span class="ai-choose-letter">${esc(String(item.label || 'ИИ').charAt(0).toUpperCase())}</span>` +
                `<div class="grow"><b>${esc(item.label || hostOf(item.url) || 'ИИ')}</b><small>${esc(prettyUrl(item.url))}</small></div>` +
                `<button class="iconbtn sm" data-ai-del="${esc(item.id)}" title="Убрать нейросеть"><svg><use href="#i-trash"/></svg></button>` +
                `</div>`
            )
            .join('')
        : '<div class="hint">Своих нейросетей пока нет.</div>';
    };

    listEl.addEventListener('click', (event) => {
      const button = event.target.closest('[data-ai-toggle]');
      if (!button) return;
      const id = button.dataset.aiToggle;
      const state = aiPickState();
      const isOn = state.enabled.includes(id);
      const enabled = isOn ? state.enabled.filter((item) => item !== id) : [...state.enabled, id];
      if (commitAiPick(enabled, state.custom, state.provider)) paint();
    });

    customEl.addEventListener('click', (event) => {
      const del = event.target.closest('[data-ai-del]');
      if (!del) return;
      const state = aiPickState();
      const custom = state.custom.filter((item) => item.id !== del.dataset.aiDel);
      if (commitAiPick(state.enabled, custom, state.provider)) {
        paint();
        toast({ kind: 'info', text: 'Нейросеть убрана из панели' });
      }
    });

    const addCustom = () => {
      const raw = urlInput.value.trim();
      if (!raw) {
        urlInput.focus();
        return;
      }
      let url = '';
      try {
        if (!/^https?:\/\//i.test(raw) && /^[a-z][a-z0-9+.-]*:/i.test(raw)) throw new Error('protocol');
        const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol');
        url = parsed.toString();
      } catch {
        toast({ kind: 'error', text: 'Не похоже на адрес сайта', sub: 'пример: https://chat.example.com' });
        urlInput.focus();
        return;
      }
      const state = aiPickState();
      const key = (value) => String(value).replace(/\/+$/, '').toLowerCase();
      const duplicate =
        catalog.some((item) => key(item.url) === key(url)) || state.custom.some((item) => key(item.url) === key(url));
      if (duplicate) {
        toast({ kind: 'info', text: 'Этот сайт уже есть в списке' });
        return;
      }
      if (state.custom.length >= 20) {
        toast({ kind: 'warn', text: 'Достигнут предел своих нейросетей', sub: 'не больше 20' });
        return;
      }
      const host = hostOf(url) || 'ИИ';
      const label = nameInput.value.trim().slice(0, 40) || host;
      const id = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const custom = [...state.custom, { id, label, url }];
      if (commitAiPick(state.enabled, custom, id)) {
        nameInput.value = '';
        urlInput.value = '';
        paint();
        toast({ kind: 'good', text: 'Нейросеть добавлена', sub: label });
        nameInput.focus();
      }
    };

    backdrop.querySelector('#aiCustomAdd').addEventListener('click', addCustom);
    [nameInput, urlInput].forEach((input) => {
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          addCustom();
        }
      });
    });
    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
    paint();
  }

  function openAiSettings() {
    closeMenu();
    const ai = S.settings.ai || {};
    const width = Math.min(560, Math.max(320, Number(ai.width) || 400));
    const opacity = Math.min(100, Math.max(70, Number(ai.opacity) || 100));

    const body =
      `<div class="settings-section">` +
      `<h3>Панель помощника</h3>` +
      `<div class="set-row"><div class="txt"><div class="t">Нейросети в панели</div><div class="d">какие ИИ показывать в переключателе</div></div>` +
      `<button class="btn sm" id="aiChooseOpen">Выбрать</button></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Ширина панели</div><div class="d">сколько места занимает помощник</div></div>` +
      `<input type="range" class="slider" id="setAiWidth" min="320" max="560" step="10" value="${width}" />` +
      `<span class="slider-val" id="aiWidthVal">${width}</span></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Сторона</div><div class="d">где открывать панель</div></div>` +
      `<select id="setAiSide" class="engine-select"><option value="right"${ai.side === 'left' ? '' : ' selected'}>Справа</option><option value="left"${ai.side === 'left' ? ' selected' : ''}>Слева</option></select></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Прозрачность</div><div class="d">насколько панель сливается с фоном</div></div>` +
      `<input type="range" class="slider" id="setAiOpacity" min="70" max="100" step="1" value="${opacity}" />` +
      `<span class="slider-val" id="aiOpacityVal">${opacity}%</span></div>` +
      `<div class="set-row"><div class="txt"><div class="t">Компактный вид</div><div class="d">меньше отступов и подписей</div></div>` +
      `<button class="switch${ai.compact ? ' on' : ''}" data-ai-flag="compact" aria-label="Компактный вид"></button></div>` +
      `</div>`;

    const backdrop = openModal({
      title: 'Настройки ИИ',
      sub: 'оформление панели и выбор нейросетей',
      body,
      footer: `<button class="btn primary" data-close-2>Готово</button>`
    });

    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
    backdrop.querySelector('#aiChooseOpen').addEventListener('click', () => openAiChooser());

    const widthInput = backdrop.querySelector('#setAiWidth');
    const opacityInput = backdrop.querySelector('#setAiOpacity');

    const paintRange = (input) => {
      const min = Number(input.min);
      const max = Number(input.max);
      const value = Number(input.value);
      const pct = ((value - min) / (max - min)) * 100;
      input.style.setProperty('--fill', `${pct}%`);
    };
    paintRange(widthInput);
    paintRange(opacityInput);

    widthInput.addEventListener('input', () => {
      paintRange(widthInput);
      backdrop.querySelector('#aiWidthVal').textContent = widthInput.value;
      saveSettings({ ai: { width: Number(widthInput.value) } });
    });
    opacityInput.addEventListener('input', () => {
      paintRange(opacityInput);
      backdrop.querySelector('#aiOpacityVal').textContent = `${opacityInput.value}%`;
      saveSettings({ ai: { opacity: Number(opacityInput.value) } });
    });
    backdrop.querySelector('#setAiSide').addEventListener('change', (event) => {
      saveSettings({ ai: { side: event.target.value } }, true);
    });
    backdrop.querySelectorAll('[data-ai-flag]').forEach((button) => {
      button.addEventListener('click', () => {
        const value = !S.settings.ai.compact;
        button.classList.toggle('on', value);
        saveSettings({ ai: { compact: value } }, true);
      });
    });
  }

  /* ---------- плагины ---------- */

  function openPlugins() {
    closeMenu();
    const enabled = !S.settings.plugins || S.settings.plugins.adblock !== false;
    const blocked = Number(S.privacyTotal) || 0;
    const backdrop = openModal({
      title: 'Плагины',
      sub: 'Встроенные возможности браузера',
      cls: 'wide',
      body:
        `<div class="plugin-card">` +
        `<div class="plugin-ico"><svg><use href="#i-shield"/></svg></div>` +
        `<div class="plugin-main">` +
        `<div class="plugin-title"><b>Блокировщик рекламы</b><span class="plugin-pill">Встроенный плагин</span></div>` +
        `<div class="plugin-desc">Собственный блокировщик Open Browser. Убирает рекламные сети, баннеры и всплывающие окна.</div>` +
        `<div class="plugin-stats"><span class="plugin-stat"><b id="plugBlocked">${blocked}</b>Заблокировано рекламных запросов</span>` +
        `<span class="plugin-stat">Правила обновляются вместе с браузером.</span></div>` +
        `</div>` +
        `<button class="switch${enabled ? ' on' : ''}" id="plugAdblock" aria-label="Блокировщик рекламы"></button>` +
        `</div>` +
        `<div class="hint" style="margin-top:14px">Плагин работает внутри браузера и не требует установки. Он отключается для сайтов, которым вы доверяете.</div>`,
      footer: `<div class="spacer"></div><button class="btn primary" data-close-2>Готово</button>`
    });
    const button = backdrop.querySelector('#plugAdblock');
    button.addEventListener('click', () => {
      const next = !button.classList.contains('on');
      button.classList.toggle('on', next);
      saveSettings({ plugins: { ...(S.settings.plugins || {}), adblock: next } }, true);
      if (E.menuPluginState) E.menuPluginState.textContent = next ? 'ON' : 'OFF';
      toast({ kind: next ? 'good' : 'info', text: next ? 'Блокировщик включён' : 'Блокировщик выключен' });
      if (next) window.cb.privacy.stats().then((stats) => {
        const el = backdrop.querySelector('#plugBlocked');
        if (el) el.textContent = String(stats.total || 0);
      }).catch(() => {});
    });
    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
  }

  function openSidebarSettings() {
    closeMenu();
    const cfg = S.settings.sidebar || {};
    const enabled = cfg.enabled !== false;
    const custom = Array.isArray(cfg.custom) ? cfg.custom : [];
    const backdrop = openModal({
      title: 'Боковая панель',
      sub: 'положение и собственные ссылки',
      body:
        `<div class="settings-section">` +
        `<div class="set-row"><div class="txt"><div class="t">Показывать боковую панель</div><div class="d">быстрый доступ к разделам</div></div>` +
        `<button class="switch${enabled ? ' on' : ''}" id="sideEnabled"></button></div>` +
        `<div class="set-row"><div class="txt"><div class="t">Положение панели</div><div class="d">слева или справа</div></div>` +
        `<select id="sidePos" class="engine-select"><option value="left"${cfg.side === 'right' ? '' : ' selected'}>Слева</option><option value="right"${cfg.side === 'right' ? ' selected' : ''}>Справа</option></select></div>` +
        `</div>` +
        `<div class="settings-section"><h3>Элементы панели</h3>` +
        `<div id="sideCustom">${renderSidebarCustom(custom)}</div>` +
        `<div class="side-set-row" style="margin-top:10px">` +
        `<div class="grow"><b>Добавить ссылку</b><small>появится внизу панели</small></div>` +
        `<input class="engine-select" id="sideTitle" placeholder="Название" style="width:120px" />` +
        `<input class="engine-select" id="sideUrl" placeholder="https://example.com" style="width:190px" />` +
        `<button class="btn sm primary" id="sideAddLink">Добавить</button>` +
        `</div></div>`,
      footer: `<div class="spacer"></div><button class="btn primary" data-close-2>Готово</button>`
    });

    const paint = () => {
      const list = backdrop.querySelector('#sideCustom');
      if (list) list.innerHTML = renderSidebarCustom(S.settings.sidebar?.custom || []);
    };

    backdrop.querySelector('#sideEnabled').addEventListener('click', (event) => {
      const on = !event.currentTarget.classList.contains('on');
      event.currentTarget.classList.toggle('on', on);
      saveSettings({ sidebar: { ...(S.settings.sidebar || {}), enabled: on } }, true);
    });
    backdrop.querySelector('#sidePos').addEventListener('change', (event) => {
      saveSettings({ sidebar: { ...(S.settings.sidebar || {}), side: event.target.value } }, true);
    });
    backdrop.querySelector('#sideAddLink').addEventListener('click', () => {
      const title = backdrop.querySelector('#sideTitle').value.trim();
      const raw = backdrop.querySelector('#sideUrl').value.trim();
      if (!raw) {
        backdrop.querySelector('#sideUrl').focus();
        return;
      }
      const url = looksLikeUrl(raw) ? resolveInput(raw) : `https://${raw}`;
      const host = hostOf(url);
      if (!host) {
        toast({ kind: 'error', text: 'Не похоже на адрес сайта' });
        return;
      }
      const list = [...(S.settings.sidebar?.custom || [])];
      list.push({ title: title || host, url: `https://${host}/` });
      saveSettings({ sidebar: { ...(S.settings.sidebar || {}), custom: list } }, true);
      paint();
      backdrop.querySelector('#sideTitle').value = '';
      backdrop.querySelector('#sideUrl').value = '';
      toast({ kind: 'good', text: 'Ссылка добавлена', sub: host });
    });
    backdrop.querySelector('#sideCustom').addEventListener('click', (event) => {
      const del = event.target.closest('[data-side-del]');
      if (!del) return;
      const list = (S.settings.sidebar?.custom || []).filter((item, index) => String(index) !== del.dataset.sideDel);
      saveSettings({ sidebar: { ...(S.settings.sidebar || {}), custom: list } }, true);
      paint();
    });
    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
  }

  function renderSidebarCustom(custom) {
    if (!custom.length) return '<div class="hint">Пока нет собственных ссылок.</div>';
    return custom
      .map(
        (item, index) =>
          `<div class="side-set-row" style="margin-bottom:6px">` +
          `<div class="grow"><b>${esc(item.title || hostOf(item.url))}</b><small>${esc(prettyUrl(item.url))}</small></div>` +
          `<button class="iconbtn sm" data-side-del="${index}" title="Удалить ссылку"><svg><use href="#i-trash"/></svg></button>` +
          `</div>`
      )
      .join('');
  }

  /* ---------- о браузере ---------- */

  function openAbout() {
    closeMenu();
    const v = S.versions || {};
    const about = openModal({
      title: 'Об Open Browser',
      sub: 'автор: Open Browser©',
      body:
        `<div class="about-hero"><div class="logo"><img src="assets/logo.png" alt="" /></div>` +
        `<h3>Open Browser</h3></div>` +
        `<div class="kv"><span>Версия</span><b>${esc(v.app || '1.0.0')}</b></div>`,
      footer: `<button class="btn" id="aboutOk">Закрыть</button>`
    });
    const sub = about.querySelector('.msub');
    if (sub) {
      sub.style.textTransform = 'none';
      sub.style.letterSpacing = '0.01em';
      sub.style.fontSize = '0.68rem';
    }
    about.querySelector('#aboutOk').addEventListener('click', closeModal);
  }

  /* ---------- защита ---------- */

  function openShield() {
    closeMenu();
    const current = S.settings;
    const backdrop = openModal({
      title: 'Защита и приватность',
      sub: 'что сайты пытались узнать о вас',
      body:
        `<div class="shield-hero">` +
        `<div class="shield-big"><svg><use href="#i-shield"/></svg><b id="shieldBigCount">${S.privacyTotal > 99 ? '99+' : String(S.privacyTotal)}</b></div>` +
        `<div><div class="sh-title">Заблокировано попыток</div>` +
        `<div class="sh-note" id="shieldSummary">трекеры, отпечатки и лишние cookie</div></div>` +
        `</div>` +
        `<div class="settings-section">` +
        `<h3>Что заметили</h3>` +
        `<div class="shield-details" id="shieldDetails"><div class="shield-scan">Проверяем, что успели собрать сайты…</div></div>` +
        `</div>` +
        `<div class="settings-section">` +
        `<h3>Настройки</h3>` +
        `<div class="set-row"><div class="txt"><div class="t">Блокировка трекеров</div><div class="d">реклама и счётчики не загружаются</div></div>` +
        `<button class="switch${current.blockTrackers ? ' on' : ''}" data-flag="blockTrackers"></button></div>` +
        `<div class="set-row"><div class="txt"><div class="t">Только HTTPS</div><div class="d">переходить на защищённое соединение автоматически</div></div>` +
        `<button class="switch${current.httpsOnly ? ' on' : ''}" data-flag="httpsOnly"></button></div>` +
        `<div class="set-row"><div class="txt"><div class="t">Сторонние cookie</div><div class="d">не давать сайтам следить между страницами</div></div>` +
        `<button class="switch${current.blockThirdPartyCookies ? ' on' : ''}" data-flag="blockThirdPartyCookies"></button></div>` +
        `</div>`,
      footer: `<div class="spacer"></div><button class="btn primary" data-close-2>Готово</button>`
    });

    const details = backdrop.querySelector('#shieldDetails');
    const big = backdrop.querySelector('#shieldBigCount');
    const summary = backdrop.querySelector('#shieldSummary');
    const cats = {
      ads: { label: 'Реклама', note: 'рекламные сети и пиксели', icon: 'i-bolt' },
      analytics: { label: 'Счётчики', note: 'статистика посещений', icon: 'i-history' },
      social: { label: 'Соцсети', note: 'кнопки и виджеты', icon: 'i-user' },
      fingerprint: { label: 'Отпечатки', note: 'данные об устройстве', icon: 'i-eye' },
      cookie: { label: 'Сторонние cookie', note: 'слежка между сайтами', icon: 'i-key' },
      other: { label: 'Другое', note: 'похожие запросы', icon: 'i-shield' }
    };

    const paint = (data) => {
      const list = Array.isArray(data.entries) ? data.entries : [];
      const total = Number(data.total) || 0;
      big.textContent = total > 99 ? '99+' : String(total);
      summary.textContent = list.length
        ? 'появились новые попытки — подробности ниже'
        : 'трекеры, отпечатки и лишние cookie';

      const groups = new Map();
      for (const item of list) {
        const key = cats[item.category] ? item.category : 'other';
        if (!groups.has(key)) groups.set(key, new Map());
        const hosts = groups.get(key);
        hosts.set(item.host, (hosts.get(item.host) || 0) + 1);
      }

      if (!groups.size) {
        details.innerHTML =
          `<div class="shield-empty"><div class="se-icon"><svg><use href="#i-check"/></svg></div>` +
          `<div class="se-title">Пока чисто</div>` +
          `<div class="se-note">На открытых страницах не было новых попыток слежки.</div></div>`;
        return;
      }

      details.innerHTML = [...groups.entries()]
        .map(([key, hosts]) => {
          const info = cats[key];
          const rows = [...hosts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([host, count]) => `<span class="sh-host">${esc(host)}${count > 1 ? `<i>${count}</i>` : ''}</span>`)
            .join('');
          return (
            `<div class="sh-group">` +
            `<div class="sh-group-head"><span class="sh-ico"><svg><use href="#${info.icon}"/></svg></span>` +
            `<div><b>${info.label}</b><small>${info.note}</small></div>` +
            `<em>${hosts.size}</em></div>` +
            `<div class="sh-hosts">${rows}</div>` +
            `</div>`
          );
        })
        .join('');
    };

    window.cb.privacy
      .details()
      .then((data) => {
        paint(data || {});
        S.privacyTotal = Number(data && data.total) || 0;
        bumpShield({ total: S.privacyTotal, newTotal: 0 });
        return window.cb.privacy.seen();
      })
      .catch(() => {
        details.innerHTML =
          `<div class="shield-empty"><div class="se-title">Не удалось загрузить</div>` +
          `<div class="se-note">Попробуйте открыть этот раздел ещё раз.</div></div>`;
      });

    backdrop.querySelector('[data-close-2]').addEventListener('click', closeModal);
    backdrop.querySelectorAll('[data-flag]').forEach((button) => {
      button.addEventListener('click', () => {
        const flag = button.dataset.flag;
        const value = !S.settings[flag];
        button.classList.toggle('on', value);
        saveSettings({ [flag]: value }, true);
      });
    });
  }

  function bumpShield(payload) {
    if (payload && typeof payload === 'object') {
      S.privacyTotal = Number(payload.total) || 0;
      S.privacyNew = Number(payload.newTotal) || 0;
    } else if (typeof payload === 'number') {
      S.privacyNew = payload;
    } else {
      S.privacyNew += 1;
    }
    E.shieldCount.hidden = S.privacyNew <= 0;
    E.shieldCount.textContent = S.privacyNew > 99 ? '99+' : String(S.privacyNew);
    E.btnShield.classList.toggle('has-new', S.privacyNew > 0);
    const big = document.getElementById('shieldBigCount');
    if (big) big.textContent = S.privacyTotal > 99 ? '99+' : String(S.privacyTotal);
  }

  /* ================= загрузки ================= */

  function showDownloads(show = true) {
    E.dlPanel.hidden = !show;
    if (show) renderDownloads();
  }

  function renderDownloads() {
    const list = E.dlList;
    if (!list) return;
    const items = [...S.downloads].sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
    const active = items.filter((item) => item.state === 'progressing').length;
    E.dlBadge.hidden = active === 0;
    E.dlBadge.textContent = String(Math.min(active, 99));
    if (E.menuDownloadCount) E.menuDownloadCount.textContent = String(items.length);
    E.dlSummary.textContent = `${items.length} ${plural(items.length, 'файл', 'файла', 'файлов')}`;

    if (!items.length) {
      list.innerHTML =
        `<div class="empty"><svg><use href="#i-download"/></svg>` +
        `<div class="et">Загрузок пока нет</div>` +
        `<div class="ed">Скачайте файл на любой странице — он появится здесь</div></div>`;
      return;
    }

    list.innerHTML = items
      .map((item) => {
        const total = Number(item.total) || 0;
        const received = Number(item.received) || 0;
        const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
        const done = item.state === 'completed';
        const failed = item.state === 'interrupted' || item.state === 'cancelled';
        const stateLabel = done ? L('готово') : failed ? L('прервано') : `${percent}%`;
        const host = hostOf(item.url) || L('файл');
        return (
          `<div class="dl-item ${done ? 'done' : failed ? 'failed' : 'active'}" data-id="${esc(item.id)}">` +
          `<div class="dl-icon"><svg><use href="#i-${done ? 'check' : failed ? 'warn' : 'download'}"/></svg></div>` +
          `<div class="dl-main">` +
          `<div class="dl-name" title="${esc(item.filename)}">${esc(item.filename)}</div>` +
          `<div class="dl-sub">${esc(host)} · ${esc(prettySize(received))}${total ? ` ${L('из')} ${esc(prettySize(total))}` : ''} · ${esc(stateLabel)}</div>` +
          `<div class="dl-bar"><i style="width:${done ? 100 : percent}%"></i></div>` +
          `</div>` +
          `<div class="dl-actions">` +
          (done
            ? `<button class="iconbtn sm" data-dl-open="${esc(item.id)}" title="Открыть"><svg><use href="#i-external"/></svg></button>` +
              `<button class="iconbtn sm" data-dl-reveal="${esc(item.id)}" title="Показать в папке"><svg><use href="#i-folder"/></svg></button>`
            : failed
              ? `<button class="iconbtn sm" data-dl-reveal="${esc(item.id)}" title="Показать в папке"><svg><use href="#i-folder"/></svg></button>`
              : `<button class="iconbtn sm" data-dl-cancel="${esc(item.id)}" title="Отменить"><svg><use href="#i-close"/></svg></button>`) +
          `</div>` +
          `</div>`
        );
      })
      .join('');
  }

  async function refreshDownloads() {
    try {
      const list = await window.cb.downloads.list();
      if (Array.isArray(list)) {
        S.downloads = list;
        renderDownloads();
      }
    } catch {
      /* ignore */
    }
  }

  /* ================= медиа ================= */

  const MEDIA_QUERY =
    '(() => {' +
    'const vids = [...document.querySelectorAll("video")].filter((v) => v && v.readyState >= 1 && isFinite(v.duration) && v.duration > 0);' +
    'if (!vids.length) return null;' +
    'const area = (v) => { const r = v.getBoundingClientRect(); return Math.max(0, r.width) * Math.max(0, r.height); };' +
    'vids.sort((a, b) => area(b) - area(a));' +
    'const v = vids[0];' +
    'return {title: document.title || location.hostname, host: location.hostname, playing: !v.paused && !v.ended, muted: v.muted, volume: v.volume, time: v.currentTime || 0, duration: v.duration || 0, ad: Boolean(document.querySelector(".ad-showing, .ytp-ad-player-overlay"))};' +
    '})()';

  const Media = { timer: null, state: null, seeking: false };

  function activeWebview() {
    const tab = activeTab();
    return tab && tab.webview && tab.view === 'web' ? tab.webview : null;
  }

  function runInPage(code, userGesture = false) {
    const wv = activeWebview();
    if (!wv) return Promise.resolve(null);
    return wv.executeJavaScript(code, userGesture).catch(() => null);
  }

  function formatMediaTime(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(value / 3600);
    const m = Math.floor((value % 3600) / 60);
    const s = value % 60;
    return h
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${m}:${String(s).padStart(2, '0')}`;
  }

  function hideMediaIsland() {
    if (E.mediaIsland) E.mediaIsland.hidden = true;
    Media.state = null;
  }

  function paintMediaIsland(state) {
    if (!E.mediaIsland) return;
    if (!state || !state.duration || (!state.playing && Number(state.time) < 0.5)) {
      hideMediaIsland();
      return;
    }
    E.mediaIsland.hidden = false;
    Media.state = state;
    if (E.miTitle) {
      E.miTitle.textContent = state.title || state.host || 'Медиа';
      E.miTitle.setAttribute('data-no-i18n', '');
    }
    if (E.miMeta) {
      E.miMeta.textContent = `${state.host || ''} · ${formatMediaTime(state.time)} / ${formatMediaTime(state.duration)}`;
    }
    if (E.miArt) {
      E.miArt.innerHTML = `<svg><use href="#${state.playing ? 'i-pause' : 'i-play'}"/></svg>`;
    }
    if (E.miPlay) {
      E.miPlay.innerHTML = `<svg><use href="#${state.playing ? 'i-pause' : 'i-play'}"/></svg>`;
      E.miPlay.title = state.playing ? 'Пауза' : 'Играть';
    }
    if (E.miMute) {
      E.miMute.innerHTML = `<svg><use href="#${state.muted ? 'i-volume-off' : 'i-volume'}"/></svg>`;
      E.miMute.title = state.muted ? 'Включить звук' : 'Выключить звук';
    }
    if (E.miSeek && !Media.seeking) {
      E.miSeek.value = String(Math.round((state.time / state.duration) * 1000) || 0);
    }
  }

  async function pollMedia() {
    if (!S.started) return;
    const tab = activeTab();
    if (!tab || tab.view !== 'web' || !tab.webview) {
      hideMediaIsland();
      return;
    }
    const state = await runInPage(MEDIA_QUERY);
    if (!state) {
      hideMediaIsland();
      return;
    }
    paintMediaIsland(state);
  }

  function startMediaWatch() {
    if (Media.timer) return;
    Media.timer = setInterval(pollMedia, 1200);
    setTimeout(pollMedia, 700);
  }

  function bindMediaIsland() {
    if (!E.mediaIsland) return;
    E.miPlay.addEventListener('click', async () => {
      await runInPage(
        '(() => { const v = document.querySelector("video"); if (!v) return false; if (v.paused) v.play(); else v.pause(); return true; })()',
        true
      );
      setTimeout(pollMedia, 180);
    });
    E.miMute.addEventListener('click', async () => {
      await runInPage(
        '(() => { const v = document.querySelector("video"); if (!v) return false; v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 1; return v.muted; })()',
        true
      );
      setTimeout(pollMedia, 180);
    });
    E.miPip.addEventListener('click', async () => {
      await runInPage(
        '(() => { const v = document.querySelector("video"); if (!v) return false; if (document.pictureInPictureElement) document.exitPictureInPicture(); else v.requestPictureInPicture().catch(() => {}); return true; })()',
        true
      );
    });
    E.miPrev.addEventListener('click', async () => {
      await runInPage(
        '(() => { const v = document.querySelector("video"); if (!v) return false; v.currentTime = Math.max(0, v.currentTime - 10); return true; })()',
        true
      );
      setTimeout(pollMedia, 180);
    });
    E.miNext.addEventListener('click', async () => {
      await runInPage(
        '(() => { const v = document.querySelector("video"); if (!v) return false; const end = Number.isFinite(v.duration) ? v.duration : v.currentTime + 10; v.currentTime = Math.min(end, v.currentTime + 10); return true; })()',
        true
      );
      setTimeout(pollMedia, 180);
    });
    E.miSeek.addEventListener('input', () => {
      Media.seeking = true;
      const state = Media.state;
      if (!state || !state.duration) return;
      const target = (Number(E.miSeek.value) / 1000) * state.duration;
      runInPage(
        `(() => { const v = document.querySelector("video"); if (v) v.currentTime = ${JSON.stringify(target)}; return true; })()`,
        true
      );
      if (E.miMeta) {
        E.miMeta.textContent = `${state.host || ''} · ${formatMediaTime(target)} / ${formatMediaTime(state.duration)}`;
      }
    });
    E.miSeek.addEventListener('change', () => {
      Media.seeking = false;
      setTimeout(pollMedia, 200);
    });
  }

  /* ================= окно и клавиши ================= */

  function setMaxIcon(maximized) {
    const use = E.winMax.querySelector('use');
    if (use) use.setAttribute('href', maximized ? '#i-restore' : '#i-max');
    E.winMax.title = maximized ? 'Восстановить' : 'Развернуть';
  }

  function bindWindow() {
    E.winMin.addEventListener('click', () => window.cb.win.minimize());
    E.winMax.addEventListener('click', () => window.cb.win.toggleMaximize());
    E.winClose.addEventListener('click', () => window.cb.win.close());
    window.cb.win.onState(({ maximized }) => setMaxIcon(maximized));
  }

  function bindChrome() {
    E.btnBack.addEventListener('click', () => {
      const tab = activeTab();
      if (tab && tab.webview && tab.webview.canGoBack()) tab.webview.goBack();
    });
    E.btnFwd.addEventListener('click', () => {
      const tab = activeTab();
      if (tab && tab.webview && tab.webview.canGoForward()) tab.webview.goForward();
    });
    E.btnReload.addEventListener('click', reloadActive);
    E.btnHome.addEventListener('click', () => goHome());

    E.newTabBtn.addEventListener('click', () => createTab());
    E.btnAi.addEventListener('click', () => window.CBAI.toggle());

    E.sidebar.addEventListener('click', (event) => {
      if (event.target.closest('#sidebarAdd')) {
        openSidebarSettings();
        return;
      }
      const link = event.target.closest('[data-side-url]');
      if (link) {
        navigate(activeTab(), link.dataset.sideUrl);
        return;
      }
      const button = event.target.closest('[data-side]');
      if (!button) return;
      const which = button.dataset.side;
      if (which === 'ai') window.CBAI.toggle();
      else if (which === 'history') openHistory();
      else if (which === 'downloads') showDownloads(true);
      else if (which === 'passwords') openPasswords();
      else if (which === 'plugins') openPlugins();
      else if (which === 'settings') openSettings();
      else if (which === 'profile') openProfile();
    });

    E.btnMenu.addEventListener('click', (event) => {
      event.stopPropagation();
      if (E.menu.classList.contains('open')) closeMenu();
      else openMenu();
    });

    E.btnShield.addEventListener('click', openShield);
    E.btnDownloads.addEventListener('click', () => showDownloads(E.dlPanel.hidden));

    E.dlClose.addEventListener('click', () => showDownloads(false));
    E.dlFolder.addEventListener('click', () => window.cb.downloads.folder().catch(() => {}));
    E.dlClear.addEventListener('click', async () => {
      try {
        const list = await window.cb.downloads.clear();
        if (Array.isArray(list)) S.downloads = list;
      } catch {
        /* ignore */
      }
      renderDownloads();
    });

    E.dlList.addEventListener('click', async (event) => {
      const open = event.target.closest('[data-dl-open]');
      if (open) {
        await window.cb.downloads.open(open.dataset.dlOpen).catch(() => {});
        return;
      }
      const reveal = event.target.closest('[data-dl-reveal]');
      if (reveal) {
        await window.cb.downloads.reveal(reveal.dataset.dlReveal).catch(() => {});
        return;
      }
      const cancel = event.target.closest('[data-dl-cancel]');
      if (cancel) {
        await window.cb.downloads.cancel(cancel.dataset.dlCancel).catch(() => {});
        refreshDownloads();
      }
    });

    E.savePass.addEventListener('click', (event) => {
      if (event.target.closest('#spSave')) saveOfferedPassword();
      else if (event.target.closest('#spLater')) {
        if (S.passPrompt) S.dismissedPass.add(S.passPrompt.key);
        hidePassPrompt();
      }
    });

    E.menu.addEventListener('click', (event) => {
      if (event.target.closest('#incognitoToggle')) {
        toggleIncognito();
        return;
      }
      if (event.target.closest('#sidebarToggleMenu')) {
        const cfg = S.settings.sidebar || {};
        saveSettings({ sidebar: { ...cfg, enabled: cfg.enabled === false } }, true);
        return;
      }
      if (event.target.closest('#menuUpdate')) {
        closeMenu();
        checkUpdates();
        return;
      }
      if (event.target.closest('#menuNewWindow')) {
        closeMenu();
        createTab();
        return;
      }
      const opener = event.target.closest('[data-open]');
      if (!opener) return;
      const which = opener.dataset.open;
      if (which === 'history') openHistory();
      else if (which === 'passwords') openPasswords();
      else if (which === 'profile') openProfile();
      else if (which === 'settings') openSettings();
      else if (which === 'about') openAbout();
      else if (which === 'privacy') openShield();
      else if (which === 'plugins') openPlugins();
      else if (which === 'ai') {
        closeMenu();
        window.CBAI.open();
      } else if (which === 'downloads') {
        closeMenu();
        showDownloads(true);
      }
    });

    document.addEventListener('mousedown', (event) => {
      if (!E.menu.classList.contains('open')) return;
      if (E.menu.contains(event.target) || E.btnMenu.contains(event.target)) return;
      closeMenu();
    });

    E.tabs.addEventListener('click', (event) => {
      const close = event.target.closest('[data-close]');
      if (close) {
        event.stopPropagation();
        closeTab(close.dataset.close);
        return;
      }
      const tabEl = event.target.closest('.tab');
      if (tabEl) activateTab(tabEl.dataset.id);
    });

    E.tabs.addEventListener('auxclick', (event) => {
      if (event.button !== 1) return;
      const tabEl = event.target.closest('.tab');
      if (tabEl) {
        event.preventDefault();
        closeTab(tabEl.dataset.id);
      }
    });

    /* адресная строка */
    E.address.addEventListener('focus', () => {
      E.address.select();
      renderSuggest(E.omniSuggest, E.address.value);
    });

    E.address.addEventListener('blur', () => {
      setTimeout(() => {
        E.omniSuggest.hidden = true;
      }, 120);
    });

    E.address.addEventListener('input', () => {
      renderSuggest(E.omniSuggest, E.address.value);
    });

    E.address.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const selected = pickSelected(E.omniSuggest);
        if (selected) chooseSuggestion(selected);
        else {
          const value = E.address.value.trim();
          if (value) navigate(activeTab(), value);
        }
        E.omniSuggest.hidden = true;
        E.address.blur();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        moveSuggestion(E.omniSuggest, event.key === 'ArrowDown' ? 1 : -1);
      } else if (event.key === 'Escape') {
        E.address.blur();
      }
    });

    /* новая вкладка */
    E.ntForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const selected = pickSelected(E.ntSuggest);
      if (selected) chooseSuggestion(selected);
      else {
        const value = E.ntInput.value.trim();
        if (value) navigate(activeTab(), value);
      }
      E.ntInput.value = '';
      E.ntSuggest.hidden = true;
    });

    E.ntInput.addEventListener('focus', () => {
      renderSuggest(E.ntSuggest, E.ntInput.value);
    });

    E.ntInput.addEventListener('input', () => {
      renderSuggest(E.ntSuggest, E.ntInput.value);
    });

    E.ntInput.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        moveSuggestion(E.ntSuggest, event.key === 'ArrowDown' ? 1 : -1);
      } else if (event.key === 'Escape') {
        E.ntSuggest.hidden = true;
      }
    });

    E.ntInput.addEventListener('blur', () => {
      setTimeout(() => {
        E.ntSuggest.hidden = true;
      }, 120);
    });

    E.ntShortcuts.addEventListener('click', (event) => {
      if (event.target.closest('#ntAddShortcut')) {
        addShortcut();
        return;
      }
      const del = event.target.closest('[data-del-url]');
      if (del) {
        event.stopPropagation();
        S.settings.shortcuts = (S.settings.shortcuts || []).filter(
          (item) => normalizeHost(item.url) !== normalizeHost(del.dataset.delUrl)
        );
        saveSettings({ shortcuts: S.settings.shortcuts }, true);
        renderShortcuts();
        return;
      }
      const open = event.target.closest('[data-open-url]');
      if (open) navigate(activeTab(), open.dataset.openUrl);
    });

    /* ошибки */
    E.errRetry.addEventListener('click', () => {
      const tab = activeTab();
      if (!tab) return;
      E.errorLayer.hidden = true;
      if (tab.webview) {
        try {
          const pending = tab.webview.reload();
          if (pending && typeof pending.catch === 'function') pending.catch(() => {});
        } catch {
          if (tab.url) createWebview(tab, tab.url);
        }
      } else if (tab.url) {
        createWebview(tab, tab.url);
      }
    });
    E.errHome.addEventListener('click', () => goHome());
    E.errSearch.addEventListener('click', () => {
      const tab = activeTab() || createTab();
      const failed = (tab.error && tab.error.url) || tab.url || E.address.value || '';
      let query = failed;
      try {
        query = new URL(failed).hostname.replace(/^www\./, '');
      } catch {
        /* оставляем как есть */
      }
      hideSuggest();
      if (query) navigate(tab, engineUrl(query));
    });
  }

  function bindLogin() {
    E.loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = E.loginName.value.trim();
      if (!name) {
        E.loginName.focus();
        E.loginName.style.borderColor = 'var(--danger-line)';
        setTimeout(() => {
          E.loginName.style.borderColor = '';
        }, 900);
        return;
      }
      try {
        S.profile = await window.cb.state.setProfile({ name });
      } catch {
        S.profile = { ...S.profile, name };
      }
      updateProfileUI();
      hideLogin();
      if (!S.started) start();
      else toast({ kind: 'good', text: `С возвращением, ${name}` });
    });
  }

  async function checkUpdates() {
    if (S.update && S.update.path) {
      window.cb.update.open(S.update.path);
      return;
    }
    toast({ kind: 'info', text: 'Проверяем обновления…' });
    try {
      const result = await window.cb.update.check();
      if (result && result.error) {
        toast({ kind: 'error', text: 'Невозможно проверить наличие обновлений' });
      }
    } catch {
      toast({ kind: 'error', text: 'Невозможно проверить наличие обновлений' });
    }
  }

  function handleShortcut(action) {
    if (action === 'new-tab') createTab();
    else if (action === 'close-tab') {
      if (S.activeId) closeTab(S.activeId);
    } else if (action === 'focus-address') {
      E.address.focus();
      E.address.select();
    } else if (action === 'incognito') toggleIncognito();
    else if (action === 'reopen-tab') createTab();
    else if (action === 'downloads') showDownloads(true);
  }

  function bindGlobalKeys() {
    document.addEventListener('keydown', (event) => {
      const ctrl = event.ctrlKey || event.metaKey;
      const key = String(event.key || '').toLowerCase();
      const code = String(event.code || '');
      /* code не зависит от раскладки: на русской Ctrl+T приходит как key «е», code KeyT */
      const isLetter = (letter) => (code ? code === `Key${letter.toUpperCase()}` : key === letter);

      if (key === 'escape' || code === 'Escape') {
        if (S.modal) {
          closeModal();
          return;
        }
        if (E.menu.classList.contains('open')) {
          closeMenu();
          return;
        }
        hideSuggest();
        return;
      }

      if (ctrl && isLetter('t')) {
        event.preventDefault();
        createTab();
      } else if (ctrl && isLetter('w')) {
        event.preventDefault();
        if (S.activeId) closeTab(S.activeId);
      } else if (ctrl && isLetter('l')) {
        event.preventDefault();
        E.address.focus();
        E.address.select();
      } else if (ctrl && isLetter('r')) {
        event.preventDefault();
        reloadActive();
      } else if (ctrl && isLetter('j')) {
        event.preventDefault();
        showDownloads(true);
      } else if (ctrl && event.shiftKey && isLetter('n')) {
        event.preventDefault();
        toggleIncognito();
      } else if (ctrl && (code ? /^Digit[1-9]$/.test(code) : /^[1-9]$/.test(key))) {
        const index = Number(code ? code.slice(5) : key) - 1;
        if (S.tabs[index]) {
          event.preventDefault();
          activateTab(S.tabs[index].id);
        }
      } else if (code === 'F12' || key === 'f12') {
        const tab = activeTab();
        if (tab && tab.webview) {
          event.preventDefault();
          try {
            tab.webview.openDevTools();
          } catch {
            /* ignore */
          }
        }
      }
    });
  }

  /* ================= память ================= */

  function startMemorySaver() {
    if (S.sleepTimer) clearInterval(S.sleepTimer);
    S.sleepTimer = setInterval(() => {
      if (!S.settings.memorySaver) return;
      const idle = 20 * 60 * 1000;
      for (const tab of S.tabs) {
        if (tab.id === S.activeId || !tab.webview || tab.loading || tab.incognito) continue;
        if (Date.now() - tab.lastActive < idle) continue;
        tab.sleeping = true;
        try {
          tab.webview.remove();
        } catch {
          /* ignore */
        }
        tab.webview = null;
      }
    }, 60000);
  }

  /* ================= запуск ================= */

  function start() {
    if (S.started) return;
    S.started = true;
    updateProfileUI();
    if (!S.tabs.length) createTab();
    startMemorySaver();
  }

  async function boot() {
    cache();
    bindWindow();
    bindLogin();
    bindChrome();
    bindGlobalKeys();
    applySettings();

    window.CBAI.init({
      ai: S.settings.ai,
      provider: S.settings.ai.provider,
      openSettings: openAiSettings,
      openChooser: openAiChooser,
      onProvider: (provider) => saveSettings({ ai: { provider } }, true),
      toast
    });

    try {
      const snapshot = await window.cb.state.get();
      S.profile = snapshot.profile || S.profile;
      S.settings = { ...S.settings, ...(snapshot.settings || {}), ai: { ...S.settings.ai, ...(snapshot.settings?.ai || {}) } };
      S.history = snapshot.history || [];
      S.searches = snapshot.searches || [];
      S.passwords = snapshot.passwords || [];
    } catch (error) {
      console.error('Не удалось загрузить состояние', error);
    }

    try {
      const theme = await window.cb.app.theme();
      S.systemScheme = theme.dark ? 'dark' : 'light';
    } catch {
      /* ignore */
    }

    applySettings();
    updateProfileUI();
    seedShortcuts();
    renderShortcuts();
    window.CBAI.setProvider(S.settings.ai.provider);

    window.cb.app.onTheme(({ dark }) => {
      S.systemScheme = dark ? 'dark' : 'light';
      applySettings();
    });

    window.cb.ui.onNewWindow(({ url }) => {
      if (!url) return;
      const active = activeTab();
      if (active && active.view === 'newtab' && !active.url && !active.incognito) {
        navigate(active, url);
      } else {
        createTab({ url });
      }
    });
    window.cb.ui.onShortcut(({ action }) => handleShortcut(action));
    window.cb.ui.onToast((data) => toast(data));
    try {
      window.cb.app.ready?.().catch(() => {});
    } catch {
      /* ignore */
    }

    window.cb.downloads.onChanged((list) => {
      if (Array.isArray(list)) {
        S.downloads = list;
        renderDownloads();
      }
    });
    window.cb.downloads.onShow(() => showDownloads(true));

    window.cb.privacy.onBlocked((data) => {
      clearTimeout(S.shieldTimer);
      S.shieldTimer = setTimeout(() => bumpShield(data), 120);
    });

    window.cb.update.onAvailable((data) => {
      S.update = { ...S.update, ...data };
      toast({ kind: 'info', text: `Доступно обновление ${data.version}`, sub: 'Скачиваем в фоне…' });
    });
    window.cb.update.onDownloaded((data) => {
      S.update = { ...S.update, ...data };
      toast({
        kind: 'good',
        text: 'Обновление скачано',
        sub: `Open Browser ${data.version} · откройте папку через «Проверить обновления»`
      });
    });
    window.cb.update.onNone((data) => {
      toast({ kind: 'good', text: 'Обновлений нет', sub: `Версия ${data.version} актуальна` });
    });
    window.cb.update.onError(() => {
      toast({ kind: 'error', text: 'Невозможно проверить наличие обновлений' });
    });

    try {
      S.versions = await window.cb.app.versions();
    } catch {
      /* ignore */
    }

    refreshDownloads();
    try {
      const stats = await window.cb.privacy.stats();
      S.privacyTotal = stats.total || 0;
      bumpShield({ total: S.privacyTotal, newTotal: stats.newTotal || 0 });
    } catch {
      /* ignore */
    }

    if (!S.profile.name) {
      showLogin();
      setTimeout(() => E.loginName.focus(), 350);
    } else {
      hideLogin(true);
      start();
    }

    S.ready = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
