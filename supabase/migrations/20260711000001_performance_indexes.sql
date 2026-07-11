-- Индексы для 100+ активных пользователей

CREATE INDEX IF NOT EXISTS idx_messages_chat_created_id
  ON messages (chat_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_messages_sender
  ON messages (sender_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chats_participants
  ON chats (client_id, freelancer_id);

CREATE INDEX IF NOT EXISTS idx_chats_client_id
  ON chats (client_id);

CREATE INDEX IF NOT EXISTS idx_chats_freelancer_id
  ON chats (freelancer_id);

CREATE INDEX IF NOT EXISTS idx_jobs_status_moderation_created
  ON jobs (status, moderation_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_services_moderation_created
  ON services (moderation_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_paygate_payin_address
  ON paygate_payments (payin_address);

CREATE INDEX IF NOT EXISTS idx_paygate_user_status
  ON paygate_payments (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_paygate_order
  ON paygate_payments (order_id);

CREATE INDEX IF NOT EXISTS idx_orders_client_status
  ON orders (client_id, status);

CREATE INDEX IF NOT EXISTS idx_orders_freelancer_status
  ON orders (freelancer_id, status);

CREATE INDEX IF NOT EXISTS idx_deposits_user_status
  ON deposits (user_id, status);

CREATE INDEX IF NOT EXISTS idx_profiles_referred_by
  ON profiles (referred_by);
