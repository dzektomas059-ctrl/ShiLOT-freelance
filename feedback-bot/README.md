# Feedback Bot — Telegram-бот для обратной связи

Бот принимает сообщения от пользователей (текст, фото, видео, документы, голосовые) и анонимно пересылает их администратору. Админ отвечает через `Reply`, и бот доставляет ответ пользователю.

## 📁 Структура проекта

```
feedback-bot/
├── main.py           # Точка входа
├── config.py         # Загрузка конфигурации из .env
├── db.py             # Работа с SQLite (aiosqlite)
├── middlewares.py    # ThrottlingMiddleware (анти-флуд)
├── handlers.py       # Обработчики сообщений
├── requirements.txt  # Зависимости
├── .env              # Секреты (НЕ коммитить в git!)
└── .env.example      # Пример конфигурации
```

## 🚀 Установка и запуск

### 1. Клонируйте/скачайте проект
```bash
cd feedback-bot
```

### 2. Создайте виртуальное окружение
```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux/macOS
python3 -m venv venv
source venv/bin/activate
```

### 3. Установите зависимости
```bash
pip install -r requirements.txt
```

### 4. Настройте `.env` файл
Файл `.env` уже создан с вашими данными:
```env
BOT_TOKEN=8569276332:AAHpC63Fvjiezfo7d2W8wB2_GCNXhPSpqQU
ADMIN_CHAT_ID=7495008941
DB_PATH=feedback_bot.db
THROTTLE_RATE=3.0
```

> **Важно:** Никогда не публикуйте `.env` в открытый доступ (добавьте в `.gitignore`).

### 5. Запустите бота
```bash
python main.py
```

Бот запустится в режиме long polling. Логи будут в консоли.

## 🛑 Остановка
`Ctrl+C` в терминале.

## 📦 Запуск на сервере (systemd)

Создайте сервис `/etc/systemd/system/feedback-bot.service`:

```ini
[Unit]
Description=Feedback Telegram Bot
After=network.target

[Service]
Type=simple
User=your_user
WorkingDirectory=/path/to/feedback-bot
ExecStart=/path/to/feedback-bot/venv/bin/python main.py
Restart=always
RestartSec=10
Environment=PYTHONUNBUFFERED=1

[Install]
WantedBy=multi-user.target
```

Затем:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now feedback-bot
sudo systemctl status feedback-bot
```

Логи: `journalctl -u feedback-bot -f`

## 🔧 Как это работает

| Этап | Что происходит |
|------|----------------|
| 1. Пользователь пишет боту | Любой контент в личке |
| 2. Бот копирует сообщение админу | `copy_to` — сохраняет медиа, подписи, форматирование |
| 3. Бот отправляет инфо об отправителе | Имя, @username, User ID (HTML) |
| 4. Бот сохраняет в БД | `admin_message_id` → `user_id` |
| 5. Админ отвечает `Reply` на сообщение бота | Бот перехватывает через фильтр `F.reply_to_message` |
| 6. Бот находит `user_id` в БД | По `reply_to_message.message_id` |
| 7. Бот копирует ответ пользователю | `copy_to(chat_id=user_id)` |
| 8. Ошибки доставки | Админ получает уведомление (блокировка, несуществующий чат) |

## 🛡 Анти-флуд (Throttling)

- По умолчанию: **1 сообщение в 3 секунды** на пользователя
- Настраивается в `.env`: `THROTTLE_RATE=3.0`
- Админ (`ADMIN_CHAT_ID`) не ограничен
- Реализовано через `ThrottlingMiddleware` в `middlewares.py`

## 🗄 База данных

Таблица `message_links`:
```sql
CREATE TABLE message_links (
    admin_message_id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```
Создаётся автоматически при старте (`init_db()` в `db.py`).

## 📋 Поддерживаемые типы сообщений

- Текст (с форматированием HTML/Markdown)
- Фото (с подписями)
- Видео (с подписями)
- Документы
- Голосовые сообщения
- Видео-кружки (video notes)
- Стикеры
- Локации
- Контакты

Все пересылаются через `message.copy_to()` — сохраняет всё содержимое.

## ⚠️ Важные нюансы

1. **Бот должен быть админом в группе** (если `ADMIN_CHAT_ID` — группа), иначе не увидит reply.
2. **Reply работает только на сообщения от бота** — админ должен отвечать именно на сообщение, которое прислал бот (скопированное от пользователя).
3. **Приватность**: пользователь не видит ID админа, админ видит только то, что отправляет бот (имя, username, ID).
4. **Блокировка бота пользователем**: при ответе админ получит уведомление «Не удалось доставить сообщение. Вероятно, пользователь заблокировал бота».

## 📝 Лицензия

MIT — используйте свободно.