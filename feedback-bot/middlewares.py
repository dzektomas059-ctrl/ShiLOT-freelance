"""
Middleware для защиты от спама (Throttling).
Ограничивает частоту сообщений от одного пользователя.
"""

import time
from typing import Any, Awaitable, Callable, Dict

from aiogram import BaseMiddleware
from aiogram.types import Message, TelegramObject
from config import THROTTLE_RATE


class ThrottlingMiddleware(BaseMiddleware):
    """
    Middleware для ограничения частоты запросов (анти-флуд).
    
    Хранит время последнего сообщения от каждого пользователя в памяти.
    Если пользователь пишет чаще, чем THROTTLE_RATE секунд — игнорируем сообщение.
    """

    def __init__(self, rate_limit: float = THROTTLE_RATE) -> None:
        """
        :param rate_limit: Минимальный интервал между сообщениями в секундах.
        """
        self.rate_limit = rate_limit
        # Хранилище: user_id -> timestamp последнего обработанного сообщения
        self._last_message_time: Dict[int, float] = {}

    async def __call__(
        self,
        handler: Callable[[TelegramObject, Dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: Dict[str, Any]
    ) -> Any:
        # Применяем троттлинг только к входящим сообщениям от пользователей
        if not isinstance(event, Message):
            return await handler(event, data)

        user_id = event.from_user.id if event.from_user else None
        if user_id is None:
            return await handler(event, data)

        current_time = time.time()
        last_time = self._last_message_time.get(user_id, 0)

        # Проверяем, прошло ли достаточно времени
        if current_time - last_time < self.rate_limit:
            # Слишком часто — отправляем предупреждение (только если это не админ)
            # Админы могут писать без ограничений
            from config import ADMIN_CHAT_ID
            if user_id != ADMIN_CHAT_ID:
                try:
                    await event.answer(
                        f"⏳ Слишком часто! Подождите {self.rate_limit:.0f} секунд перед следующим сообщением.",
                        show_alert=False
                    )
                except Exception:
                    pass  # Игнорируем ошибки отправки уведомления
                return None  # Не передаём управление дальше (блокируем обработку)

        # Обновляем время последнего сообщения
        self._last_message_time[user_id] = current_time

        # Передаём управление следующему обработчику
        return await handler(event, data)