# Брифинг для ИИ-агента: баги чата в MiniLIT и как их доисправить

Репозиторий: `dzektomas059-ctrl/minilit-freelance`
Ветка: `arena/019f5b76-minilit-freelance`
Последний фикс: коммит `72d5b57` (уже в ветке)

---

## 1. Симптомы, которые видел пользователь (ПК)

1. **Не переключаются диалоговые окна** — клики по элементам списка `.chat-item` игнорировались.
2. **Нельзя кликнуть ни на кого** в списке чатов (курсор реагирует, но ничего не происходит).
3. **При отправке сообщения перезагружается страница** (нативный сабмит формы).

## 2. Корневая причина

В `docs/sw.js` был Service Worker с:
- **cache-first** стратегией для `.js`/`.css`/`.png` и др.,
- **статичным** именем кэша `CACHE = 'minilit-v3'`, которое не бампалось при деплое.

После предыдущего рефакторинга (когда логика чата уехала в отдельный `docs/js/chat-controller.js`) браузеры пользователей продолжали загружать **старые** сборки `app.js` и `ui.js` из SW-кэша. В старой сборке:

- у `<form id="chatForm">` не было навешенного JS-обработчика `submit` → браузер делал нативный submit → **страница перезагружалась**;
- клики по `.chat-item` не обрабатывались корректно → **диалоги не переключались**.

Плюс `sw.js` не содержал в `PRECACHE` новые модули: `chat-controller.js` и `realtime.js`.

## 3. Файлы, которые я уже исправил в коммите `72d5b57`

| Файл | Что изменено |
|---|---|
| `docs/sw.js` | Версия кэша `v3 → v4`, стратегия для `.js/.css/.html/.json` — **network-first**, cache-first только для картинок/шрифтов. В `PRECACHE` добавлены `chat-controller.js` и `realtime.js`. Обработчик `message: 'SKIP_WAITING'`. |
| `docs/js/app.js` | При регистрации SW форсируется `skipWaiting` + автоматический `location.reload()` на `controllerchange`. В глобальном `document click` добавлена страховка `.chat-item[data-chat]` → `navigate('/messages?chat=...')`. |
| `docs/js/ui.js` | На форме чата (строка 2282) добавлен fallback: `action="javascript:void(0)" onsubmit="event.preventDefault();event.stopPropagation();return false;"` |
| `docs/js/chat-controller.js` | В `_bindForm` submit-listener добавлен ещё и в **capture-фазе** с `preventDefault`. Вызовы `_onSubmit` обёрнуты в `try/catch`. |

Diff доступен через `git show 72d5b57`.

---

## 4. Что ещё нужно улучшить (задачи для ИИ-агента)

Ниже — точные места и рекомендации. Каждая задача независимая, можно брать по очереди.

### 4.1 [БАГ] `_bindDialogs` в `chat-controller.js` вешает delegated-listener на `document` без AbortSignal

**Файл:** `docs/js/chat-controller.js`
**Строки:** 122–140

```js
_bindDialogs(signal) {
  const list = document.querySelector('.chat-items')
  if (!list) return
  list.addEventListener('click', function (e) {
    const item = e.target.closest('.chat-item')
    if (item && item.dataset.chat && String(item.dataset.chat) !== String(ChatStore.chatId)) {
      window.navigate('/messages?chat=' + item.dataset.chat)
    }
  }, { signal })
  document.addEventListener('click', ChatController._onDocChatClick)   // ← без signal
},
_onDocChatClick(e) {
  const item = e.target.closest('.chat-item')
  if (!item || !item.dataset.chat) return
  if (String(item.dataset.chat) === String(ChatStore.chatId)) return
  window.navigate('/messages?chat=' + item.dataset.chat)
},
```

**Проблемы:**
1. `list.addEventListener` навешен на **старый** DOM-узел. После каждого `render()` (`app.innerHTML = html`) `.chat-items` пересоздаётся, и listener висит на отсоединённом узле — бесполезен.
2. `document.addEventListener('click', ChatController._onDocChatClick)` регистрируется **при каждом** `mount()`, а снимается только по имени. Это работает, но плодит подписки при повторных монтированиях + не завязано на `AbortSignal`.
3. **Дублирует** тот же обработчик, который я уже добавил в `docs/js/app.js` (в глобальный `document click`).

**Что сделать:**
- Убрать `document.addEventListener('click', ChatController._onDocChatClick)` и метод `_onDocChatClick` полностью — теперь эту роль выполняет глобальный обработчик из `app.js`.
- `list.addEventListener` оставить, но перевешивать его при `mount()`, поскольку узел действительно новый — уже так и работает, ок.
- Убрать из `unmount()` строку `document.removeEventListener('click', ChatController._onDocChatClick)`.

### 4.2 [БАГ] Ошибка при получении realtime-сообщения из-за нестрогого сравнения UUID

**Файл:** `docs/js/api.js`
**Строка:** ~1963

