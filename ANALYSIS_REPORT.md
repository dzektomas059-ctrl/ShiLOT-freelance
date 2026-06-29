# Анализ проекта `minilit-freelance`

## 1. Краткий обзор

Репозиторий содержит **три независимых подпроекта**:

| Компонент | Путь | Стек | Назначение |
|-----------|------|------|------------|
| **MiniLIT** | `docs/` | HTML/CSS/JS (SPA) + Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions в Deno/TS) | Фриланс-маркетплейс (биржа заданий, услуги, таверна проектов, чат, отзывы, эскроу, админка) |
| **VertCut** | `vertcut/` | HTML/CSS/JS, FFmpeg.wasm, mp4box.js, mp4-muxer, Transformers.js (Whisper) | Браузерная нарезка видео + автосубтитры (все вычисления на стороне клиента) |
| **Feedback Bot** | `feedback-bot/` | Python 3 + aiogram 3.x + aiosqlite | Telegram-бот для обратной связи (пересылка сообщений админу) |
| **Скрипты** | `scripts/` | Python 3 | Сидер БД, запуск SQL, генерация PWA-иконок |

---

## 2. Детальный анализ

### 2.1. Структура проекта

```
minilit_freelance/
├── docs/                              # Публикуется на GitHub Pages (SPA + SQL + Edge Functions)
│   ├── index.html                    # HTML-шаблон (лёгкий, ~800 строк)
│   ├── js/                           # Модульная архитектура (ES-модули)
│   │   ├── app.js                    # Роутер, рендеринг, инициализация
│   │   ├── api.js                    # App-объект, Supabase-клиент, мутации
│   │   ├── ui.js                     # View-функции и HTML-генераторы
│   │   ├── utils.js                  # Утилиты: форматирование, безопасность
│   │   ├── auth.js                   # Авторизация, регистрация, модалки
│   │   └── config.js                 # Supabase-конфиг
│   ├── server.py                     # Dev-сервер Python
│   ├── sw.js                         # Service Worker (push-уведомления)
│   ├── manifest.json                 # PWA манифест
│   ├── _headers                     # CSP и security-заголовки для GitHub Pages
│   ├── robots.txt, sitemap.xml      # SEO
│   ├── MINILIT_DESCRIPTION.md        # Полная документация архитектуры
│   ├── icons/                        # PWA иконки
│   └── supabase/functions/send-email/ # Edge-функция отправки email (Deno + nodemailer)
│
├── supabase/
│   └── functions/
│       ├── create-payment-intent/    # Stripe — создание платежа (Deno)
│       ├── confirm-payment/          # Stripe — подтверждение (Deno)
│       └── stripe-webhook/           # Stripe — вебхук (Deno)
│
├── feedback-bot/                     # Telegram бот
│   ├── main.py, config.py, db.py, handlers.py, middlewares.py
│   ├── requirements.txt, .env.example, README.md
│   └── feedback_bot.db               # ⚠️ СНАПШОТ БД — закоммичен в git
│
├── vertcut/
│   ├── index.html                    # Всё приложение (CSS + HTML + JS)
│   └── coi-serviceworker.js          # COOP/COEP service worker + transcode guard
│
└── scripts/
    ├── seed.py                       # Сидер демо-данных
    ├── run_sql.py                    # Выполнение SQL через Management API
    └── icons/make_icons.py           # Генератор PWA иконок
```

### 2.2. Архитектура

**MiniLIT:**
- Single-Page Application с hash-based роутингом (~20 маршрутов)
- Разделена на ES-модули: `ui.js` (~2800 строк, view-функции), `api.js` (~1800 строк, App-объект), `app.js` (~560 строк, роутер + инициализация), `utils.js` (~200 строк, утилиты), `auth.js` (~260 строк, авторизация)
- Состояние: объект `App.state` с кэшированием всех сущностей
- Supabase Realtime (postgres_changes) + polling fallback (3с) для сообщений
- SQL схема: 22 таблицы, Row-Level Security, триггеры, эскроу-функции
- 3 Stripe Edge Functions (Deno) для платежей
- 1 Edge Function для email-уведомлений (nodemailer)

**VertCut:**
- Однофайловое приложение (CSS + HTML + JS)
- Все вычисления в браузере (FFmpeg.wasm через SharedArrayBuffer)
- COI service worker для подстановки COOP/COEP заголовков
- Transcode guard (защита от перезагрузки во время конвертации AV1→H.264)

