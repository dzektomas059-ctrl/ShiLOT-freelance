-- ============================================================
-- fix_status_column.sql
-- Добавляет колонку activity_status в profiles
-- и обновляет view public_profiles, чтобы статус фрилансера
-- (Свободен / Занят / В игре) сохранялся и был виден другим.
--
-- Запуск: Supabase Dashboard → SQL Editor → New query →
--   вставить содержимое → Run.
-- Скрипт идемпотентен: можно применять повторно.
-- ============================================================

-- 1. Добавляем колонку (если её нет)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'activity_status'
  ) THEN
    ALTER TABLE profiles
      ADD COLUMN activity_status text
      DEFAULT 'free'
      CHECK (activity_status IN ('free','busy','dota'));
  END IF;
END $$;

-- 2. Обновляем view public_profiles, чтобы все видели статусы
CREATE OR REPLACE VIEW public_profiles AS
SELECT id, name, role, bio, avatar_url, cover_url, specialization, rating, reviews_count,
       orders_done, orders_total, last_seen, notif_prefs, created_at, activity_status
FROM profiles;

-- ============================================================
-- 3. Самопроверка:
--    - column_name = 'activity_status' должна быть в результате
--    - view public_profiles должен содержать activity_status
-- ============================================================
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'profiles' AND column_name = 'activity_status';

SELECT column_name
FROM information_schema.columns
WHERE table_name = 'public_profiles' AND column_name = 'activity_status';