```js
if (route === "messages" && activeChat && activeChat === chatId){
```

Здесь `activeChat` — строка из URL, `chatId` — значение из `n.data?.chatId`, которое может быть числом или строкой (зависит от того, как сохранена нотификация). Единственное оставшееся строгое сравнение без `String()`.

**Что сделать:** заменить на:
```js
if (route === "messages" && activeChat && String(activeChat) === String(chatId)){
```

### 4.3 [UX] При отправке скрин не должен скакать, если пользователь скроллит историю

**Файл:** `docs/js/chat-controller.js`, метод `_onSubmit`, строка ~258:

```js
ChatController.updateMessages()
ChatController._scrollToBottom('auto')
```

`_scrollToBottom` вызывается **безусловно** после отправки, даже если пользователь читает старые сообщения. Правильно: проверять `_shouldAutoScroll()` **перед** обновлением, но для **своих** сообщений всё же прокручивать вниз (это ожидаемое поведение).

**Что сделать:**
```js
const wasMine = true // это наше сообщение
ChatController.updateMessages()
if (wasMine || ChatController._shouldAutoScroll()) {
  ChatController._scrollToBottom('smooth')
}
```

### 4.4 [UX] Optimistic UI при отправке

Сейчас сообщение появляется только после ответа Supabase (300–800 мс). На медленной сети это заметно.

**Что сделать:** в `_onSubmit` перед `App.sendMessage`:
1. Создать временный объект `{ id: 'tmp-' + Date.now(), chatId, senderId: me.id, text: sendText, createdAt: Date.now(), _pending: true }`.
2. Пушнуть в `App.state.messages` и вызвать `updateMessages()`.
3. После успеха — заменить временный объект на пришедший с сервера (по совпадению текста и таймстампа) или просто убрать `_pending`.
4. При ошибке — удалить временный + показать toast.

В `renderChatMessagesBody` (`ui.js:2307`) для сообщений с `_pending: true` рисовать иконку `⏳` вместо галочки.

### 4.5 [БАГ] Двойная отправка при быстром двойном клике

Флаг `ChatStore.pendingSend = true` ставится, но кнопка `#sendBtn` блокируется только строкой `sendBtn.disabled = true` — этого достаточно, но при нажатии `Enter` два раза подряд событие `submit` летит **до** блокировки кнопки.

**Что сделать:** в самом начале `_onSubmit` добавить:
```js
if (ChatStore.pendingSend) return
ChatStore.pendingSend = true
const sendBtn = document.getElementById('sendBtn')
if (sendBtn) sendBtn.disabled = true
```

(перенести `sendBtn.disabled = true` вверх, до всех проверок).

### 4.6 [UX] Индикатор «печатает…» / online-статус собеседника

**Файл:** `docs/js/ui.js`, `viewMessages`, блок `.chat-head` (строка ~2270):

Сейчас в шапке чата рисуется только имя и специализация. Стоит добавить:
- Точку online (уже есть `App.isOnline(user)` в `aviHTML`, можно вынести в текст).
- Индикатор «печатает…» через Supabase Realtime Presence (это отдельная задача — можно поднять broadcast-канал `chat:{id}:typing`).

### 4.7 [БЕЗОПАСНОСТЬ] `renderChatMessagesBody` в `ui.js:2317`

```js
const fileHtml = m.fileName && ... ? '<div class="chat-file"><a href="' + esc(m.imageUrl) + '" ...
```

`m.imageUrl` может быть `javascript:` или `data:` — `esc` только экранирует HTML, но URL не валидирует. У тебя есть `safeUrl` в `utils.js` — использовать его:

```js
'<a href="' + esc(safeUrl(m.imageUrl)) + '" download="' + esc(m.fileName) + '" ...'
```

Аналогично в других местах, где src/href строится из данных пользователя.

### 4.8 [UX] Автоскролл при получении своего сообщения через realtime

**Файл:** `docs/js/chat-controller.js`, `_bindGlobalEvents`, строка ~172:

```js
window.addEventListener('chat:message', function (e) {
  const m = e.detail?.message
  if (!m || String(m.chatId) !== String(ChatStore.chatId)) return
  const me = App.me()
  if (m.senderId === me?.id) {
    ChatController._updateChatPreview(m.text)   // ← только превью, но не тело!
  } else {
    ChatController.updateMessages()
  }
}, { signal })
```

Если сообщение от **себя** пришло через realtime (например, отправлено с другого устройства) — тело чата не обновляется. Нужно вызвать `updateMessages()` и в этой ветке.

**Что сделать:**
```js
if (m.senderId === me?.id) {
  ChatController._updateChatPreview(m.text)
  ChatController.updateMessages()      // ← добавить
} else {
  ChatController.updateMessages()
}
```

### 4.9 [ПРОИЗВОДИТЕЛЬНОСТЬ] `updateMessages` перерисовывает весь `chatBody`

**Файл:** `docs/js/chat-controller.js`, метод `updateMessages` строка ~324:

