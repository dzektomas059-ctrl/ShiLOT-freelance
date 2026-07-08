-- ============================================================
-- MiniLIT — SQL Migration v5: Zero Trust Security Audit
-- Выполнить в Supabase SQL Editor ПОСЛЕ migration_v4.sql
-- ============================================================

-- ============================================================
-- 1. Закрытие дыры баланса (защита от перезаписи клиентом)
-- ============================================================
CREATE OR REPLACE FUNCTION public.prevent_client_balance_manipulation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.balance IS DISTINCT FROM OLD.balance
       AND auth.role() = 'authenticated'
       AND NOT public.is_admin()
    THEN
        NEW.balance := OLD.balance;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_prevent_balance_manipulation ON public.profiles;
CREATE TRIGGER trigger_prevent_balance_manipulation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_client_balance_manipulation();

-- ============================================================
-- 2. Усиление триггера Safe Deal (проверка ролей при переходах)
-- ============================================================
CREATE OR REPLACE FUNCTION public.check_order_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_current_user_id UUID;
    allowed TEXT[];
BEGIN
    v_current_user_id := auth.uid();

    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;

    -- Проверка допустимых переходов (целостность конечного автомата)
    allowed := CASE OLD.status
        WHEN 'pending_payment'     THEN ARRAY['paid','cancelled']
        WHEN 'paid'                THEN ARRAY['in_progress','cancelled','disputed']
        WHEN 'in_progress'         THEN ARRAY['waiting_for_approval','cancelled','disputed']
        WHEN 'waiting_for_approval' THEN ARRAY['completed','in_progress','cancelled','disputed']
        WHEN 'disputed'            THEN ARRAY['completed','cancelled']
        WHEN 'completed'           THEN ARRAY[]::TEXT[]
        WHEN 'cancelled'           THEN ARRAY[]::TEXT[]
        ELSE ARRAY[]::TEXT[]
    END;

    IF NOT (NEW.status = ANY(allowed)) THEN
        RAISE EXCEPTION 'Недопустимый переход статуса заказа: % -> %', OLD.status, NEW.status;
    END IF;

    -- Ролевая проверка: любой статус -> completed
    -- Только заказчик или администратор
    IF NEW.status = 'completed' THEN
        IF v_current_user_id != OLD.client_id AND NOT public.is_admin() THEN
            RAISE EXCEPTION 'Только заказчик или администратор могут подтвердить выполнение заказа и завершить сделку.';
        END IF;
    END IF;

    -- Ролевая проверка: in_progress -> waiting_for_approval (сдача работы)
    -- Только исполнитель (фрилансер)
    IF NEW.status = 'waiting_for_approval' AND OLD.status = 'in_progress' THEN
        IF v_current_user_id != OLD.freelancer_id THEN
            RAISE EXCEPTION 'Только исполнитель (фрилансер) может отправить работу на проверку.';
        END IF;
    END IF;

    -- Ролевая проверка: любой статус -> cancelled (отмена сделки)
    -- Администратор может всегда. Фрилансер — в любое время.
    -- Заказчик — только если статус pending_payment (до начала работы).
    IF NEW.status = 'cancelled' THEN
        IF NOT public.is_admin() THEN
            IF v_current_user_id = OLD.client_id AND OLD.status != 'pending_payment' THEN
                RAISE EXCEPTION 'Заказчик не может отменить сделку в одностороннем порядке после начала работы. Откройте спор.';
            END IF;
            IF v_current_user_id != OLD.client_id AND v_current_user_id != OLD.freelancer_id THEN
                RAISE EXCEPTION 'Недостаточно прав для отмены заказа.';
            END IF;
        END IF;
    END IF;

    -- Запрет изменения цены или участников сделки
    IF NEW.price IS DISTINCT FROM OLD.price
       OR NEW.freelancer_id IS DISTINCT FROM OLD.freelancer_id
       OR NEW.client_id IS DISTINCT FROM OLD.client_id
    THEN
        RAISE EXCEPTION 'Нельзя изменить стоимость или участников заказа.';
    END IF;

    RETURN NEW;
END;
$$;

-- Пересоздаём триггер
DROP TRIGGER IF EXISTS trigger_check_order_transition ON public.orders;
CREATE TRIGGER trigger_check_order_transition
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.check_order_transition();

