-- Allow "cancelled" status for user-initiated cancellation
ALTER TABLE paygate_payments DROP CONSTRAINT IF EXISTS paygate_payments_status_check;

ALTER TABLE paygate_payments ADD CONSTRAINT paygate_payments_status_check
  CHECK (status = ANY (ARRAY['creating'::text, 'creation_failed'::text, 'pending'::text, 'paid'::text, 'expired'::text, 'failed'::text, 'cancelled'::text]));