```js
body.innerHTML = renderChatMessages(ChatStore.chatId)
```

На чатах с 200+ сообщениями каждый инкремент — полный ре-парсинг DOM. Оптимизация:
- Хранить `lastRenderedMessageId`.
- Если пришло новое сообщение — просто добавить его `insertAdjacentHTML('beforeend', ...)`.
- Полный ре-рендер — только на первом монтировании и при переключении чата.

### 4.10 [БАГ] На мобильном при возврате `← К диалогам` состояние ввода теряется

**Файл:** `docs/js/chat-controller.js`, `_bindBack`:

```js
_bindBack(signal) {
  const btn = document.getElementById('chatBackBtn')
  if (btn) {
    btn.addEventListener('click', function () { window.navigate('/messages') }, { signal })
  }
},
```

Клик по «Назад» уходит на `/messages` **без** `?chat=`, и следующий рендер выбирает `chats[0]`. Если пользователь напечатал текст, но не отправил — он теряется.

**Что сделать:** перед навигацией сохранять черновик:
```js
const input = document.getElementById('chatText')
if (input && input.value) {
  try { sessionStorage.setItem('draft:' + ChatStore.chatId, input.value) } catch(_){}
}
```

А в `mount()` при возврате в чат — восстанавливать:
```js
try {
  const draft = sessionStorage.getItem('draft:' + chatId)
  if (draft) {
    const el = document.getElementById('chatText')
    if (el) el.value = draft
    sessionStorage.removeItem('draft:' + chatId)
  }
} catch(_){}
```

### 4.11 [DOC] Обновить `docs/sw.js` при добавлении новых JS-модулей

Проблема воспроизведётся снова, если кто-то добавит новый `.js` модуль и забудет:
1. Внести в `PRECACHE` в `docs/sw.js`.
2. Бампнуть версию кэша `CACHE = 'minilit-vN'`.

**Что сделать:** добавить в `docs/README.md` секцию **«При добавлении нового JS-модуля»** с чек-листом.

Или ещё лучше — автоматизировать: в `vite.config.ts` собрать все `docs/js/*.js` в `PRECACHE` через плагин `vite-plugin-pwa` или через простой post-build скрипт.

---

## 5. Итоговый чек-лист для ИИ-агента

Приоритет 🔴 = критично, 🟡 = важно, 🟢 = nice to have.

- [ ] 🔴 **4.2** — исправить строгое сравнение chatId в `api.js:1963`
- [ ] 🔴 **4.1** — убрать дублирующий `_onDocChatClick` в `chat-controller.js`
- [ ] 🟡 **4.5** — перенести `sendBtn.disabled = true` в начало `_onSubmit`
- [ ] 🟡 **4.7** — обернуть URL в `safeUrl()` в `renderChatMessagesBody`
- [ ] 🟡 **4.8** — вызывать `updateMessages()` для своих сообщений тоже
- [ ] 🟡 **4.10** — сохранять черновик текста при выходе из чата
- [ ] 🟢 **4.3** — умный автоскролл после отправки
- [ ] 🟢 **4.4** — Optimistic UI отправки
- [ ] 🟢 **4.6** — статус online + «печатает…»
- [ ] 🟢 **4.9** — инкрементальный рендер сообщений
- [ ] 🟢 **4.11** — автоматизация PRECACHE в SW

---

## 6. Команды для проверки

```bash
# Синтаксическая проверка
node --check docs/js/app.js
node --check docs/js/ui.js
node --check docs/js/chat-controller.js
node --check docs/js/api.js
node --check docs/js/realtime.js
node --check docs/sw.js

# Локальный запуск (если есть python)
python3 docs/server.py

# Или через vite (из корня)
npx vite docs
```

## 7. Правила работы с веткой (Arena)

- Ветка **строго** `arena/019f5b76-minilit-freelance`.
- Пуш: `git push origin arena/019f5b76-minilit-freelance`.
- Не создавать другие ветки — Arena отслеживает сессию по этой.

---

## 8. Быстрая справка по коду

| Что | Где |
|---|---|
| Роутер SPA | `docs/js/app.js` → `parsePath`, `render`, `navigate` |
| Рендер страницы чата | `docs/js/ui.js` → `viewMessages` (строка 2229) |
| Логика контроллера чата | `docs/js/chat-controller.js` (весь файл, 390 строк) |
| Store чатов/сообщений | `docs/js/api.js` → `App.state.chats`, `App.state.messages` |
| Realtime подписки | `docs/js/realtime.js` → `RealtimeManager.mountChat` |
| Service Worker | `docs/sw.js` |
| RLS-политики чатов | `supabase/migrations/20260712000007_fix_chats_messages_recursion.sql` |

Все ID (chatId, userId и т.п.) — **UUID-строки** из Supabase. Всегда сравнивать через `String(a) === String(b)`, потому что из URL/data-атрибутов они всегда приходят строками.
