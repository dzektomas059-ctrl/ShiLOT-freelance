-- ============================================================
-- fix_rls_holes.sql (v2 — безопасный к отсутствующим таблицам)
-- Закрывает RLS-дыры на proposals и tavern_proposals.
-- Если таблицы tavern_proposals ещё нет — пропускает,
-- миграцию можно применить позже, когда таблица появится.
--
-- Запуск: Supabase Dashboard → SQL Editor → New query → Run.
-- Скрипт идемпотентен: можно применять повторно.
-- ============================================================

-- ------------------------------------------------------------
-- 1. proposals (отклики на задания)
-- ------------------------------------------------------------

drop policy if exists "public read proposals"   on proposals;
drop policy if exists "members read proposals"  on proposals;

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
--    Применяется ТОЛЬКО если таблица уже создана.
--    Если нет — пропускаем (применится повторным запуском позже).
-- ------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'tavern_proposals'
  ) THEN
    drop policy if exists "tavern_proposals: select all"  on tavern_proposals;
    drop policy if exists "tavern_proposals: members read" on tavern_proposals;

    create policy "tavern_proposals: members read"
      on tavern_proposals
      for select
      using (
        auth.uid() = freelancer_id
        or auth.uid() in (
          select client_id from tavern_projects where id = project_id
        )
      );
  ELSE
    RAISE NOTICE 'tavern_proposals не существует — пропускаем. Примените повторно после её создания.';
  END IF;
END $$;

-- ============================================================
-- 3. Самопроверка (после Run вернёт список активных политик).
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
