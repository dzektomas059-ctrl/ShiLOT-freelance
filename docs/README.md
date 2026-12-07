# ShiLOT

Фриланс-маркетплейс на модульном ES-стеке (Vanilla ESM + CSS + Service Worker) с бэкендом на Supabase (Auth, Postgres + RLS, Realtime, Storage, Edge Functions).

**Live:** https://dzektomas059-ctrl.github.io/shilot-freelance/

## Архитектура проекта

- `docs/index.html` — точка входа SPA (подключает `css/bundle.css?v=37` и `js/app.min.js?v=37`, управляет `APP_VERSION`)
- `docs/js/` — исходные ES-модули (`config.js`, `utils.js`, `api.js`, `auth.js`, `realtime.js`, `chat-controller.js`, `ui.js`, `app.js`) и их минифицированные версии (`*.min.js`)
- `docs/css/styles.css` — исходные стили и минифицированный бандл `docs/css/bundle.css`
- `docs/sw.js` — Service Worker с `PRECACHE` (обновляется через `node update-sw-precache.js`)
- `supabase/migrations/` — SQL-миграции схемы, RLS-политик, триггеров и RPC
- `supabase/functions/` — Deno Edge Functions (`paygate-create-payment`, `paygate-webhook`, `_shared/cors.ts`)

## Основные возможности

- Авторизация (Supabase Email + Password, Google OAuth, демо-вход), синхронизация профилей и статусы
- Биржа заданий, каталог услуг (`Услуги`), Таверна проектов с коннектами и квестами
- Realtime-чат (`messages`) с вложениями (изображения, файлы, голосовые), редактированием и удалением
- Профили, портфолио, отзывы (1–5 звёзд), безопасная сделка / PayGate-кошелёк и админ-панель
- `#offer/:taskId` — форма отклика с загрузкой видео в `portfolio_videos`

## Локальная разработка и сборка

```bash
npm install
npm run dev          # Vite dev-сервер (порт 3000, root: docs)
npm run lint         # проверка синтаксиса JS (docs/js/*.js и docs/sw.js)
npm run build        # обновление PRECACHE в sw.js + сборка в ../dist
```

После редактирования исходников в `docs/js/*.js` или `docs/css/styles.css` пересоберите минифицированные файлы (`*.min.js`, `css/bundle.css`) через `esbuild`, обновите `APP_VERSION` / `?v=...` в `docs/index.html` и запустите `npm run update-sw`.
