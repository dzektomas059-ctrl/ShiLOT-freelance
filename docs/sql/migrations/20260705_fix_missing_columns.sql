-- ============================================================
-- MiniLIT — Fix missing columns in paygate_payments
-- Выполнить в Supabase SQL Editor
-- ============================================================

ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS type text DEFAULT 'order' CHECK (type IN ('order','deposit'));
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','failed'));
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS paid_at timestamptz;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS currency text DEFAULT 'USD';
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS network text DEFAULT 'polygon';
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS coin text DEFAULT 'usdc';
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS payin_address text;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS ipn_token text;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS callback_url text;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS txid text;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES profiles(id) ON DELETE CASCADE;

-- Сброс кэша PostgREST (чтобы новые колонки сразу стали видны API)
NOTIFY pgrst, 'reload schema';
