-- ============================================================
-- Escrow / Safe Deal — RPC для безопасных сделок и вывода
-- Выполнить в Supabase SQL Editor после setup_supabase.sql
-- ============================================================

-- Завершить заказ с комиссией 10% (переводит эскроу фрилансеру за вычетом комиссии)
-- Владелец: клиент (или админ)
-- Эффект: статус → completed, фрилансер получает escrow - 10%, платформа удерживает комиссию
-- Триггер auto_escrow_release НЕ срабатывает (escrow_amount обнулён до изменения статуса)
CREATE OR REPLACE FUNCTION public.complete_order_with_escrow(p_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_order RECORD;
  v_commission INT;
  v_net_amount INT;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.status != 'waiting_for_approval' THEN RAISE EXCEPTION 'Order must be waiting_for_approval'; END IF;
  IF v_order.escrow_amount IS NULL OR v_order.escrow_amount <= 0 THEN RAISE EXCEPTION 'No escrow to release'; END IF;
  IF auth.uid() != v_order.client_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the client or admin can complete the order';
  END IF;

  -- 10% commission, rounded down
  v_commission := FLOOR(v_order.escrow_amount * 0.1);
  v_net_amount := v_order.escrow_amount - v_commission;

  -- Atomically: set completed, clear escrow (trigger does nothing), credit freelancer net amount
  UPDATE orders SET
    status = 'completed',
    escrow_amount = 0,
    closed_at = now(),
    updated_at = now()
  WHERE id = p_order_id AND status = 'waiting_for_approval';
  IF NOT FOUND THEN RAISE EXCEPTION 'Race condition: status changed'; END IF;

  UPDATE profiles SET balance = balance + v_net_amount WHERE id = v_order.freelancer_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Freelancer not found'; END IF;

  RETURN true;
END;
$$;

-- Атомарный запрос на вывод (списание + запись в withdrawals)
-- Сумма резервируется на балансе платформы, admin выплачивает вручную
CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount INT, p_payment_details TEXT)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_balance INT;
  v_withdrawal_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  IF p_amount <= 0 THEN RAISE EXCEPTION 'Amount must be positive'; END IF;
  IF p_payment_details IS NULL OR p_payment_details = '' THEN RAISE EXCEPTION 'Payment details are required'; END IF;

  SELECT balance INTO v_balance FROM profiles WHERE id = v_user_id;
  IF v_balance < p_amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  UPDATE profiles SET balance = balance - p_amount WHERE id = v_user_id AND balance >= p_amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient balance (race condition)'; END IF;

  INSERT INTO withdrawals (user_id, amount, payment_details, status)
  VALUES (v_user_id, p_amount, p_payment_details, 'pending')
  RETURNING id INTO v_withdrawal_id;

  RETURN jsonb_build_object('id', v_withdrawal_id, 'amount', p_amount, 'status', 'pending');
END;
$$;
