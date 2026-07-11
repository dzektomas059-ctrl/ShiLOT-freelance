-- P0-1/P0-2: Cryptographically and transactionally safe PayGate webhook
-- ipn_token validation, constant-time comparison, atomic SECURITY DEFINER RPC,
-- immutable balance_ledger, deterministic notification dedup, FOR UPDATE locking.

-- ================================================================
-- 1) Immutable balance ledger table
-- ================================================================
CREATE TABLE IF NOT EXISTS public.balance_ledger (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  balance_before numeric NOT NULL,
  balance_after numeric NOT NULL,
  reason text NOT NULL,
  payment_id uuid REFERENCES public.paygate_payments(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- No UPDATE/DELETE allowed for any role — append-only immutable ledger
REVOKE ALL ON public.balance_ledger FROM anon, authenticated, service_role;
GRANT INSERT ON public.balance_ledger TO service_role;
GRANT SELECT ON public.balance_ledger TO anon, authenticated, service_role;

CREATE INDEX IF NOT EXISTS idx_balance_ledger_user
  ON public.balance_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_balance_ledger_payment
  ON public.balance_ledger (payment_id);

ALTER TABLE public.balance_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "balance_ledger: read own" ON public.balance_ledger
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "balance_ledger: insert service" ON public.balance_ledger
  FOR INSERT TO service_role WITH CHECK (true);

-- ================================================================
-- 2) Deterministic deduplication key for notifications
-- ================================================================
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dedup_key text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedup
  ON public.notifications (dedup_key);

-- ================================================================
-- 3) Unique index on non-empty txid (reinforce existing)
-- ================================================================
CREATE UNIQUE INDEX IF NOT EXISTS idx_paygate_txid
  ON public.paygate_payments (txid) WHERE txid IS NOT NULL AND txid <> '';

-- ================================================================
-- 4) Atomic SECURITY DEFINER RPC — one transaction, all-or-nothing
-- ================================================================
CREATE OR REPLACE FUNCTION public.finalize_paygate_payment(
  p_payment_id uuid,
  p_txid text,
  p_actual_value numeric,
  p_coin text DEFAULT 'usdc',
  p_network text DEFAULT 'polygon',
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
  -- P0-8: Lock the payment row; blocks concurrent webhook calls for same payment
  SELECT * INTO v_payment
  FROM paygate_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'PAYMENT_NOT_FOUND');
  END IF;

  -- P0-9/P0-12: Idempotency guard — terminal state means already finalised
  IF v_payment.status IN ('paid', 'failed', 'expired') THEN
    RETURN jsonb_build_object('result', 'already_processed', 'status', v_payment.status);
  END IF;

  -- Only pending payments can be finalised
  IF v_payment.status <> 'pending' THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'WRONG_STATUS', 'payment_status', v_payment.status);
  END IF;

  -- P0-12: Handle failed/expired atomically (will not overwrite paid)
  IF p_paygate_status IN ('failed', 'expired') THEN
    UPDATE paygate_payments
    SET status = p_paygate_status,
        txid = COALESCE(NULLIF(p_txid, ''), txid, '')
    WHERE id = p_payment_id;
    RETURN jsonb_build_object('result', 'processed', 'status', p_paygate_status);
  END IF;

  -- P0-3: Only documented success status proceeds past here
  IF p_paygate_status <> 'paid' THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'UNKNOWN_STATUS', 'paygate_status', p_paygate_status);
  END IF;

  -- P0-4a: Validate coin
  IF lower(p_coin) <> lower(COALESCE(v_payment.coin, 'usdc')) THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'COIN_MISMATCH',
      'expected', v_payment.coin, 'got', p_coin);
  END IF;

  -- P0-4b: Validate network
  IF lower(p_network) <> lower(COALESCE(v_payment.network, 'polygon')) THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'NETWORK_MISMATCH',
      'expected', v_payment.network, 'got', p_network);
  END IF;

  -- P0-4d: Validate confirmations
  IF p_confirmations < 1 THEN
    RETURN jsonb_build_object('result', 'pending', 'error', 'INSUFFICIENT_CONFIRMATIONS', 'confirmations', p_confirmations);
  END IF;

  -- P0-4e: Expected amount
  v_expected := COALESCE(v_payment.quoted_usdc_amount, v_payment.amount, 0);
  IF v_expected <= 0 THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'INVALID_EXPECTED_AMOUNT');
  END IF;

  -- P0-4e: Validate amount with explicit tolerance
  IF p_actual_value < (v_expected - p_amount_tolerance) THEN
    RETURN jsonb_build_object('result', 'rejected', 'error', 'INSUFFICIENT_AMOUNT',
      'expected', v_expected,
      'tolerance', p_amount_tolerance,
      'minimum_acceptable', v_expected - p_amount_tolerance,
      'actual', p_actual_value);
  END IF;

  -- P0-14: Prevent txid reuse across different payments
  IF p_txid IS NOT NULL AND p_txid <> '' THEN
    IF EXISTS (
      SELECT 1 FROM paygate_payments
      WHERE txid = p_txid AND id <> p_payment_id AND status = 'paid'
    ) THEN
      RETURN jsonb_build_object('result', 'rejected', 'error', 'TXID_ALREADY_USED');
    END IF;
  END IF;

  -- =================================================================
  -- P0-8/P0-10: All side effects execute BEFORE status = 'paid'.
  -- If any side effect fails, the entire transaction rolls back,
  -- the payment stays 'pending', and PayGate will retry.
  -- =================================================================

  IF v_payment.type = 'deposit' THEN
    SELECT COALESCE(balance, 0) INTO v_balance_before
    FROM profiles
    WHERE id = v_payment.user_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('result', 'rejected', 'error', 'USER_NOT_FOUND');
    END IF;

    -- P0-8: Single balance mutation (idempotent — only runs once per payment)
    UPDATE profiles
    SET balance = v_balance_before + COALESCE(v_payment.source_amount, v_expected)
    WHERE id = v_payment.user_id;

    -- P0-8: Immutable balance ledger entry
    INSERT INTO public.balance_ledger (user_id, amount, balance_before, balance_after, reason, payment_id)
    VALUES (
      v_payment.user_id,
      COALESCE(v_payment.source_amount, v_expected),
      v_balance_before,
      v_balance_before + COALESCE(v_payment.source_amount, v_expected),
      'paygate_deposit',
      p_payment_id
    );

    -- P0-8: Deterministic dedup notification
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
      -- Payment pending but order already paid: catch up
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

    -- Notify freelancer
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

    -- Notify client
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

  -- P0-10: status=paid set ONLY after all side effects succeed.
  -- If any statement above fails, the transaction rolls back
  -- and the payment remains 'pending'.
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

-- ================================================================
-- 5) Permissions: only service_role may execute the RPC
-- ================================================================
REVOKE ALL ON FUNCTION public.finalize_paygate_payment FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_paygate_payment TO service_role;


