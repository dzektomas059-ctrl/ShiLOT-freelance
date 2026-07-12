ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_id text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_name text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_type text;
