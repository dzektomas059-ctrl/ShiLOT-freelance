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

ALTER TABLE paygate_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "paygate_payments: insert for own orders" ON paygate_payments;
DROP POLICY IF EXISTS "paygate_payments: read own" ON paygate_payments;
DROP POLICY IF EXISTS "paygate_payments: update webhook" ON paygate_payments;

CREATE POLICY "paygate_payments: insert for own orders" ON paygate_payments
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    OR auth.uid() IN (SELECT client_id FROM orders WHERE id = order_id)
  );

CREATE POLICY "paygate_payments: read own" ON paygate_payments
  FOR SELECT USING (
    auth.uid() = user_id
    OR auth.uid() IN (SELECT client_id FROM orders WHERE id = order_id)
    OR auth.uid() IN (SELECT freelancer_id FROM orders WHERE id = order_id)
    OR public.is_admin()
  );

CREATE POLICY "paygate_payments: update webhook" ON paygate_payments
  FOR UPDATE USING (true) WITH CHECK (true);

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
