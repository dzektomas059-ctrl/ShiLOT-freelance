"""
Точка входа: запуск бота.
Настраивает диспетчер, подключает middleware, роутеры и запускает polling.
"""

import asyncio
import logging
import sys

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode

from config import BOT_TOKEN
from db import init_db
from middlewares import ThrottlingMiddleware
from handlers import user_router, admin_router


# Настройка логирования
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    stream=sys.stdout
)
logger = logging.getLogger(__name__)


async def main() -> None:
    """
    Главная асинхронная функция запуска бота.
    """
    # Инициализация базы данных
    await init_db()
    logger.info("База данных инициализирована.")

    # Создаём экземпляр бота
    # DefaultBotProperties(parse_mode=ParseMode.HTML) — включает HTML-разметку по умолчанию
    bot = Bot(
        token=BOT_TOKEN,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML)
    )

    # Создаём диспетчер
    dp = Dispatcher()

    # Регистрируем middleware (анти-флуд)
    # Важно: middleware для пользователей ставим на user_router,
    # чтобы не ограничивать админа
    user_router.message.middleware(ThrottlingMiddleware())

    # Подключаем роутеры
    dp.include_router(user_router)
    dp.include_router(admin_router)

    # Удаляем вебхук (если был) и запускаем polling
    await bot.delete_webhook(drop_pending_updates=True)
    logger.info("Бот запущен. Ожидание сообщений...")

    try:
        # Запускаем long polling
        await dp.start_polling(bot)
    finally:
        # Закрываем сессию бота при остановке
        await bot.session.close()
        logger.info("Бот остановлен.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Получен сигнал остановки (Ctrl+C).")
    except Exception as e:
        logger.error(f"Критическая ошибка: {e}")
        sys.exit(1)