-- ============================================================
-- fix_auto_close.sql (Фаза 11 — авто-закрытие заказов)
-- Добавляет в orders колонки для 3-дневного окна принятия работы:
--   delivered_at       — когда фрилансер нажал «Сдал работу»
--   auto_close_days    — период авто-закрытия (по умолчанию 3 дня)
--   auto_close_at      — дедлайн; после него заказ уйдёт в completed
--   closed_at          — фактическое время закрытия (авто или ручное)
--   dispute_opened_at  — когда открыт спор (для аудита)
--
-- Запуск: Supabase Dashboard → SQL Editor → New query → Run.
-- Скрипт идемпотентен: можно применять повторно.
-- ============================================================

-- 1. Колонки (если их нет)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='delivered_at') THEN
    ALTER TABLE orders ADD COLUMN delivered_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='auto_close_days') THEN
    ALTER TABLE orders ADD COLUMN auto_close_days int DEFAULT 3;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='auto_close_at') THEN
    ALTER TABLE orders ADD COLUMN auto_close_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='closed_at') THEN
    ALTER TABLE orders ADD COLUMN closed_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='dispute_opened_at') THEN
    ALTER TABLE orders ADD COLUMN dispute_opened_at timestamptz;
  END IF;
END $$;

-- 2. CHECK на auto_close_days
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'orders' AND c.conname = 'orders_auto_close_days_check'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_auto_close_days_check
      CHECK (auto_close_days IS NULL OR auto_close_days BETWEEN 1 AND 30);
  END IF;
END $$;

-- 3. Индекс для выборки просроченных
CREATE INDEX IF NOT EXISTS idx_orders_auto_close
  ON orders (auto_close_at)
  WHERE status = 'waiting_for_approval';

-- 4. Бэкофилл для уже сданных, но без таймера заказов
--    (если заказ висит в waiting_for_approval, но без delivered_at,
--     поставим дедлайн через 3 дня от сейчас).
UPDATE orders
SET delivered_at = COALESCE(delivered_at, updated_at, created_at, now()),
    auto_close_at = COALESCE(auto_close_at, now() + interval '3 days')
WHERE status = 'waiting_for_approval'
  AND auto_close_at IS NULL;

-- 5. Самопроверка
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'orders'
  AND column_name IN (
    'delivered_at','auto_close_days','auto_close_at','closed_at','dispute_opened_at'
  )
ORDER BY column_name;

SELECT
  pg_size_pretty(pg_relation_size('orders')) AS orders_size,
  (SELECT count(*) FROM orders WHERE status = 'waiting_for_approval') AS waiting_count,
  (SELECT count(*) FROM orders WHERE status = 'waiting_for_approval' AND auto_close_at < now()) AS overdue_count;
