# Telegram bot for developer conditions

Бот показывает менеджерам отдела продаж условия по застройщикам из публичной Google Таблицы:

https://docs.google.com/spreadsheets/d/1_Udcpm6oIWIdROvbUEfhwohIHKt2NFdsFoHJZzA4AKc/edit?gid=1115972212#gid=1115972212

## Что умеет

- Ищет застройщика или раздел по текстовому запросу.
- Показывает список разделов из листа `Оглавление`.
- Читает вкладки таблицы напрямую через CSV-экспорт Google Sheets.
- Кэширует данные в памяти, чтобы ответы были быстрее.
- Разбивает длинные карточки на несколько Telegram-сообщений.

## Запуск

1. Установите Node.js 20 или новее.
2. Установите зависимости:

```bash
npm install
```

3. Создайте `.env` на основе `.env.example`:

```bash
cp .env.example .env
```

4. Вставьте токен бота от BotFather:

```env
TELEGRAM_BOT_TOKEN=123456:replace_me
```

5. Запустите бота:

```bash
npm start
```

## Деплой 24/7

GitHub подходит для хранения кода и автодеплоя, но не является постоянным сервером для Telegram-бота:

- GitHub Pages отдает статические сайты и не запускает Node.js-процесс.
- GitHub Actions предназначен для задач CI/CD, а не для бесконечного long polling процесса бота.

Для постоянной работы нужен worker-сервис на хостинге. В репозитории уже есть:

- `render.yaml` - конфигурация Render Background Worker.
- `Dockerfile` - контейнер для запуска на VPS, Fly.io, Railway, Render или другом Docker-хостинге.

### Вариант 1: Render через GitHub

1. Загрузите проект в GitHub.
2. Откройте Render и создайте Blueprint/Background Worker из этого репозитория.
3. Render прочитает `render.yaml` и создаст worker с командой:

```bash
npm start
```

4. В переменных окружения Render задайте секрет:

```env
TELEGRAM_BOT_TOKEN=ваш_токен_от_BotFather
```

5. Остальные переменные уже описаны в `render.yaml`, при необходимости поменяйте их в Render Dashboard:

```env
SPREADSHEET_ID=1_Udcpm6oIWIdROvbUEfhwohIHKt2NFdsFoHJZzA4AKc
INDEX_SHEET_NAME=Оглавление
CACHE_TTL_SECONDS=600
ALLOWED_CHAT_IDS=
```

6. После успешного деплоя остановите локальный `npm start` на своем ПК. Один и тот же Telegram-бот не должен одновременно работать в двух местах с одним токеном.

### Вариант 2: Docker на любом сервере

На сервере, где установлен Docker:

```bash
docker build -t developer-info-telegram-bot .
docker run -d --name developer-info-telegram-bot --restart unless-stopped \
  --env TELEGRAM_BOT_TOKEN=ваш_токен_от_BotFather \
  --env SPREADSHEET_ID=1_Udcpm6oIWIdROvbUEfhwohIHKt2NFdsFoHJZzA4AKc \
  --env INDEX_SHEET_NAME=Оглавление \
  --env CACHE_TTL_SECONDS=600 \
  developer-info-telegram-bot
```

Файл `.env` не нужно загружать в GitHub. Секреты задаются в настройках хостинга или через переменные окружения сервера.

## Команды в Telegram

- `/start` - краткая подсказка.
- `/list` - список застройщиков и общих разделов.
- `/refresh` - сбросить кэш и заново прочитать оглавление.
- Любой текст - поиск по названию, например `Брусника`, `4D`, `Комиссия`.

## Настройки

Все настройки задаются через переменные окружения:

- `TELEGRAM_BOT_TOKEN` - токен Telegram-бота, обязательный.
- `SPREADSHEET_ID` - ID Google Таблицы.
- `INDEX_SHEET_NAME` - лист со списком вкладок, по умолчанию `Оглавление`.
- `CACHE_TTL_SECONDS` - срок жизни кэша, по умолчанию 600 секунд.
- `ALLOWED_CHAT_IDS` - необязательный список разрешённых chat ID через запятую.

Таблица должна быть доступна по ссылке. Если доступ закрыть, бот не сможет читать CSV без отдельной авторизации Google API.
