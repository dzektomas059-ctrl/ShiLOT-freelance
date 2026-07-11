-- P0-4a/P0-4b fix: allow empty coin/network from webhook (PayGate may not send them)
-- If the webhook doesn't provide coin/network, skip validation instead of rejecting.

CREATE OR REPLACE FUNCTION public.finalize_paygate_payment(
  p_payment_id uuid,
  p_txid text,
  p_actual_value numeric,
  p_coin text DEFAULT '',
  p_network text DEFAULT '',
  p_confirmations integer DEFAULT 1,
  p_paygate_status text DEFAULT 'paid',
  p_amount_tolerance numeric DEFAULT 0.01
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment paygate_payments;
  v_order orders;
  v_expected numeric;
  v_balance_before numeric;
  v_dedup_key text;
BEGIN
  SELECT * INTO v_payment
  FROM paygate_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'PAYMENT_NOT_FOUND');
  END IF;

  IF v_payment.status IN ('paid', 'failed', 'expired') THEN
    RETURN jsonb_build_object('result', 'already_processed', 'status', v_payment.status);
  END IF;

  IF v_payment.status <> 'pending' THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'WRONG_STATUS', 'payment_status', v_payment.status);
  END IF;

  IF p_paygate_status IN ('failed', 'expired') THEN
    UPDATE paygate_payments
    SET status = p_paygate_status,
        txid = COALESCE(NULLIF(p_txid, ''), txid, '')
    WHERE id = p_payment_id;
    RETURN jsonb_build_object('result', 'processed', 'status', p_paygate_status);
  END IF;

  IF p_paygate_status <> 'paid' THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'UNKNOWN_STATUS', 'paygate_status', p_paygate_status);
  END IF;

  -- P0-4a: Validate coin only if webhook provided it
  IF p_coin <> '' AND lower(p_coin) <> lower(COALESCE(v_payment.coin, '')) THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'COIN_MISMATCH',
      'expected', v_payment.coin, 'got', p_coin);
  END IF;

  -- P0-4b: Validate network only if webhook provided it
  IF p_network <> '' AND lower(p_network) <> lower(COALESCE(v_payment.network, '')) THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'NETWORK_MISMATCH',
      'expected', v_payment.network, 'got', p_network);
  END IF;

  IF p_confirmations < 1 THEN
    RETURN jsonb_build_object('result', 'pending', 'error', 'INSUFFICIENT_CONFIRMATIONS', 'confirmations', p_confirmations);
  END IF;

  v_expected := COALESCE(v_payment.quoted_usdc_amount, v_payment.amount, 0);
  IF v_expected <= 0 THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'INVALID_EXPECTED_AMOUNT');
  END IF;

  IF p_actual_value < (v_expected - p_amount_tolerance) THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'INSUFFICIENT_AMOUNT',
      'expected', v_expected,
      'tolerance', p_amount_tolerance,
      'minimum_acceptable', v_expected - p_amount_tolerance,
      'actual', p_actual_value);
  END IF;

  IF p_txid IS NOT NULL AND p_txid <> '' THEN
    IF EXISTS (
      SELECT 1 FROM paygate_payments
      WHERE txid = p_txid AND id <> p_payment_id AND status = 'paid'
    ) THEN
      RETURN jsonb_build_object('result', 'rejected', 'error', 'TXID_ALREADY_USED');
    END IF;
  END IF;

  IF v_payment.type = 'deposit' THEN
    SELECT COALESCE(balance, 0) INTO v_balance_before
    FROM profiles
    WHERE id = v_payment.user_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('result', 'rejected', 'error', 'USER_NOT_FOUND');
    END IF;

    UPDATE profiles
    SET balance = v_balance_before + COALESCE(v_payment.source_amount, v_expected)
    WHERE id = v_payment.user_id;

    INSERT INTO public.balance_ledger (user_id, amount, balance_before, balance_after, reason, payment_id)
    VALUES (
      v_payment.user_id,
      COALESCE(v_payment.source_amount, v_expected),
      v_balance_before,
      v_balance_before + COALESCE(v_payment.source_amount, v_expected),
      'paygate_deposit',
      p_payment_id
    );

    v_dedup_key := 'paygate_confirm:' || p_payment_id || ':deposit';
    INSERT INTO public.notifications (user_id, type, title, body, link, dedup_key)
    VALUES (
      v_payment.user_id, 'system',
      'Баланс пополнен',
      'Ваш баланс пополнен на ' || COALESCE(v_payment.source_amount, v_expected) || ' ₽ через PayGate.',
      '#me',
      v_dedup_key
    )
    ON CONFLICT (dedup_key) DO NOTHING;

  ELSIF v_payment.type = 'order' THEN
    SELECT * INTO v_order
    FROM orders
    WHERE id = v_payment.order_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('result', 'rejected', 'error', 'ORDER_NOT_FOUND');
    END IF;

    IF v_order.status = 'paid_escrow' THEN
      UPDATE paygate_payments
      SET status = 'paid',
          txid = COALESCE(NULLIF(p_txid, ''), txid, ''),
          paid_at = now()
      WHERE id = p_payment_id;
      RETURN jsonb_build_object('result', 'already_processed', 'type', 'order', 'order_id', v_payment.order_id);
    END IF;

    IF v_order.status <> 'created' THEN
      RETURN jsonb_build_object('result', 'rejected', 'error', 'ORDER_WRONG_STATUS',
        'order_status', v_order.status);
    END IF;

    UPDATE orders
    SET status = 'paid_escrow',
        escrow_amount = v_order.price,
        payment_proof = 'paygate:' || p_payment_id || ':' || COALESCE(NULLIF(p_txid, ''), ''),
        updated_at = now()
    WHERE id = v_payment.order_id;

    v_dedup_key := 'paygate_confirm:' || p_payment_id || ':order_freelancer';
    INSERT INTO public.notifications (user_id, type, title, body, data, link, dedup_key)
    VALUES (
      v_order.freelancer_id, 'order', 'Заказ оплачен через Safe Deal',
      'Заказ «' || v_order.title || '» оплачен. Средства в холде. Можете приступать к работе.',
      jsonb_build_object('orderId', v_order.id, 'amount', v_order.price),
      '#me?tab=orders',
      v_dedup_key
    )
    ON CONFLICT (dedup_key) DO NOTHING;

    v_dedup_key := 'paygate_confirm:' || p_payment_id || ':order_client';
    INSERT INTO public.notifications (user_id, type, title, body, data, link, dedup_key)
    VALUES (
      v_order.client_id, 'order', 'Оплата подтверждена',
      'Ваш платёж за «' || v_order.title || '» подтверждён. Средства в холде до завершения работы.',
      jsonb_build_object('orderId', v_order.id, 'amount', v_order.price),
      '#me?tab=orders',
      v_dedup_key
    )
    ON CONFLICT (dedup_key) DO NOTHING;

  ELSE
    RETURN jsonb_build_object('result', 'rejected', 'error', 'UNKNOWN_TYPE', 'type', v_payment.type);
  END IF;

  UPDATE paygate_payments
  SET status = 'paid',
      txid = COALESCE(NULLIF(p_txid, ''), txid, ''),
      paid_at = now()
  WHERE id = p_payment_id;

  IF v_payment.type = 'deposit' THEN
    RETURN jsonb_build_object('result', 'processed', 'type', 'deposit',
      'amount', COALESCE(v_payment.source_amount, v_expected));
  ELSE
    RETURN jsonb_build_object('result', 'processed', 'type', 'order',
      'order_id', v_payment.order_id, 'amount', v_expected);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_paygate_payment FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_paygate_payment TO service_role;

