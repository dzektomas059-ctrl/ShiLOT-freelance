-- ============================================================
-- MiniLIT — Add wallet address validation in request_withdrawal RPC
-- Выполнить в Supabase SQL Editor
-- ============================================================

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
