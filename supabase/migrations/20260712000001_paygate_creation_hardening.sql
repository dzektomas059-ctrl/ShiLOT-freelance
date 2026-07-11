-- P0: Currency separation, idempotency, server-side conversion, hardening

-- New columns (all ADD IF NOT EXISTS for backward compatibility)
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS source_amount numeric;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS source_currency text DEFAULT 'RUB';
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS quoted_usdc_amount numeric;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS exchange_rate numeric;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS idempotency_key text;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS usd_amount numeric;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- Constraints (NOT VALID so existing rows are not re-checked)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'paygate_source_currency_check'
  ) THEN
    ALTER TABLE paygate_payments ADD CONSTRAINT paygate_source_currency_check
      CHECK (source_currency IN ('RUB', 'USD', 'USDC')) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'paygate_source_amount_positive'
  ) THEN
    ALTER TABLE paygate_payments ADD CONSTRAINT paygate_source_amount_positive
      CHECK (source_amount IS NULL OR source_amount > 0) NOT VALID;
  END IF;
END;
$$;

-- Unique index for idempotency key per user
DROP INDEX IF EXISTS idx_paygate_idempotency;
CREATE UNIQUE INDEX IF NOT EXISTS idx_paygate_idempotency
  ON paygate_payments (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Prevent double-creation of pending payments for the same order
DROP INDEX IF EXISTS idx_paygate_order_pending;
CREATE UNIQUE INDEX IF NOT EXISTS idx_paygate_order_pending
  ON paygate_payments (order_id) WHERE status = 'pending';

-- Prevent txid reuse cross-payment
CREATE UNIQUE INDEX IF NOT EXISTS idx_paygate_txid
  ON paygate_payments (txid) WHERE txid IS NOT NULL AND txid <> '';

-- RPC to expire overdue pending payments
CREATE OR REPLACE FUNCTION public.expire_paygate_payments()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE paygate_payments
  SET status = 'expired'
  WHERE status = 'pending'
    AND expires_at IS NOT NULL
    AND expires_at < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Updated atomic payment confirmation with quoted_usdc_amount support
CREATE OR REPLACE FUNCTION public.confirm_paygate_payment(
  p_payment_id uuid,
  p_txid text,
  p_actual_value numeric,
  p_coin text DEFAULT 'usdc',
  p_network text DEFAULT 'polygon'
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_payment paygate_payments;
  v_order orders;
  v_expected numeric;
  v_credit_amount numeric;
BEGIN
  SELECT * INTO v_payment
  FROM paygate_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PAYMENT_NOT_FOUND');
  END IF;

  IF v_payment.status = 'paid' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true);
  END IF;

  IF v_payment.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PAYMENT_NOT_PENDING', 'status', v_payment.status);
  END IF;

  IF lower(p_coin) <> lower(v_payment.coin) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'COIN_MISMATCH', 'expected', v_payment.coin, 'got', p_coin);
  END IF;

  IF lower(p_network) <> lower(v_payment.network) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'NETWORK_MISMATCH', 'expected', v_payment.network, 'got', p_network);
  END IF;

  v_expected := COALESCE(v_payment.quoted_usdc_amount, v_payment.amount, 0);

  IF p_actual_value < v_expected THEN
    RETURN jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_AMOUNT',
      'expected', v_expected, 'actual', p_actual_value);
  END IF;

  UPDATE paygate_payments
  SET status = 'paid',
      txid = COALESCE(p_txid, txid, ''),
      paid_at = now()
  WHERE id = p_payment_id;

  IF v_payment.type = 'deposit' THEN
    v_credit_amount := COALESCE(v_payment.source_amount, v_expected);

    UPDATE profiles
    SET balance = COALESCE(balance, 0) + v_credit_amount
    WHERE id = v_payment.user_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
    END IF;

    INSERT INTO notifications (user_id, type, title, body, link)
    VALUES (
      v_payment.user_id, 'system',
      'Баланс пополнен',
      'Ваш баланс пополнен на ' || v_credit_amount || ' ₽ через PayGate.',
      '#me'
    );

    RETURN jsonb_build_object('ok', true, 'type', 'deposit', 'amount', v_credit_amount);

  ELSIF v_payment.type = 'order' THEN
    SELECT * INTO v_order FROM orders WHERE id = v_payment.order_id FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'ORDER_NOT_FOUND');
    END IF;

    IF v_order.status = 'paid_escrow' THEN
      RETURN jsonb_build_object('ok', true, 'idempotent', true);
    END IF;

    IF v_order.status <> 'created' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'ORDER_WRONG_STATUS', 'status', v_order.status);
    END IF;

    UPDATE orders
    SET status = 'paid_escrow',
        escrow_amount = v_order.price,
        payment_proof = 'paygate:' || p_payment_id || ':' || COALESCE(p_txid, ''),
        updated_at = now()
    WHERE id = v_payment.order_id;

    INSERT INTO notifications (user_id, type, title, body, data, link)
    VALUES
      (v_order.freelancer_id, 'order', 'Заказ оплачен через Safe Deal',
       'Заказ «' || v_order.title || '» оплачен. Средства в холде. Можете приступать к работе.',
       jsonb_build_object('orderId', v_order.id, 'amount', v_order.price),
       '#me?tab=orders'),
      (v_order.client_id, 'order', 'Оплата подтверждена',
       'Ваш платёж за «' || v_order.title || '» подтверждён. Средства в холде до завершения работы.',
       jsonb_build_object('orderId', v_order.id, 'amount', v_order.price),
       '#me?tab=orders');

    RETURN jsonb_build_object('ok', true, 'type', 'order', 'order_id', v_payment.order_id, 'amount', v_expected);
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'UNKNOWN_TYPE', 'type', v_payment.type);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.expire_paygate_payments TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_paygate_payment TO service_role;