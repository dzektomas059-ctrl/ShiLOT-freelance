ALTER TABLE paygate_payments ALTER COLUMN payin_address DROP NOT NULL;
ALTER TABLE paygate_payments ALTER COLUMN amount DROP NOT NULL;
ALTER TABLE paygate_payments ALTER COLUMN user_id DROP NOT NULL;
