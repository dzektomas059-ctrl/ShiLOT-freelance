-- ============================================================
-- fix_rls_holes.sql
-- Безопасная миграция: закрывает RLS-дыры, при которых ЛЮБОЙ
-- авторизованный пользователь мог читать ВСЕ отклики (proposals)
-- на ВСЕ задания, а также все отклики на проекты Таверны.
--
-- Запуск: Supabase Dashboard → SQL Editor → New query →
--   вставить содержимое → Run.
-- Скрипт идемпотентен: можно применять повторно.
-- ============================================================

-- ------------------------------------------------------------
-- 1. proposals (отклики на задания)
-- ------------------------------------------------------------

-- Сначала сбрасываем ВСЕ возможные имена, которые могли остаться
-- после предыдущих миграций (rls.sql / setup_supabase.sql).
drop policy if exists "public read proposals"      on proposals;
drop policy if exists "public read proposals"      on proposals;  -- защита от двойного запуска
drop policy if exists "members read proposals"     on proposals;

-- Новая политика: SELECT только автору отклика и заказчику задачи.
create policy "members read proposals"
  on proposals
  for select
  using (
    auth.uid() = freelancer_id
    or auth.uid() in (
      select client_id from jobs where id = task_id
    )
  );

-- ------------------------------------------------------------
-- 2. tavern_proposals (отклики на проекты Таверны)
-- ------------------------------------------------------------

drop policy if exists "tavern_proposals: select all"  on tavern_proposals;
drop policy if exists "tavern_proposals: members read" on tavern_proposals;

-- Новая политика: SELECT только автору отклика и заказчику проекта.
create policy "tavern_proposals: members read"
  on tavern_proposals
  for select
  using (
    auth.uid() = freelancer_id
    or auth.uid() in (
      select client_id from tavern_projects where id = project_id
    )
  );

-- ============================================================
-- 3. Самопроверка (после Run вернёт список активных политик).
--    Должны быть ТОЛЬКО строки ниже — если видите
--    "public read proposals" или "tavern_proposals: select all"
--    значит миграция не применилась.
-- ============================================================
select
  schemaname,
  tablename,
  policyname,
  cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('proposals', 'tavern_proposals')
  and cmd = 'SELECT'
order by tablename, policyname;
