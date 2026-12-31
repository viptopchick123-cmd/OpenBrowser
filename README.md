# Open Browser

Браузер для Windows на Electron и мобильные приложения для Android и iOS
с упрощённым интерфейсом для телефонов.

Репозиторий: https://github.com/viptopchick123-cmd/OpenBrowser

## Мобильная версия

Версия для телефонов живёт в папке `mobile/`:

- `mobile/android` — приложение для Android (APK);
- `mobile/ios` — приложение для iPhone (IPA).

Интерфейс для телефонов урезан: скрыты лишние кнопки, слева открывается меню
(новая вкладка, история, закладки, настройки, о программе), справа — список
вкладок, сверху — поисковая строка, снизу — только основные кнопки навигации
(назад, вперёд, обновить, домой, вкладки).

Что умеет мобильная версия: поиск в Google / Яндекс / DuckDuckGo / Bing,
вкладки, история, закладки, загрузки файлов, очистка истории и данных сайтов.
При скачивании файла открывается системное окно сохранения: можно изменить
имя файла и выбрать папку (а не сохранять сразу в «Загрузки»).

### Скачать

Файлы лежат в релизе `mobile-v1.0.0`:

- `OpenBrowser-Mobile.apk` — для Android. Скачайте и установите, разрешив
  установку из неизвестных источников.
- `OpenBrowser-Mobile-unsigned.ipa` — для iPhone. Файл неподписанный
  (подпись IPA возможна только с Mac и Apple ID), поэтому подпишите его
  через AltStore, Sideloadly или TrollStore.

### Сборка

Сборка идёт автоматически в GitHub Actions при изменениях в `mobile/`
(workflow `.github/workflows/mobile.yml`) и выкладывает APK и IPA в релиз
`mobile-v1.0.0`.

Локально:

```powershell
# Android (нужны JDK 17 и Android SDK)
cd mobile\android
gradle assembleRelease
```

```bash
# iOS (нужен macOS с Xcode и XcodeGen)
cd mobile/ios
xcodegen generate
xcodebuild -project OpenBrowser.xcodeproj -scheme OpenBrowser -configuration Release -sdk iphoneos CODE_SIGNING_ALLOWED=NO build
```

## Версия для Windows

Браузер для Windows на Electron: вкладки, быстрые ссылки, защита от трекеров,
сохранение паролей, панель помощника и обновления из GitHub Releases.

### Возможности

- Панель помощника: можно выбрать, какие нейросети показывать в переключателе
  (Gemini, ChatGPT, DeepSeek, Claude, Grok, Copilot, Perplexity, Qwen, Le Chat,
  Kimi, Meta AI, GigaChat), и добавить свои — по названию и ссылке.
- Назначение браузером по умолчанию: «Настройки» → раздел «Браузер» →
  «Сделать браузером по умолчанию».
- Темы оформления: 26 тем (тёмные, светлые, цветные и темы с обоями).
- Обои новой вкладки: 6 AI-сгенерированных фонов; выбор «Как в теме»,
  «Без обоев» или любые обои вручную.
- Гирлянда вокруг надписи OPEN на новой вкладке.
- Снег на новой вкладке: включается и выключается в настройках.
- Языки интерфейса: русский, английский, немецкий, французский, испанский,
  итальянский, португальский, польский, украинский, турецкий, китайский,
  японский и корейский.
- Проверка обновлений идёт по релизам GitHub-репозитория
  (`viptopchick123-cmd/OpenBrowser`).

Установщик `OpenBrowserSetup.exe` удалён. Готовая версия для Windows
распространяется архивом `OpenBrowser-App.zip` в релизах GitHub.

### Сборка для Windows

```powershell
npm install
npm start
```

Собрать папку приложения:

```powershell
npm run pack
```

Собрать обновлятор:

```powershell
powershell -ExecutionPolicy Bypass -File build\build-tools.ps1
```

`build\build-tools.ps1` собирает только `OpenBrowserUpdater.exe` в
`build\updater`. Фоновый обновлятор проверяет GitHub каждые 90 минут и
скачивает новый `OpenBrowser-App.zip` в папку обновлений. Ручная проверка:
меню → «Проверить обновления».

Репозиторий по умолчанию задан в `build/BuildInfo.cs`, `src/main/updater.js`
и `src/main/store.js`.

## Структура

- `src/main` — главный процесс, сессии, вкладки, защита, обновления;
- `src/renderer` — интерфейс браузера для Windows (темы, обои, локализация);
- `build/updater` — исходники фонового обновлятора;
- `mobile/android` — исходники приложения для Android;
- `mobile/ios` — исходники приложения для iPhone;
- `.github/workflows/mobile.yml` — сборка APK и IPA и публикация релиза.
