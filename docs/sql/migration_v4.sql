-- ============================================================
-- MiniLIT — SQL Migration v4: Balance audit ledger + EVM validation
-- Выполнить в Supabase SQL Editor ПОСЛЕ migration_v3.sql
-- ============================================================

-- ============================================================
-- 1. Таблица balance_logs — неизменяемый аудит изменений баланса
-- ============================================================
CREATE TABLE IF NOT EXISTS public.balance_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  amount_changed NUMERIC(12, 2) NOT NULL,
  previous_balance NUMERIC(12, 2) NOT NULL,
  new_balance NUMERIC(12, 2) NOT NULL,
  reason VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.balance_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "balance_logs: admin select" ON public.balance_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "balance_logs: self select" ON public.balance_logs
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_balance_logs_user ON public.balance_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_balance_logs_created ON public.balance_logs (created_at DESC);

ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS public.balance_logs;

-- ============================================================
-- 2. Триггер: автоматическая запись в balance_logs при UPDATE balance
-- ============================================================
CREATE OR REPLACE FUNCTION public.log_balance_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_diff NUMERIC(12, 2);
  v_reason VARCHAR(100);
BEGIN
  v_diff := NEW.balance - OLD.balance;

  IF v_diff = 0 THEN
    RETURN NEW;
  END IF;

  v_reason := COALESCE(nullif(current_setting('app.current_balance_reason', true), ''), 'manual_adjustment');

  INSERT INTO public.balance_logs (user_id, amount_changed, previous_balance, new_balance, reason)
  VALUES (NEW.id, v_diff, OLD.balance, NEW.balance, v_reason);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_log_balance_change ON public.profiles;
CREATE TRIGGER trigger_log_balance_change
  AFTER UPDATE OF balance ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_balance_change();

-- ============================================================
-- 3. Обновление RPC: increment_user_balance с контекстом 'deposit'
-- ============================================================
CREATE OR REPLACE FUNCTION public.increment_user_balance(
  user_id_arg UUID,
  amount_arg NUMERIC
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('app.current_balance_reason', 'deposit', true);

  UPDATE public.profiles
  SET balance = COALESCE(balance, 0) + amount_arg
  WHERE id = user_id_arg;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found: %', user_id_arg;
  END IF;
END;
$$;

-- ============================================================
-- 4. Обновление RPC: request_withdrawal с контекстом 'withdrawal_request'
--    и EVM-валидацией
-- ============================================================
CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount INT, p_wallet_address TEXT)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

  PERFORM set_config('app.current_balance_reason', 'withdrawal_request', true);

  UPDATE profiles SET balance = balance - p_amount WHERE id = v_user_id AND balance >= p_amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient balance (race condition)'; END IF;

  INSERT INTO withdrawals (user_id, amount, wallet_address, payment_details, status)
  VALUES (v_user_id, p_amount, p_wallet_address, p_wallet_address, 'pending')
  RETURNING id INTO v_withdrawal_id;

  RETURN jsonb_build_object('id', v_withdrawal_id, 'amount', p_amount, 'status', 'pending');
END;
$$;

-- ============================================================
-- 5. CHECK-ограничение на withdrawals.wallet_address (EVM)
-- ============================================================
ALTER TABLE public.withdrawals DROP CONSTRAINT IF EXISTS check_evm_wallet_address;
ALTER TABLE public.withdrawals ADD CONSTRAINT check_evm_wallet_address
  CHECK (wallet_address ~ '^0x[a-fA-F0-9]{40}$');
