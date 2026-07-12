-- ============================================================
-- MiniLIT — СБРОС И ИСПРАВЛЕНИЕ ПОЛИТИК ДЛЯ ЧАТОВ (БЕЗ РЕКУРСИИ)
-- ============================================================

-- 1. Удаляем все возможные старые политики для chats и messages, чтобы избежать конфликтов
DROP POLICY IF EXISTS "chats: select own" ON chats;
DROP POLICY IF EXISTS "chats: insert own" ON chats;
DROP POLICY IF EXISTS "chats: update own" ON chats;
DROP POLICY IF EXISTS "chats: members select" ON chats;
DROP POLICY IF EXISTS "chats: members insert" ON chats;
DROP POLICY IF EXISTS "chats: members update" ON chats;
DROP POLICY IF EXISTS "chats: admin delete" ON chats;
DROP POLICY IF EXISTS "chats_select_policy" ON chats;
DROP POLICY IF EXISTS "chats_insert_policy" ON chats;
DROP POLICY IF EXISTS "chats_update_policy" ON chats;
DROP POLICY IF EXISTS "chats_delete_policy" ON chats;

DROP POLICY IF EXISTS "messages: select own" ON messages;
DROP POLICY IF EXISTS "messages: insert own" ON messages;
DROP POLICY IF EXISTS "messages: update own" ON messages;
DROP POLICY IF EXISTS "messages: members select" ON messages;
DROP POLICY IF EXISTS "messages: members insert" ON messages;
DROP POLICY IF EXISTS "messages: members update" ON messages;
DROP POLICY IF EXISTS "messages: delete own" ON messages;
DROP POLICY IF EXISTS "messages_select_policy" ON messages;
DROP POLICY IF EXISTS "messages_insert_policy" ON messages;
DROP POLICY IF EXISTS "messages_update_policy" ON messages;
DROP POLICY IF EXISTS "messages_delete_policy" ON messages;

-- 2. Гарантируем, что RLS включен на таблицах
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. ПОЛИТИКИ ДЛЯ ТАБЛИЦЫ CHATS (Абсолютно независимые политики)
-- ============================================================

-- Чтение чатов: только участники (заказчик/исполнитель) или админы
CREATE POLICY "chats_select_policy" ON chats
  FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR auth.uid() = freelancer_id OR public.is_admin());

-- Создание чатов: инициатор должен быть участником чата
CREATE POLICY "chats_insert_policy" ON chats
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = client_id OR auth.uid() = freelancer_id OR public.is_admin());

-- Обновление чатов (изменение last_text, last_at): только участники чата
CREATE POLICY "chats_update_policy" ON chats
  FOR UPDATE TO authenticated
  USING (auth.uid() = client_id OR auth.uid() = freelancer_id OR public.is_admin())
  WITH CHECK (auth.uid() = client_id OR auth.uid() = freelancer_id OR public.is_admin());

-- Удаление чатов: только администраторы
CREATE POLICY "chats_delete_policy" ON chats
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ============================================================
-- 4. ПОЛИТИКИ ДЛЯ ТАБЛИЦЫ MESSAGES (Ссылаются на chats в один конец)
-- ============================================================

-- Чтение сообщений: отправитель, любой участник чата или админ
CREATE POLICY "messages_select_policy" ON messages
  FOR SELECT TO authenticated
  USING (
    auth.uid() = sender_id
    OR EXISTS (
      SELECT 1 FROM chats
      WHERE chats.id = messages.chat_id
        AND (auth.uid() = chats.client_id OR auth.uid() = chats.freelancer_id)
    )
    OR public.is_admin()
  );

-- Отправка сообщений: отправитель должен быть участником чата
CREATE POLICY "messages_insert_policy" ON messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM chats
      WHERE chats.id = messages.chat_id
        AND (auth.uid() = chats.client_id OR auth.uid() = chats.freelancer_id)
    )
  );

-- Обновление сообщений (например, для отметки доставлено/прочитано)
CREATE POLICY "messages_update_policy" ON messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chats
      WHERE chats.id = messages.chat_id
        AND (auth.uid() = chats.client_id OR auth.uid() = chats.freelancer_id)
    )
    OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM chats
      WHERE chats.id = messages.chat_id
        AND (auth.uid() = chats.client_id OR auth.uid() = chats.freelancer_id)
    )
    OR public.is_admin()
  );

-- Удаление сообщений: только автор или администратор
CREATE POLICY "messages_delete_policy" ON messages
  FOR DELETE TO authenticated
  USING (auth.uid() = sender_id OR public.is_admin());

-- 5. Сброс кэша схем PostgREST для немедленного применения изменений
NOTIFY pgrst, 'reload schema';
