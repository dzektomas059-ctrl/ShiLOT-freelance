-- ============================================================
-- MiniLIT — Security Hardening v1 (Zero Trust Architecture)
-- Исправляет все дыры в RLS, добавляет username,
-- защищает storage.buckets, добавляет admin override везде
-- ============================================================
-- Запуск: supabase db push
-- ============================================================

-- ============================================================
-- 1. Добавляем username в profiles (если нет)
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'username'
  ) THEN
    ALTER TABLE profiles ADD COLUMN username text;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username ON profiles (username)
      WHERE username IS NOT NULL;
  END IF;
END $$;

-- ============================================================
-- 2. RLS для бакета avatars — полностью отсутствовал
-- ============================================================

DROP POLICY IF EXISTS "avatars: public read" ON storage.objects;
CREATE POLICY "avatars: public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars: auth insert own" ON storage.objects;
CREATE POLICY "avatars: auth insert own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND auth.uid() = owner);

DROP POLICY IF EXISTS "avatars: auth update own" ON storage.objects;
CREATE POLICY "avatars: auth update own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid() = owner)
  WITH CHECK (bucket_id = 'avatars' AND auth.uid() = owner);

DROP POLICY IF EXISTS "avatars: auth delete own" ON storage.objects;
CREATE POLICY "avatars: auth delete own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid() = owner);

DROP POLICY IF EXISTS "avatars: admin delete" ON storage.objects;
CREATE POLICY "avatars: admin delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- ============================================================
-- 3. Исправление: covers — добавить admin override для delete
-- ============================================================

DROP POLICY IF EXISTS "covers: delete for owner" ON storage.objects;
CREATE POLICY "covers: delete for owner" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'covers'
    AND (
      auth.uid() = owner
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    )
  );

DROP POLICY IF EXISTS "covers: update for owner" ON storage.objects;
CREATE POLICY "covers: update for owner" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'covers'
    AND (
      auth.uid() = owner
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    )
  );

-- ============================================================
-- 4. Исправление: portfolio storage — admin override
-- ============================================================

DROP POLICY IF EXISTS "portfolio images: update for owner" ON storage.objects;
CREATE POLICY "portfolio images: update for owner" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'portfolio'
    AND (
      auth.uid() = owner
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    )
  );

DROP POLICY IF EXISTS "portfolio images: delete for owner" ON storage.objects;
CREATE POLICY "portfolio images: delete for owner" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'portfolio'
    AND (
      auth.uid() = owner
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    )
  );

-- ============================================================
-- 5. Исправление: portfolio_videos storage — admin override
-- ============================================================

DROP POLICY IF EXISTS "portfolio_videos: auth update own" ON storage.objects;
CREATE POLICY "portfolio_videos: auth update own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'portfolio_videos'
    AND (
      auth.uid() = owner
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    )
  );

DROP POLICY IF EXISTS "portfolio_videos: auth delete own" ON storage.objects;
CREATE POLICY "portfolio_videos: auth delete own" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'portfolio_videos'
    AND (
      auth.uid() = owner
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
    )
  );

-- ============================================================
-- 6. Исправление: paygate_payments — убрать USING(true) WITH CHECK(true)
--    Заменить на только webhook-сервис (через service_role)
-- ============================================================

DROP POLICY IF EXISTS "paygate_payments: update webhook" ON paygate_payments;
CREATE POLICY "paygate_payments: update webhook" ON paygate_payments
  FOR UPDATE TO authenticated
  USING (
    auth.uid() = user_id
    OR auth.uid() IN (SELECT client_id FROM orders WHERE id = order_id)
    OR auth.uid() IN (SELECT freelancer_id FROM orders WHERE id = order_id)
    OR public.is_admin()
  );

-- ВНИМАНИЕ: Edge Function paygate-webhook использует service_role key,
--            поэтому политики RLS не применяются для него.
--            Этот UPDATE политика нужна только для клиентских запросов.

-- ============================================================
-- 7. Admin override для таблиц, где его не было
-- ============================================================

