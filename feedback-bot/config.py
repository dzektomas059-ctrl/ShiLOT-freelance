"""
Конфигурация бота: загрузка переменных окружения из .env файла.
"""

import os
from dotenv import load_dotenv

# Загружаем переменные из .env
load_dotenv()

# Токен бота (получить у @BotFather)
BOT_TOKEN = os.getenv("BOT_TOKEN")

# ID администратора (или ID группы администраторов).
# Можно получить, написав боту @userinfobot или через @RawDataBot.
# Если несколько админов — укажите ID группы/супергруппы, куда бот будет пересылать сообщения.
ADMIN_CHAT_ID = int(os.getenv("ADMIN_CHAT_ID", 0))

# Путь к файлу базы данных SQLite
DB_PATH = os.getenv("DB_PATH", "feedback_bot.db")

# Настройки троттлинга (анти-флуд)
THROTTLE_RATE = float(os.getenv("THROTTLE_RATE", "3.0"))  # секунд между сообщениями от одного пользователя

# Приветственное сообщение для команды /start
WELCOME_TEXT = (
    "👋 Привет! Я бот для обратной связи.\n\n"
    "📝 Напишите мне любое сообщение — текст, фото, видео, документ или голосовое — "
    "и я анонимно перешлю его администратору.\n\n"
    "🔒 Ваш ID не будет виден администратору напрямую, "
    "но он сможет ответить вам через меня."
)

if not BOT_TOKEN:
    raise ValueError("❌ BOT_TOKEN не задан в .env файле!")

if ADMIN_CHAT_ID == 0:
    raise ValueError("❌ ADMIN_CHAT_ID не задан в .env файле!")