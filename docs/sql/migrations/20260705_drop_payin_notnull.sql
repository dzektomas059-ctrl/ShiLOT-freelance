-- ============================================================
-- MiniLIT — Remove NOT NULL from payin_address in paygate_payments
-- Выполнить в Supabase SQL Editor
-- ============================================================

ALTER TABLE paygate_payments ALTER COLUMN payin_address DROP NOT NULL;
ALTER TABLE paygate_payments ALTER COLUMN amount DROP NOT NULL;
ALTER TABLE paygate_payments ALTER COLUMN user_id DROP NOT NULL;

NOTIFY pgrst, 'reload schema';