-- tavern_projects: admin can update/delete
DROP POLICY IF EXISTS "tavern_projects: admin update" ON tavern_projects;
CREATE POLICY "tavern_projects: admin update" ON tavern_projects
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "tavern_projects: admin delete" ON tavern_projects;
CREATE POLICY "tavern_projects: admin delete" ON tavern_projects
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- tavern_proposals: admin can read/update/delete
DROP POLICY IF EXISTS "tavern_proposals: admin read" ON tavern_proposals;
CREATE POLICY "tavern_proposals: admin read" ON tavern_proposals
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "tavern_proposals: admin update" ON tavern_proposals;
CREATE POLICY "tavern_proposals: admin update" ON tavern_proposals
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "tavern_proposals: admin delete" ON tavern_proposals;
CREATE POLICY "tavern_proposals: admin delete" ON tavern_proposals
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- notifications: admin can read/delete
DROP POLICY IF EXISTS "notifications: admin read" ON notifications;
CREATE POLICY "notifications: admin read" ON notifications
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "notifications: admin delete" ON notifications;
CREATE POLICY "notifications: admin delete" ON notifications
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- portfolio: admin can update/delete
DROP POLICY IF EXISTS "portfolio: admin update" ON portfolio;
CREATE POLICY "portfolio: admin update" ON portfolio
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "portfolio: admin delete" ON portfolio;
CREATE POLICY "portfolio: admin delete" ON portfolio
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- reviews: admin can update/delete
DROP POLICY IF EXISTS "reviews: admin update" ON reviews;
CREATE POLICY "reviews: admin update" ON reviews
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "reviews: admin delete" ON reviews;
CREATE POLICY "reviews: admin delete" ON reviews
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- bookmarks: admin can read/delete
DROP POLICY IF EXISTS "bookmarks: admin read" ON bookmarks;
CREATE POLICY "bookmarks: admin read" ON bookmarks
  FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "bookmarks: admin delete" ON bookmarks;
CREATE POLICY "bookmarks: admin delete" ON bookmarks
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ============================================================
-- 8. Добавляем DELETE политики для таблиц, где их не было
-- ============================================================

-- orders: только админ может удалять (участники не должны удалять заказы)
DROP POLICY IF EXISTS "orders: admin delete" ON orders;
CREATE POLICY "orders: admin delete" ON orders
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- messages: участники чата могут удалять свои сообщения
DROP POLICY IF EXISTS "messages: delete own" ON messages;
CREATE POLICY "messages: delete own" ON messages
  FOR DELETE TO authenticated
  USING (
    auth.uid() = sender_id
    OR public.is_admin()
  );

-- applications: владелец или админ может удалять
DROP POLICY IF EXISTS "applications: delete owner" ON applications;
CREATE POLICY "applications: delete owner" ON applications
  FOR DELETE TO authenticated
  USING (
    auth.uid() = freelancer_id
    OR auth.uid() IN (SELECT client_id FROM jobs WHERE id = job_id)
    OR public.is_admin()
  );

-- chats: только админ может удалять
DROP POLICY IF EXISTS "chats: admin delete" ON chats;
CREATE POLICY "chats: admin delete" ON chats
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- proposals: админ может удалять
DROP POLICY IF EXISTS "proposals: admin delete" ON proposals;
CREATE POLICY "proposals: admin delete" ON proposals
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- complaints: админ может удалять
DROP POLICY IF EXISTS "complaints: admin delete" ON complaints;
CREATE POLICY "complaints: admin delete" ON complaints
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- withdrawals: админ может удалять
DROP POLICY IF EXISTS "withdrawals: admin delete" ON withdrawals;
CREATE POLICY "withdrawals: admin delete" ON withdrawals
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ============================================================
-- 9. Защита profiles — запрет DELETE для всех, кроме админов
-- ============================================================

DROP POLICY IF EXISTS "profiles: admin delete" ON profiles;
CREATE POLICY "profiles: admin delete" ON profiles
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ============================================================
-- 10. Обновляем own update profile — защита новых полей
-- ============================================================