-- ============================================================
-- 3. Защита приватных файлов чатов (Storage RLS)
-- ============================================================

-- 3a. Создаём бакет chat_attachments (если ещё нет)
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat_attachments', 'chat_attachments', false)
ON CONFLICT (id) DO NOTHING;

-- 3b. Функция проверки доступа к файлу чата
CREATE OR REPLACE FUNCTION public.can_access_chat_file(file_path TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_chat_id_text TEXT;
    v_chat_id UUID;
    v_user_id UUID;
    v_is_participant BOOLEAN;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RETURN FALSE;
    END IF;

    IF public.is_admin() THEN
        RETURN TRUE;
    END IF;

    v_chat_id_text := split_part(file_path, '/', 2);

    BEGIN
        v_chat_id := v_chat_id_text::UUID;
    EXCEPTION WHEN others THEN
        RETURN FALSE;
    END;

    SELECT EXISTS (
        SELECT 1 FROM public.chats
        WHERE id = v_chat_id AND (client_id = v_user_id OR freelancer_id = v_user_id)
    ) INTO v_is_participant;

    RETURN v_is_participant;
END;
$$;

-- 3c. Удаляем старые политики бакета chat_attachments (если были)
DROP POLICY IF EXISTS "Allow select for authenticated users" ON storage.objects;
DROP POLICY IF EXISTS "Allow upload for authenticated users" ON storage.objects;
DROP POLICY IF EXISTS "Secure select chat attachments" ON storage.objects;
DROP POLICY IF EXISTS "Secure insert chat attachments" ON storage.objects;

-- 3d. Создаём новые безопасные политики RLS
CREATE POLICY "Secure select chat attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'chat_attachments'
    AND public.can_access_chat_file(name)
);

CREATE POLICY "Secure insert chat attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'chat_attachments'
    AND public.can_access_chat_file(name)
);

-- ============================================================
-- 4. Автоматическое движение средств Safe Deal (Escrow)
--    ВСЕ операции с балансом — только через этот AFTER UPDATE trigger
--    Фронтенд делает ТОЛЬКО обновление статуса заказа
-- ============================================================

-- 4a. Удаляем старый триггер auto_escrow_release, он заменяется новым
DROP TRIGGER IF EXISTS trg_escrow_release ON public.orders;
DROP FUNCTION IF EXISTS public.auto_escrow_release();

-- 4b. Триггерная функция атомарного движения средств
CREATE OR REPLACE FUNCTION public.handle_order_escrow_balances()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- 1. Сделка оплачена заказчиком (pending_payment -> paid)
    --    Списываем price у заказчика (замораживаем в Escrow)
    IF NEW.status = 'paid' AND OLD.status = 'pending_payment' THEN
        PERFORM set_config('app.current_balance_reason', 'escrow_lock', true);

        UPDATE public.profiles
        SET balance = balance - NEW.price
        WHERE id = NEW.client_id;

        IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.client_id AND balance >= 0) THEN
            RAISE EXCEPTION 'Недостаточно средств на балансе заказчика для резервирования по сделке.';
        END IF;
    END IF;

    -- 2. Сделка успешно завершена (waiting_for_approval -> completed)
    --    Переводим price исполнителю (фрилансеру)
    --    Не срабатывает при disputed -> completed, т.к. resolve_dispute сам распределяет средства
    IF NEW.status = 'completed' AND OLD.status = 'waiting_for_approval' THEN
        PERFORM set_config('app.current_balance_reason', 'escrow_payout', true);

        UPDATE public.profiles
        SET balance = balance + NEW.price
        WHERE id = NEW.freelancer_id;
    END IF;

    -- 3. Сделка отменена (paid/in_progress/waiting_for_approval -> cancelled)
    --    Возвращаем price на баланс заказчика (refund)
    --    Не срабатывает при disputed -> cancelled, т.к. resolve_dispute сам распределяет средства
    IF NEW.status = 'cancelled' AND OLD.status IN ('paid', 'in_progress', 'waiting_for_approval') THEN
        PERFORM set_config('app.current_balance_reason', 'escrow_refund', true);

        UPDATE public.profiles
        SET balance = balance + NEW.price
        WHERE id = NEW.client_id;
    END IF;

    RETURN NEW;
