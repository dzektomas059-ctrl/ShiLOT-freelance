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
