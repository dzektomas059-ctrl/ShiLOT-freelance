-- Allow intermediate statuses for atomic payment creation flow
-- "creating" = row reserved, PayGate wallet not yet obtained
-- "creation_failed" = PayGate wallet creation failed, row for diagnostics

ALTER TABLE paygate_payments DROP CONSTRAINT IF EXISTS paygate_payments_status_check;

ALTER TABLE paygate_payments ADD CONSTRAINT paygate_payments_status_check
  CHECK (status = ANY (ARRAY['creating'::text, 'creation_failed'::text, 'pending'::text, 'paid'::text, 'expired'::text, 'failed'::text]));
