-- ============================================================
-- MiniLIT — Fix RLS infinite recursion (2026-07-06)
-- Проблема: is_admin() была LANGUAGE sql → PostgreSQL встраивал
-- её в политики, терялся SECURITY DEFINER → SELECT FROM profiles
-- внутри is_admin() запускал RLS → бесконечная рекурсия.
-- ============================================================

-- 1. Переписываем is_admin() на plpgsql (не встраивается)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true);
END;
$$;

-- 2. Переписываем own update profile — убираем подзапросы, вызывавшие рекурсию
DROP POLICY IF EXISTS "own update profile" ON profiles;
CREATE POLICY "own update profile" ON profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 3. Триггер: защита sensitive-полей от не-админов (вместо подзапросов в WITH CHECK)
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

NOTIFY pgrst, 'reload schema';