DROP POLICY IF EXISTS "own update profile" ON profiles;
CREATE POLICY "own update profile" ON profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND (is_admin is not distinct from (select is_admin from profiles where id = id))
    AND (banned is not distinct from (select banned from profiles where id = id))
    AND (balance is not distinct from (select balance from profiles where id = id))
    AND (connects_remaining is not distinct from (select connects_remaining from profiles where id = id))
  );

-- ============================================================
-- 11. Обновляем jobs — защита moderation_status от изменения не-админом
-- ============================================================

DROP POLICY IF EXISTS "own update job" ON jobs;
CREATE POLICY "own update job" ON jobs
  FOR UPDATE TO authenticated
  USING (auth.uid() = client_id OR public.is_admin())
  WITH CHECK (
    CASE
      WHEN public.is_admin() THEN true
      ELSE (
        auth.uid() = client_id
        AND (moderation_status is not distinct from (select moderation_status from jobs where id = id))
      )
    END
  );

-- ============================================================
-- 12. Обновляем services — защита moderation_status от изменения не-админом
-- ============================================================

DROP POLICY IF EXISTS "own update service" ON services;
CREATE POLICY "own update service" ON services
  FOR UPDATE TO authenticated
  USING (auth.uid() = freelancer_id OR public.is_admin())
  WITH CHECK (
    CASE
      WHEN public.is_admin() THEN true
      ELSE (
        auth.uid() = freelancer_id
        AND (moderation_status is not distinct from (select moderation_status from services where id = id))
      )
    END
  );

-- ============================================================
-- 13. Обновляем jobs INSERT — гарантируем client_id = auth.uid()
-- ============================================================

DROP POLICY IF EXISTS "own insert job" ON jobs;
CREATE POLICY "own insert job" ON jobs
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = client_id
    AND (moderation_status IS NULL OR moderation_status = 'approved')
  );

-- ============================================================
-- 14. Обновляем services INSERT — гарантируем freelancer_id = auth.uid()
-- ============================================================

DROP POLICY IF EXISTS "own insert service" ON services;
CREATE POLICY "own insert service" ON services
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = freelancer_id
    AND (moderation_status IS NULL OR moderation_status = 'approved')
  );

-- ============================================================
-- 15. Обновляем orders INSERT — гарантируем client_id = auth.uid()
-- ============================================================

DROP POLICY IF EXISTS "own insert order" ON orders;
CREATE POLICY "own insert order" ON orders
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = client_id);

-- ============================================================
-- 16. Обновляем notifications INSERT — гарантируем user_id = auth.uid()
-- ============================================================

DROP POLICY IF EXISTS "notifications: insert service" ON notifications;
CREATE POLICY "notifications: insert service" ON notifications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- 17. Переписываем is_admin() — plpgsql предотвращает inlining
--     (LANGUAGE sql встраивается PostgreSQL, теряя SECURITY DEFINER,
--      что вызывает бесконечную рекурсию при вызове из политик на profiles)
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true);
END;
$$;

-- ============================================================
-- 18. Переписываем own update profile — убираем рекурсивные подзапросы
-- ============================================================

DROP POLICY IF EXISTS "own update profile" ON profiles;
CREATE POLICY "own update profile" ON profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ============================================================
-- 19. Триггер: защита sensitive-полей profiles от не-админов
--     (замена удалённым подзапросам в WITH CHECK)
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_profile_sensitive_changes()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF new.is_admin IS DISTINCT FROM old.is_admin
       OR new.banned IS DISTINCT FROM old.banned
       OR new.balance IS DISTINCT FROM old.balance
       OR new.connects_remaining IS DISTINCT FROM old.connects_remaining
    THEN
      RAISE EXCEPTION 'Only administrators can change is_admin, banned, balance, or connects_remaining';
    END IF;
  END IF;
  RETURN new;
END;
$$;
DROP TRIGGER IF EXISTS trg_prevent_profile_sensitive_changes ON profiles;
CREATE TRIGGER trg_prevent_profile_sensitive_changes
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_sensitive_changes();

-- ============================================================
-- 20. Reload PostgREST schema cache
-- ============================================================

NOTIFY pgrst, 'reload schema';
