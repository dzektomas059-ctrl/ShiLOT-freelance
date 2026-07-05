-- ============================================================
-- MiniLIT — SQL Migration: PayGate.to + Escrow v2
-- Выполнить в Supabase SQL Editor ПОСЛЕ setup_supabase.sql
-- ============================================================

-- 1. Update profiles.balance from int to numeric (if not already)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='profiles' AND column_name='balance'
      AND data_type='integer'
  ) THEN
    ALTER TABLE profiles ALTER COLUMN balance TYPE numeric USING balance::numeric;
  END IF;
END $$;

-- 2. Add wallet_address column to withdrawals (keep payment_details for compat)
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS wallet_address text;

-- 3. Update withdrawals status constraint
DO $$
BEGIN
  ALTER TABLE withdrawals DROP CONSTRAINT IF EXISTS withdrawals_status_check;
  ALTER TABLE withdrawals ADD CONSTRAINT withdrawals_status_check
    CHECK (status IN ('pending','completed','rejected'));
END $$;

-- 4. Update existing withdrawal statuses: approved -> pending, paid -> completed
UPDATE withdrawals SET status = 'pending' WHERE status = 'approved';
UPDATE withdrawals SET status = 'completed' WHERE status = 'paid';

-- 5. Update orders status constraint (rename to user's preferred names)
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
  ALTER TABLE orders ADD CONSTRAINT orders_status_check
    CHECK (status IN ('created','paid_escrow','in_progress','under_review','completed','cancelled','disputed'));
END $$;

-- 6. Migrate existing orders to new status names
UPDATE orders SET status = 'created'       WHERE status = 'pending_payment';
UPDATE orders SET status = 'paid_escrow'   WHERE status = 'paid';
UPDATE orders SET status = 'under_review'  WHERE status = 'waiting_for_approval';

-- 7. Update the state machine trigger
CREATE OR REPLACE FUNCTION public.check_order_transition() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER AS $$
declare
  allowed text[];
  who text;
begin
  if old.status = new.status then return new; end if;

  allowed := case old.status
    when 'created'       then array['paid_escrow','cancelled']
    when 'paid_escrow'   then array['in_progress','cancelled','disputed']
    when 'in_progress'   then array['under_review','cancelled','disputed']
    when 'under_review'  then array['completed','in_progress','cancelled','disputed']
    when 'disputed'      then array['completed','cancelled']
    else array[]::text[]
  end;

  if not (new.status = any(allowed)) then
    raise exception 'Invalid order status transition: % -> %', old.status, new.status;
  end if;

  who := case
    when old.status = 'created'      and new.status = 'paid_escrow'   then 'client'
    when old.status = 'paid_escrow'  and new.status = 'in_progress'  then 'freelancer'
    when old.status = 'in_progress'  and new.status = 'under_review' then 'freelancer'
    when old.status = 'under_review' and new.status = 'completed'    then 'client'
    when old.status = 'under_review' and new.status = 'in_progress'  then 'client'
    when old.status = 'in_progress'  and new.status = 'disputed'     then 'both'
    when old.status = 'under_review' and new.status = 'disputed'     then 'both'
    when old.status = 'paid_escrow'  and new.status = 'disputed'     then 'both'
    when old.status = 'disputed'     and new.status = 'completed'    then 'admin'
    when old.status = 'disputed'     and new.status = 'cancelled'    then 'admin'
    else 'any'
  end;

  if who <> 'any' and who <> 'admin' then
    if who = 'both' then
      if new.status = 'disputed' then
        if auth.uid() is distinct from old.client_id and auth.uid() is distinct from old.freelancer_id then
          raise exception 'Only order participants can dispute';
        end if;
      end if;
    else
      if auth.uid() is distinct from (case who when 'client' then old.client_id else old.freelancer_id end) then
        if not public.is_admin() then
          raise exception 'Only % can perform this transition', who;
        end if;
      end if;
    end if;
  end if;

  if new.price is distinct from old.price
     or new.freelancer_id is distinct from old.freelancer_id
     or new.client_id is distinct from old.client_id
  then
    raise exception 'Cannot change order price or participants';
  end if;

  return new;
end;
$$;

-- 8. Update escrow RPCs for new status names
CREATE OR REPLACE FUNCTION public.escrow_pay(p_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER AS $$
declare
  v_order record;
  v_client_balance int;
begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status != 'created' then raise exception 'Order is not created'; end if;
  if auth.uid() != v_order.client_id and not public.is_admin() then
    raise exception 'Only the client or admin can pay';
  end if;
  select balance into v_client_balance from profiles where id = v_order.client_id;
  if v_client_balance < v_order.price then raise exception 'Insufficient balance'; end if;
  update profiles set balance = balance - v_order.price where id = v_order.client_id and balance >= v_order.price;
  if not found then raise exception 'Insufficient balance (race condition)'; end if;
  update orders set
    status = 'paid_escrow',
    escrow_amount = v_order.price,
    payment_proof = 'escrow',
    updated_at = now()
  where id = p_order_id;
  return true;
end;
$$;

CREATE OR REPLACE FUNCTION public.complete_order_with_escrow(p_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_order RECORD;
  v_commission INT;
  v_net_amount INT;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.status != 'under_review' THEN RAISE EXCEPTION 'Order must be under_review'; END IF;
  IF v_order.escrow_amount IS NULL OR v_order.escrow_amount <= 0 THEN RAISE EXCEPTION 'No escrow to release'; END IF;
  IF auth.uid() != v_order.client_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the client or admin can complete the order';
  END IF;
  v_commission := FLOOR(v_order.escrow_amount * 0.1);
  v_net_amount := v_order.escrow_amount - v_commission;
  UPDATE orders SET
    status = 'completed',
    escrow_amount = 0,
    closed_at = now(),
    updated_at = now()
  WHERE id = p_order_id AND status = 'under_review';
  IF NOT FOUND THEN RAISE EXCEPTION 'Race condition: status changed'; END IF;
  UPDATE profiles SET balance = balance + v_net_amount WHERE id = v_order.freelancer_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Freelancer not found'; END IF;
  RETURN true;
END;
$$;

-- 9. Update auto_escrow_release trigger for new status names
CREATE OR REPLACE FUNCTION public.auto_escrow_release() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER AS $$
begin
  if new.status = 'completed' and old.status != 'completed' and new.escrow_amount > 0 then
    update profiles set balance = balance + new.escrow_amount where id = new.freelancer_id;
    update orders set escrow_amount = 0 where id = new.id;
  end if;
  if new.status = 'cancelled' and old.status != 'cancelled' and new.escrow_amount > 0 then
    update profiles set balance = balance + new.escrow_amount where id = new.client_id;
    update orders set escrow_amount = 0 where id = new.id;
  end if;
  return null;
end;
$$;

-- 10. Update unique index for new status names
DROP INDEX IF EXISTS orders_active_unique;
CREATE UNIQUE INDEX orders_active_unique ON orders (service_id, client_id)
  WHERE status IN ('created', 'paid_escrow', 'in_progress');

-- 11. Update request_withdrawal RPC to use wallet_address
CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount INT, p_wallet_address TEXT)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user_id UUID;
  v_balance INT;
  v_withdrawal_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  IF p_wallet_address IS NULL OR p_wallet_address = '' THEN RAISE EXCEPTION 'Wallet address is required'; END IF;
  IF p_wallet_address !~ '^0x[a-fA-F0-9]{40}$' THEN RAISE EXCEPTION 'Invalid Polygon wallet address format (must start with 0x and be 42 characters)'; END IF;
  SELECT balance INTO v_balance FROM profiles WHERE id = v_user_id;
  IF v_balance < p_amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
  UPDATE profiles SET balance = balance - p_amount WHERE id = v_user_id AND balance >= p_amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient balance (race condition)'; END IF;
  INSERT INTO withdrawals (user_id, amount, wallet_address, payment_details, status)
  VALUES (v_user_id, p_amount, p_wallet_address, p_wallet_address, 'pending')
  RETURNING id INTO v_withdrawal_id;
  RETURN jsonb_build_object('id', v_withdrawal_id, 'amount', p_amount, 'status', 'pending');
END;
$$;

-- 12. PayGate payments tracking table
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

ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS paygate_payments;
