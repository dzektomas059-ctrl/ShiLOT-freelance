-- P0-1/P0-2: Atomic payment confirmation with FOR UPDATE row lock
-- P0-5: Partial unique index on active order payments

ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS usd_amount numeric;
ALTER TABLE paygate_payments ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- Prevent double-creation of payments for the same order
DROP INDEX IF EXISTS idx_paygate_order_pending;
CREATE UNIQUE INDEX IF NOT EXISTS idx_paygate_order_pending
  ON paygate_payments (order_id) WHERE status = 'pending';

-- Prevent txid reuse cross-payment
CREATE UNIQUE INDEX IF NOT EXISTS idx_paygate_txid
  ON paygate_payments (txid) WHERE txid IS NOT NULL AND txid <> '';

-- Atomic payment confirmation: lock row, validate, credit, return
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
BEGIN
  -- Lock the payment row exclusively (blocks concurrent webhook calls)
  SELECT * INTO v_payment
  FROM paygate_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PAYMENT_NOT_FOUND');
  END IF;

  -- Idempotency: if already paid, return success (webhook may retry)
  IF v_payment.status = 'paid' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true);
  END IF;

  IF v_payment.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'PAYMENT_NOT_PENDING', 'status', v_payment.status);
  END IF;

  -- Verify coin and network
  IF lower(p_coin) <> lower(v_payment.coin) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'COIN_MISMATCH', 'expected', v_payment.coin, 'got', p_coin);
  END IF;

  IF lower(p_network) <> lower(v_payment.network) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'NETWORK_MISMATCH', 'expected', v_payment.network, 'got', p_network);
  END IF;

  -- Verify actual payment value >= expected amount
  IF p_actual_value < v_payment.amount THEN
    RETURN jsonb_build_object('ok', false, 'error', 'INSUFFICIENT_AMOUNT',
      'expected', v_payment.amount, 'actual', p_actual_value);
  END IF;

  -- Mark payment as paid
  UPDATE paygate_payments
  SET status = 'paid',
      txid = COALESCE(p_txid, txid, ''),
      paid_at = now()
  WHERE id = p_payment_id;

  -- Process based on type
  IF v_payment.type = 'deposit' THEN
    UPDATE profiles
    SET balance = COALESCE(balance, 0) + v_payment.amount
    WHERE id = v_payment.user_id;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error', 'USER_NOT_FOUND');
    END IF;

    INSERT INTO notifications (user_id, type, title, body, link)
    VALUES (
      v_payment.user_id, 'system',
      'Баланс пополнен',
      'Ваш баланс пополнен на $' || v_payment.amount || ' USDC через PayGate.',
      '#me'
    );

    RETURN jsonb_build_object('ok', true, 'type', 'deposit', 'amount', v_payment.amount);

  ELSIF v_payment.type = 'order' THEN
    -- Lock and update the order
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

    -- Notify both parties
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

    RETURN jsonb_build_object('ok', true, 'type', 'order', 'order_id', v_payment.order_id, 'amount', v_payment.amount);
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'UNKNOWN_TYPE', 'type', v_payment.type);
  END IF;
END;
$$;

-- P0-10: SECURITY DEFINER RPC for creating notifications on behalf of any user (server-side calls)
CREATE OR REPLACE FUNCTION public.create_system_notification(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_data jsonb DEFAULT NULL,
  p_link text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO notifications (user_id, type, title, body, data, link)
  VALUES (p_user_id, p_type, p_title, p_body, p_data, p_link);
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_system_notification TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.confirm_paygate_payment TO service_role;