END;
$$;

-- 4c. Навешиваем триггер (AFTER UPDATE — после проверки check_order_transition)
DROP TRIGGER IF EXISTS trigger_handle_order_escrow_balances ON public.orders;
CREATE TRIGGER trigger_handle_order_escrow_balances
    AFTER UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_order_escrow_balances();

-- 4d. Обновляем escrow_pay: убираем ручной дебет баланса (теперь это делает триггер)
--     Оставляем только проверку прав, установку статуса и escrow_amount
CREATE OR REPLACE FUNCTION public.escrow_pay(p_order_id UUID)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order RECORD;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
    IF v_order.status != 'pending_payment' THEN RAISE EXCEPTION 'Order is not pending_payment'; END IF;
    IF auth.uid() != v_order.client_id AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only the client or admin can pay';
    END IF;

    -- Триггер handle_order_escrow_balances автоматически спишет balance
    UPDATE public.orders SET
        status = 'paid',
        escrow_amount = v_order.price,
        payment_proof = 'escrow',
        updated_at = now()
    WHERE id = p_order_id AND status = 'pending_payment';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Race condition: order status changed';
    END IF;

    RETURN true;
END;
$$;

-- 4e. Обновляем complete_order_with_escrow: убираем ручной кредит баланса (делает триггер)
CREATE OR REPLACE FUNCTION public.complete_order_with_escrow(p_order_id UUID)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order RECORD;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
    IF v_order.status != 'waiting_for_approval' THEN RAISE EXCEPTION 'Order must be waiting_for_approval'; END IF;
    IF auth.uid() != v_order.client_id AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only the client or admin can complete the order';
    END IF;

    -- Триггер handle_order_escrow_balances автоматически начислит balance
    UPDATE public.orders SET
        status = 'completed',
        escrow_amount = 0,
        closed_at = now(),
        updated_at = now()
    WHERE id = p_order_id AND status = 'waiting_for_approval';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Race condition: status changed';
    END IF;

    RETURN true;
END;
$$;

-- 4f. Обновляем escrow_refund: убираем ручной возврат баланса (делает триггер)
--     Теперь это просто обёртка для установки cancelled с проверкой прав
CREATE OR REPLACE FUNCTION public.escrow_refund(p_order_id UUID)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order RECORD;
BEGIN
    SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
    IF v_order.escrow_amount IS NULL OR v_order.escrow_amount = 0 THEN
        RAISE EXCEPTION 'No escrow to refund';
    END IF;
    IF auth.uid() != v_order.client_id AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only the client or admin can refund';
    END IF;

    -- Триггер handle_order_escrow_balances автоматически вернёт balance
    UPDATE public.orders SET
        status = 'cancelled',
        escrow_amount = 0,
        updated_at = now()
    WHERE id = p_order_id;

    RETURN true;
END;
$$;

-- ============================================================
-- 5. Реферальная программа (3% / 7%)
-- ============================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_premium BOOLEAN DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.referral_earnings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    referee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    percentage NUMERIC(5, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.referral_earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_earnings: self select" ON public.referral_earnings
  FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id);

CREATE OR REPLACE FUNCTION public.process_referral_payout()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_referrer_id UUID;
    v_has_premium BOOLEAN;
    v_percentage NUMERIC;
    v_earning NUMERIC;
BEGIN
    IF NEW.status = 'completed' AND (OLD.status IS DISTINCT FROM 'completed') THEN
        SELECT referred_by INTO v_referrer_id
        FROM public.profiles
        WHERE id = NEW.freelancer_id;

        IF v_referrer_id IS NOT NULL THEN
            SELECT has_premium INTO v_has_premium
            FROM public.profiles
            WHERE id = v_referrer_id;

            IF v_has_premium = TRUE THEN
                v_percentage := 7.00;
            ELSE
                v_percentage := 3.00;
            END IF;

            v_earning := NEW.price * (v_percentage / 100.0);

            IF v_earning > 0 THEN
                INSERT INTO public.referral_earnings (referrer_id, referee_id, order_id, amount, percentage)
                VALUES (v_referrer_id, NEW.freelancer_id, NEW.id, v_earning, v_percentage);
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_referral_payout ON public.orders;
CREATE TRIGGER trigger_referral_payout
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.process_referral_payout();
