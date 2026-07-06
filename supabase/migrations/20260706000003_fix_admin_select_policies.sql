-- ============================================================
-- MiniLIT — Fix admin SELECT policies for orders
-- Проблема: политики members read order и members update order
-- не содержали OR public.is_admin(), поэтому админ не видел
-- все заказы, и статистика в админ-панели показывала 0.
-- ============================================================

-- 1. Fix orders SELECT policy — add admin access
DROP POLICY IF EXISTS "members read order" ON orders;
CREATE POLICY "members read order" ON orders
  FOR SELECT TO authenticated
  USING (auth.uid() IN (client_id, freelancer_id) OR public.is_admin());

-- 2. Fix orders UPDATE policy — add admin access
DROP POLICY IF EXISTS "members update order" ON orders;
CREATE POLICY "members update order" ON orders
  FOR UPDATE TO authenticated
  USING (auth.uid() IN (client_id, freelancer_id) OR public.is_admin());

NOTIFY pgrst, 'reload schema';
