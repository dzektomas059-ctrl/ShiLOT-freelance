-- ============================================================
-- MiniLIT — SQL Migration v3: On-chain deposits + Disputes v2
-- Выполнить в Supabase SQL Editor ПОСЛЕ setup_supabase.sql и migration.sql
-- ============================================================

-- ============================================================
-- 1. Таблица deposits для отслеживания входящих USDC-пополнений
-- ============================================================
CREATE TABLE IF NOT EXISTS public.deposits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  tx_id TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'expired')),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "deposits: read own" ON public.deposits
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "deposits: insert own" ON public.deposits
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "deposits: update webhook" ON public.deposits
  FOR UPDATE TO authenticated
  USING (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_deposits_user ON public.deposits (user_id);
CREATE INDEX IF NOT EXISTS idx_deposits_status ON public.deposits (status);

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'deposits') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.deposits; END IF; END $$;

-- ============================================================
-- 2. RPC: increment_user_balance (для webhook и админа)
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
  UPDATE public.profiles
  SET balance = COALESCE(balance, 0) + amount_arg
  WHERE id = user_id_arg;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found: %', user_id_arg;
  END IF;
END;
$$;

-- ============================================================
-- 3. Таблица disputes — арбитражные споры для Safe Deal
-- ============================================================
CREATE TABLE IF NOT EXISTS public.disputes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
  opened_by UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  reason TEXT NOT NULL,
  admin_decision TEXT,
  client_share NUMERIC DEFAULT 0,
  freelancer_share NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "disputes: participants select" ON public.disputes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = disputes.order_id
      AND (orders.client_id = auth.uid() OR orders.freelancer_id = auth.uid())
    )
    OR public.is_admin()
  );

CREATE POLICY "disputes: participants insert" ON public.disputes
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_id
      AND (orders.client_id = auth.uid() OR orders.freelancer_id = auth.uid())
    )
  );

CREATE POLICY "disputes: admin update" ON public.disputes
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_disputes_order ON public.disputes (order_id);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON public.disputes (status);

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'disputes') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.disputes; END IF; END $$;

-- ============================================================
-- 4. RPC: resolve_dispute — администратор разрешает спор
-- ============================================================
CREATE OR REPLACE FUNCTION public.resolve_dispute(
  dispute_id_arg UUID,
  client_share_arg NUMERIC,
  freelancer_share_arg NUMERIC
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID;
  v_escrow_amount NUMERIC;
  v_client_id UUID;
  v_freelancer_id UUID;
  v_dispute_status TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT d.order_id, o.price, o.client_id, o.freelancer_id, d.status
  INTO v_order_id, v_escrow_amount, v_client_id, v_freelancer_id, v_dispute_status
  FROM public.disputes d
  JOIN public.orders o ON d.order_id = o.id
  WHERE d.id = dispute_id_arg;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Dispute not found';
  END IF;

  IF v_dispute_status != 'open' THEN
    RAISE EXCEPTION 'Dispute is already resolved';
  END IF;

  IF (client_share_arg + freelancer_share_arg) != v_escrow_amount THEN
    RAISE EXCEPTION 'Split must equal order price (%)', v_escrow_amount;
  END IF;

  IF client_share_arg < 0 OR freelancer_share_arg < 0 THEN
    RAISE EXCEPTION 'Shares cannot be negative';
  END IF;

  IF client_share_arg > 0 THEN
    UPDATE public.profiles
    SET balance = COALESCE(balance, 0) + client_share_arg
    WHERE id = v_client_id;
  END IF;

  IF freelancer_share_arg > 0 THEN
    UPDATE public.profiles
    SET balance = COALESCE(balance, 0) + freelancer_share_arg
    WHERE id = v_freelancer_id;
  END IF;

  UPDATE public.disputes
  SET status = 'resolved',
      resolved_at = now(),
      admin_decision = format('Client gets %s, freelancer gets %s.', client_share_arg, freelancer_share_arg),
      client_share = client_share_arg,
      freelancer_share = freelancer_share_arg
  WHERE id = dispute_id_arg;

  UPDATE public.orders
  SET status = 'completed',
      escrow_amount = 0,
      closed_at = now(),
      updated_at = now()
  WHERE id = v_order_id;
END;
$$;
