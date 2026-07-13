-- ============================================================
-- MiniLIT — Включение Realtime для всех таблиц + фикс public_profiles
-- ============================================================

-- 1. Включаем Realtime для таблиц, используемых в подписках
--    используем DO блок, чтобы избежать ошибок "already a member"
DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'notifications', 'orders', 'profiles', 'jobs', 'services',
    'reviews', 'applications', 'proposals', 'tavern_projects',
    'tavern_proposals', 'chats', 'messages', 'complaints',
    'withdrawals', 'disputes'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
      RAISE NOTICE 'Added % to supabase_realtime', tbl;
    EXCEPTION
      WHEN OTHERS THEN
        RAISE NOTICE 'Skipping %: %', tbl, SQLERRM;
    END;
  END LOOP;
END;
$$;

-- 2. Убеждаемся что is_admin() функция существует и корректна
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true);
END;
$$;

-- 3. Обновляем public_profiles view — добавляем поля, нужные для корректного
--    отображения профилей других пользователей в UI (кроме чувствительных)
CREATE OR REPLACE VIEW public_profiles AS
SELECT
  id, name, role, bio, avatar_url, cover_url, specialization,
  rating, reviews_count, orders_done, orders_total,
  last_seen, notif_prefs, created_at, activity_status
FROM profiles;

NOTIFY pgrst, 'reload schema';
