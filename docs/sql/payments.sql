-- ============================================================
-- Cryptomus payments table + RLS
-- Run this in Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS cryptomus_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount >= 1),
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','cancelled')),
  cryptomus_uuid TEXT,
  cryptomus_order_id TEXT,
  payment_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE cryptomus_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own payments"
  ON cryptomus_payments FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own payments"
  ON cryptomus_payments FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_cryptomus_payments_user_status
  ON cryptomus_payments (user_id, status);

CREATE INDEX IF NOT EXISTS idx_cryptomus_payments_uuid
  ON cryptomus_payments (cryptomus_uuid);
