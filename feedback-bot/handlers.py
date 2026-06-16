"""
Обработчики сообщений:
- Для обычных пользователей (приём сообщений и пересылка админу)
- Для администратора (ответ пользователю через reply)
- Команда /start
"""

from aiogram import Router, F, Bot
from aiogram.types import Message, User
from aiogram.filters import CommandStart
from aiogram.exceptions import TelegramForbiddenError, TelegramBadRequest

from config import ADMIN_CHAT_ID, WELCOME_TEXT
from db import save_message_link, get_user_id_by_admin_message_id


# Роутер для пользователей
user_router = Router()


@user_router.message(CommandStart())
async def cmd_start(message: Message) -> None:
    """
    Обработчик команды /start для обычных пользователей.
    Показывает приветственное сообщение с инструкцией.
    """
    await message.answer(WELCOME_TEXT)


@user_router.message(F.chat.type == "private")
async def handle_user_message(message: Message, bot: Bot) -> None:
    """
    Обрабатывает любые сообщения от пользователей в личке.
    Копирует сообщение админу с информацией об отправителе.
    Сохраняет связь admin_message_id <-> user_id в БД.
    """
    user: User = message.from_user
    if user is None:
        return

    # Формируем информацию об отправителе
    username = f"@{user.username}" if user.username else "нет username"
    user_info = (
        f"📨 <b>Новое сообщение от пользователя:</b>\n"
        f"👤 <b>Имя:</b> {user.full_name}\n"
        f"🔗 <b>Username:</b> {username}\n"
        f"🆔 <b>User ID:</b> <code>{user.id}</code>\n"
        f"{'─' * 30}"
    )

    try:
        # 1. Сначала отправляем информацию об отправителе админу
        info_msg = await bot.send_message(
            chat_id=ADMIN_CHAT_ID,
            text=user_info,
            parse_mode="HTML"
        )

        # 2. Копируем оригинальное сообщение пользователя админу
        # copy_message сохраняет форматирование, медиа, подписи
        copied_msg = await message.copy_to(chat_id=ADMIN_CHAT_ID)

        # 3. Сохраняем связь: ID скопированного сообщения -> user_id
        # Используем ID скопированного сообщения (copied_msg.message_id),
        # на который админ будет делать reply
        await save_message_link(copied_msg.message_id, user.id)

        # Подтверждаем пользователю, что сообщение доставлено
        await message.answer("✅ Ваше сообщение передано администратору. Ожидайте ответа.")

    except Exception as e:
        # Логируем ошибку, но не падаем
        print(f"[ERROR] Failed to forward message from user {user.id}: {e}")
        await message.answer("❌ Произошла ошибка при отправке. Попробуйте позже.")


# Роутер для администратора
admin_router = Router()


# Фильтр: сообщения только от админа в чате админа
admin_filter = (F.chat.id == ADMIN_CHAT_ID) & (F.reply_to_message)


@admin_router.message(admin_filter)
async def handle_admin_reply(message: Message, bot: Bot) -> None:
    """
    Обрабатывает ответ администратора (reply на сообщение бота).
    Находит пользователя по ID сообщения, на которое сделан reply,
    и пересылает ответ пользователю.
    """
    # reply_to_message — это сообщение, на которое админ ответил
    # Оно должно быть сообщением от бота (скопированным от пользователя)
    replied_msg = message.reply_to_message

    if replied_msg is None or replied_msg.from_user is None:
        return

    # Проверяем, что это сообщение от бота (не от другого админа)
    # В aiogram 3.x у сообщений от бота from_user.id == bot.id
    # Но проще проверить через БД: есть ли такая связь
    admin_message_id = replied_msg.message_id

    # Ищем user_id в базе по admin_message_id
    user_id = await get_user_id_by_admin_message_id(admin_message_id)

    if user_id is None:
        # Связи нет — возможно, это старое сообщение или не от нашего бота
        await message.reply("⚠️ Не найден получатель. Возможно, сообщение слишком старое или связь утеряна.")
        return

    try:
        # Пересылаем ответ администратора пользователю
        # copy_to сохраняет форматирование, медиа и т.д.
        await message.copy_to(chat_id=user_id)

        # Подтверждаем админу доставку
        await message.reply("✅ Ответ доставлен пользователю.")

    except TelegramForbiddenError:
        # Пользователь заблокировал бота
        await message.reply(
            "❌ <b>Не удалось доставить сообщение.</b>\n"
            "Вероятно, пользователь заблокировал бота.",
            parse_mode="HTML"
        )

    except TelegramBadRequest as e:
        # Другие ошибки API (например, пользователь не найден, чат не существует)
        await message.reply(f"❌ Ошибка доставки: {e.message}")

    except Exception as e:
        # Неожиданные ошибки
        print(f"[ERROR] Failed to send reply to user {user_id}: {e}")
        await message.reply("❌ Произошла ошибка при отправке ответа.")