**Feedback Bot:**
- Классическая архитектура aiogram: Dispatcher → Router → Handler
- SQLite для хранения связок admin_message_id → user_id
- Middleware для throttling

---

## 3. Найденные проблемы

### КРИТИЧЕСКИЕ (P0)

#### 1. Секреты в README (скомпрометированный токен бота)
- **Файл:** `feedback-bot/README.md` строка 45
- **Проблема:** В секции "Настройте `.env` файл" указан **реальный** `BOT_TOKEN=8569276332:AAHpC63Fvjiezfo7d2W8wB2_GCNXhPSpqQU` и `ADMIN_CHAT_ID=7495008941`
- **Риск:** Токен уже в git-истории. Любой, у кого есть доступ к репозиторию, может управлять ботом. Токен нужно немедленно отозвать через @BotFather.
- **Рекомендация:** (1) Немедленно сбросить токен у BotFather. (2) Удалить токен из git-истории через `git filter-branch` или `bfg-repo-cleaner`.

#### 2. Файл БД закоммичен в git
- **Файл:** `feedback-bot/feedback_bot.db`
- **Проблема:** SQLite база данных с `INSERT OR REPLACE INTO message_links` данными закоммичена в репозиторий
- **Риск:** Содержит user_id и связки с admin_message_id — утечка приватных данных пользователей
- **Рекомендация:** (1) Добавить `*.db` в `.gitignore`. (2) Удалить файл из git-истории. (3) Если бот использовался — уведомить пользователей.

#### 3. CSP допускает `unsafe-inline` и `unsafe-eval`
- **Файлы:** `docs/_headers:2`, `docs/index.html:9-10`, `docs/server.py:14`
- **Проблема:** `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://unpkg.com https://cdn.jsdelivr.net`
- **Риск:** XSS-атаки: если злоумышленник найдёт инъекцию, `unsafe-eval` позволит выполнить произвольный код
- **Рекомендация:** Частично оправдано (SPA без сборщика), но минимизировать: убрать `unsafe-eval`, если нет `eval()` в коде.

#### 4. Supabase project ref раскрыт
- **Файл:** `supabase/.temp/linked-project.json`
- **Проблема:** project ref `lxvukurfxnienvshqyvy`, organization_id и name в открытом доступе
- **Риск:** Целевая атака на конкретный проект Supabase
- **Рекомендация:** Добавить `supabase/.temp/` в `.gitignore`.

#### 5. Stripe Edge Functions: пустые строки вместо ключей
- **Файлы:** `supabase/functions/*/index.ts`
- **Проблема:** `Deno.env.get("STRIPE_SECRET_KEY") ?? ""` — если переменная не задана, используется пустая строка
- **Риск:** Тихие ошибки без понятного сообщения об отсутствии конфигурации
- **Рекомендация:** Выбрасывать ошибку при старте, если ключи не заданы.

### ВЫСОКИЕ (P1)

#### 6. ~~Монолитный SPA-файл (6400+ строк)~~ ✅ Исправлено
- **Файл:** `docs/index.html` → разбит на `docs/js/*.js` (ES-модули)
- **Было:** Всё приложение — один файл: ~1000 строк CSS, ~300 строк HTML, ~5000 строк JS. JS содержит ~252К символов.
- **Стало:** Лёгкий HTML-шаблон + 5 модулей: `app.js` (роутер), `api.js` (стейт + Supabase), `ui.js` (view-функции), `auth.js` (авторизация), `utils.js` (утилиты)
- **Результат:** Поддерживаемость улучшена, код разделён по ответственности, используются ES-импорты

#### 7. Нет idempotency-key в Stripe webhook
- **Файл:** `supabase/functions/stripe-webhook/index.ts`
- **Проблема:** При получении `payment_intent.succeeded` нет проверки, был ли этот event уже обработан
- **Риск:** При повторной доставке от Stripe баланс будет зачислен дважды
- **Рекомендация:** Хранить `stripe_payment_id` с уникальным ограничением в `transactions`, добавить проверку перед вставкой.

#### 8. Дублирование SQL-схем
- **Файлы:** `docs/sql/schema.sql`, `docs/sql/setup_supabase.sql`, `docs/sql/rls.sql`
- **Проблема:** `setup_supabase.sql` (944 строки) и `schema.sql` (522 строки) содержат пересекающуюся логику
- **Риск:** При выполнении не того файла можно получить неконсистентную БД
- **Рекомендация:** Оставить один основной миграционный файл, остальные сделать инкрементальными.

