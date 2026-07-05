-- ============================================================
-- MiniLIT — Fix: Create paygate_payments table + increment_balance RPC
-- Выполнить в Supabase SQL Editor
-- ============================================================

-- 1. Create paygate_payments table (if not exists)
CREATE TABLE IF NOT EXISTS paygate_payments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE,
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  currency text DEFAULT 'USD',
  network text DEFAULT 'polygon',
  coin text DEFAULT 'usdc',
  type text DEFAULT 'order' CHECK (type IN ('order','deposit')),
  payin_address text,
  ipn_token text,
  callback_url text,
  txid text,
  status text DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','failed')),
  created_at timestamptz DEFAULT now(),
  paid_at timestamptz
);

-- 2. Enable RLS
ALTER TABLE paygate_payments ENABLE ROW LEVEL SECURITY;

-- 3. Drop existing policies (idempotent)
DROP POLICY IF EXISTS "paygate_payments: insert for own orders" ON paygate_payments;
DROP POLICY IF EXISTS "paygate_payments: read own" ON paygate_payments;
DROP POLICY IF EXISTS "paygate_payments: update webhook" ON paygate_payments;

-- 4. INSERT: user can insert own payments or payments for their orders
CREATE POLICY "paygate_payments: insert for own orders" ON paygate_payments
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    OR auth.uid() IN (SELECT client_id FROM orders WHERE id = order_id)
  );

-- 5. SELECT: user can read own payments; order participants and admins too
CREATE POLICY "paygate_payments: read own" ON paygate_payments
  FOR SELECT USING (
    auth.uid() = user_id
    OR auth.uid() IN (SELECT client_id FROM orders WHERE id = order_id)
    OR auth.uid() IN (SELECT freelancer_id FROM orders WHERE id = order_id)
    OR public.is_admin()
  );

-- 6. UPDATE: webhook uses service_role (bypasses RLS), but policy for safety
CREATE POLICY "paygate_payments: update webhook" ON paygate_payments
  FOR UPDATE USING (true) WITH CHECK (true);

-- 7. Create increment_balance RPC for Edge Function (webhook)
CREATE OR REPLACE FUNCTION public.increment_balance(p_user_id uuid, p_amount numeric)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE profiles SET balance = COALESCE(balance, 0) + p_amount WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

-- 8. Add to realtime publication (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'paygate_payments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE paygate_payments;
  END IF;
END;
$$;