-- Fix request_withdrawal: do NOT deduct balance immediately — admin approves first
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
  -- Do NOT deduct balance here; admin approval will do it
  INSERT INTO withdrawals (user_id, amount, wallet_address, payment_details, status)
  VALUES (v_user_id, p_amount, p_wallet_address, p_wallet_address, 'pending')
  RETURNING id INTO v_withdrawal_id;
  RETURN jsonb_build_object('id', v_withdrawal_id, 'amount', p_amount, 'status', 'pending');
END;
$$;

-- Admin RPC: approve withdrawal — deduct balance atomically
CREATE OR REPLACE FUNCTION public.approve_withdrawal(p_withdrawal_id UUID)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_withdrawal RECORD;
  v_balance INT;
BEGIN
  SELECT * INTO v_withdrawal FROM withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
  IF v_withdrawal.status <> 'pending' THEN RAISE EXCEPTION 'Withdrawal already processed'; END IF;
  SELECT balance INTO v_balance FROM profiles WHERE id = v_withdrawal.user_id FOR UPDATE;
  IF v_balance < v_withdrawal.amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
  UPDATE profiles SET balance = balance - v_withdrawal.amount WHERE id = v_withdrawal.user_id;
  UPDATE withdrawals SET status = 'completed' WHERE id = p_withdrawal_id;
  RETURN jsonb_build_object('result', 'approved', 'withdrawal_id', p_withdrawal_id);
END;
$$;

-- Admin RPC: reject withdrawal — no refund needed (was never deducted)
CREATE OR REPLACE FUNCTION public.reject_withdrawal(p_withdrawal_id UUID)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_withdrawal RECORD;
BEGIN
  SELECT * INTO v_withdrawal FROM withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
  IF v_withdrawal.status <> 'pending' THEN RAISE EXCEPTION 'Withdrawal already processed'; END IF;
  UPDATE withdrawals SET status = 'rejected' WHERE id = p_withdrawal_id;
  RETURN jsonb_build_object('result', 'rejected', 'withdrawal_id', p_withdrawal_id);
END;
$$;

REVOKE ALL ON FUNCTION public.request_withdrawal FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal TO authenticated;
REVOKE ALL ON FUNCTION public.approve_withdrawal FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_withdrawal TO service_role;
REVOKE ALL ON FUNCTION public.reject_withdrawal FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reject_withdrawal TO service_role;