#### 9. Отсутствует проверка лимитов на загрузку файлов
- **VertCut index.html** — нет ограничений на размер/длительность видео
- **docs index.html** — нет лимитов на размер фото в чате, портфолио, аватарах
- **Риск:** Ошибка памяти (OOM) в браузере

### СРЕДНИЕ (P2)

#### 10. `feedback_bot.db` не в `.gitignore`
- **Рекомендация:** Добавить `*.db` в корневой `.gitignore`

#### 11. `supabase/.temp/` не в `.gitignore`
- Содержит локальное состояние CLI. Добавить в `.gitignore`.

#### 12. Middleware: импорт внутри функции
- **Файл:** `feedback-bot/middlewares.py:51`
- `from config import ADMIN_CHAT_ID` — импорт внутри `__call__`
- **Рекомендация:** Импортировать на уровне модуля.

#### 13. Нет SRI (Subresource Integrity) в VertCut
- CDN-скрипты загружаются без атрибутов `integrity` и `crossorigin`
- **Риск:** Если CDN скомпрометирован, вредоносный код будет выполнен в контексте страницы

#### 14. Слабый пароль по умолчанию
- **Файл:** `scripts/seed.py:8`
- `DEMO_PASSWORD = os.environ.get('DEMO_PASSWORD', 'changeme')`

#### 15. VertCut: Нет Retry-логики для FFmpeg загрузки
- Если FFmpeg.wasm не загрузился (сеть), приложение не перезагружает библиотеку

### НИЗКИЕ (P3)

#### 16. Hardcoded порт 8766 в `server.py`
#### 17. Нет Docker/devcontainer
#### 18. Смешанный язык комментариев (русский/английский)
#### 19. Нет CI/CD конфигурации (GitHub Actions)
#### 20. Нет линтинга/formatter конфигов (.pylintrc, .eslintrc, prettier)

---

## 4. Рекомендации по улучшению

### Приоритет 0 — Безопасность (немедленно)

| # | Что сделать | Почему |
|---|-------------|--------|
| 1 | Отозвать BOT_TOKEN через @BotFather | Токен в git-истории |
| 2 | Добавить `*.db` и `supabase/.temp/` в `.gitignore` | Утечка данных |
| 3 | Очистить git-историю от токена и БД (`git filter-branch` или `bfg`) | Зачистить следы |
| 4 | Заменить `?? ""` на проверки с выбрасыванием ошибки в Edge Functions | Явный failure вместо тихого |
| 5 | Добавить idempotency key в stripe-webhook | Предотвратить двойную оплату |

### Приоритет 1 — Архитектура (краткосрочно)

| # | Что сделать |
|---|-------------|
| 6 | ~~Разделить `docs/index.html` на модули~~ ✅ Выполнено — теперь `docs/js/*.js` (5 ES-модулей) |
| 7 | Консолидировать SQL-миграции в один файл с версионированием |
| 8 | Добавить лимиты на загрузку файлов (размер, длительность, формат) |
| 9 | Установить SRI-хэши для всех CDN-ресурсов |
| 10 | Добавить `@typescript-eslint` и `prettier` конфигурации |

### Приоритет 2 — Качество (среднесрочно)

| # | Что сделать |
|---|-------------|
| 11 | Добавить GitHub Actions — CI (линтер, typecheck, тесты) и CD (деплой) |
| 12 | Написать unit-тесты для Edge Functions и VertCut |
| 13 | Добавить Docker Compose для локальной разработки |
| 14 | Исправить импорты в middlewares.py |
| 15 | Внедрить логирование в seed.py (вместо print + sys.exit) |

---

## 5. Итоговая оценка проекта

**Сильные стороны:**
- Продуманная БД-схема (эскроу, RLS, триггеры, state machine)
- CSP и security-заголовки настроены (несмотря на `unsafe-eval`)
- VertCut — впечатляющий клиентский функционал (FFmpeg.wasm + Whisper)
- Feedback Bot написан чисто, modular
- Хорошая документация (MINILIT_DESCRIPTION.md)

**Слабые стороны:**
- **Критическая утечка секретов** (токен бота + БД в git)
- **Монолитный SPA** (невозможно поддерживать в текущем виде)
- **Нет автоматизации** (CI/CD, тесты, линтеры)
- **Дублирование SQL** (риск неконсистентности)
- **Потенциальные финансовые риски** (отсутствие идемпотентности webhook)
