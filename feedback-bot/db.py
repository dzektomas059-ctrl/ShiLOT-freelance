"""
Работа с базой данных SQLite.
Хранит связку: message_id (в чате админа) -> user_id (отправителя).
"""

import aiosqlite
from config import DB_PATH


async def init_db() -> None:
    """
    Инициализация базы данных: создаёт таблицу, если её нет.
    Вызывается при старте бота.
    """
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            CREATE TABLE IF NOT EXISTS message_links (
                admin_message_id INTEGER PRIMARY KEY,  -- ID сообщения в чате админа
                user_id INTEGER NOT NULL,              -- ID пользователя-отправителя
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        await db.commit()


async def save_message_link(admin_message_id: int, user_id: int) -> None:
    """
    Сохраняет связь: ID сообщения в чате админа -> ID пользователя.
    Вызывается после того, как бот отправил/скопировал сообщение админу.
    """
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT OR REPLACE INTO message_links (admin_message_id, user_id) VALUES (?, ?)",
            (admin_message_id, user_id)
        )
        await db.commit()


async def get_user_id_by_admin_message_id(admin_message_id: int) -> int | None:
    """
    Получает user_id по admin_message_id.
    Используется, когда админ отвечает на сообщение (reply).
    """
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            "SELECT user_id FROM message_links WHERE admin_message_id = ?",
            (admin_message_id,)
        )
        row = await cursor.fetchone()
        return row[0] if row else None


async def delete_old_links(days: int = 30) -> None:
    """
    Очистка старых записей (опционально, можно вызывать по расписанию).
    Удаляет связи старше указанного количества дней.
    """
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "DELETE FROM message_links WHERE created_at < datetime('now', ?)",
            (f"-{days} days",)
        )
        await db.commit()