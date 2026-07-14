-- Chat features: edit/delete messages, delete chat, chat_user_state, storage bucket

-- 1. Add columns to messages table
ALTER TABLE messages ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_for_all bool NOT NULL DEFAULT false;

-- 2. Create chat_user_state table
CREATE TABLE IF NOT EXISTS chat_user_state (
  chat_id text NOT NULL,
  user_id text NOT NULL,
  deleted_at timestamptz,
  cleared_before_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, user_id)
);

ALTER TABLE chat_user_state ENABLE ROW LEVEL SECURITY;

-- 3. RLS for chat_user_state
CREATE POLICY chat_user_state_select ON chat_user_state FOR SELECT
  USING (user_id = (SELECT id FROM public_profiles WHERE id = auth.uid()));

CREATE POLICY chat_user_state_insert ON chat_user_state FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM public_profiles WHERE id = auth.uid()));

CREATE POLICY chat_user_state_update ON chat_user_state FOR UPDATE
  USING (user_id = (SELECT id FROM public_profiles WHERE id = auth.uid()))
  WITH CHECK (user_id = (SELECT id FROM public_profiles WHERE id = auth.uid()));

-- 4. Real-time for chat_user_state
ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS chat_user_state;

-- 5. Create storage bucket for chat attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('chat_attachments', 'chat_attachments', false, 15728640, '{image/jpeg,image/png,image/webp,audio/webm,application/pdf}')
ON CONFLICT (id) DO NOTHING;

CREATE POLICY chat_attachments_select ON storage.objects FOR SELECT
  USING (bucket_id = 'chat_attachments' AND (
    EXISTS (SELECT 1 FROM messages m WHERE m.image_url LIKE '%' || name)
    OR
    EXISTS (SELECT 1 FROM chats c WHERE c.id = SPLIT_PART(name, '/', 1) AND (c.client_id = (SELECT id FROM public_profiles WHERE id = auth.uid()) OR c.freelancer_id = (SELECT id FROM public_profiles WHERE id = auth.uid())))
  ));

CREATE POLICY chat_attachments_insert ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'chat_attachments' AND auth.role() = 'authenticated');

-- 6. RPC: recompute_chat_last_message
CREATE OR REPLACE FUNCTION recompute_chat_last_message(p_chat_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  last_msg record;
BEGIN
  SELECT id, text, image_url, file_name, created_at
  INTO last_msg
  FROM messages
  WHERE chat_id = p_chat_id AND deleted_at IS NULL AND deleted_for_all = false
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  IF last_msg.id IS NOT NULL THEN
    UPDATE chats
    SET last_text = CASE
      WHEN last_msg.text LIKE '[VOICE_MSG]:%' THEN '🎤 Голосовое сообщение'
      WHEN last_msg.text LIKE '[IMAGE_MSG]:%' THEN '📷 Фотография'
      WHEN last_msg.text IS NOT NULL AND last_msg.text != '' THEN LEFT(last_msg.text, 60)
      WHEN last_msg.image_url IS NOT NULL AND last_msg.image_url != '' THEN '[Фото]'
      WHEN last_msg.file_name IS NOT NULL AND last_msg.file_name != '' THEN '[Файл: ' || last_msg.file_name || ']'
      ELSE last_msg.text
    END,
    last_at = last_msg.created_at
    WHERE id = p_chat_id;
  ELSE
    UPDATE chats SET last_text = '', last_at = NULL WHERE id = p_chat_id;
  END IF;
END;
$$;

-- 7. RPC: edit_message
CREATE OR REPLACE FUNCTION edit_message(p_message_id text, p_new_text text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_msg record;
  v_me_id text;
BEGIN
  SELECT id, sender_id, chat_id, text, image_url, file_name, file_type, deleted_at
  INTO v_msg
  FROM messages WHERE id = p_message_id;

  IF v_msg.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Message not found');
  END IF;

  SELECT id INTO v_me_id FROM public_profiles WHERE id = auth.uid();
  IF v_me_id IS NULL OR v_msg.sender_id != v_me_id THEN
    RETURN jsonb_build_object('error', 'Not allowed');
  END IF;

  IF v_msg.deleted_at IS NOT NULL THEN
    RETURN jsonb_build_object('error', 'Message deleted');
  END IF;

  UPDATE messages
  SET text = p_new_text, edited_at = now()
  WHERE id = p_message_id;

  PERFORM recompute_chat_last_message(v_msg.chat_id);

  RETURN jsonb_build_object('ok', true, 'edited_at', extract(epoch from now()) * 1000);
END;
$$;

-- 8. RPC: delete_message_for_all
CREATE OR REPLACE FUNCTION delete_message_for_all(p_message_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_msg record;
  v_me_id text;
BEGIN
  SELECT id, sender_id, chat_id, deleted_at, deleted_for_all
  INTO v_msg
  FROM messages WHERE id = p_message_id;

  IF v_msg.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Message not found');
  END IF;

  SELECT id INTO v_me_id FROM public_profiles WHERE id = auth.uid();
  IF v_me_id IS NULL OR v_msg.sender_id != v_me_id THEN
    RETURN jsonb_build_object('error', 'Not allowed');
  END IF;

  IF v_msg.deleted_at IS NOT NULL THEN
    RETURN jsonb_build_object('error', 'Already deleted');
  END IF;

  UPDATE messages
  SET deleted_at = now(), deleted_for_all = true
  WHERE id = p_message_id;

  PERFORM recompute_chat_last_message(v_msg.chat_id);

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 9. RPC: delete_chat_for_me
CREATE OR REPLACE FUNCTION delete_chat_for_me(p_chat_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_me_id text;
  v_chat record;
BEGIN
  SELECT id, client_id, freelancer_id INTO v_chat FROM chats WHERE id = p_chat_id;
  IF v_chat.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Chat not found');
  END IF;

  SELECT id INTO v_me_id FROM public_profiles WHERE id = auth.uid();
  IF v_me_id IS NULL OR (v_chat.client_id != v_me_id AND v_chat.freelancer_id != v_me_id) THEN
    RETURN jsonb_build_object('error', 'Not a participant');
  END IF;

  INSERT INTO chat_user_state (chat_id, user_id, deleted_at)
  VALUES (p_chat_id, v_me_id, now())
  ON CONFLICT (chat_id, user_id)
  DO UPDATE SET deleted_at = now(), updated_at = now();

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 10. RPC: delete_chat_for_both
CREATE OR REPLACE FUNCTION delete_chat_for_both(p_chat_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_me_id text;
  v_chat record;
  v_other_id text;
BEGIN
  SELECT id, client_id, freelancer_id INTO v_chat FROM chats WHERE id = p_chat_id;
  IF v_chat.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Chat not found');
  END IF;

  SELECT id INTO v_me_id FROM public_profiles WHERE id = auth.uid();
  IF v_me_id IS NULL OR (v_chat.client_id != v_me_id AND v_chat.freelancer_id != v_me_id) THEN
    RETURN jsonb_build_object('error', 'Not a participant');
  END IF;

  v_other_id := CASE WHEN v_chat.client_id = v_me_id THEN v_chat.freelancer_id ELSE v_chat.client_id END;

  -- Mark all messages as deleted for both
  UPDATE messages SET deleted_at = now(), deleted_for_all = true
  WHERE chat_id = p_chat_id AND deleted_at IS NULL;

  -- Mark chat as deleted for both users
  INSERT INTO chat_user_state (chat_id, user_id, deleted_at)
  VALUES (p_chat_id, v_me_id, now()), (p_chat_id, v_other_id, now())
  ON CONFLICT (chat_id, user_id)
  DO UPDATE SET deleted_at = now(), updated_at = now();

  UPDATE chats SET last_text = '', last_at = NULL WHERE id = p_chat_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 11. RPC: chat_deleted_for_user (helper for frontend filtering)
CREATE OR REPLACE FUNCTION chat_deleted_for_user(p_chat_id text, p_user_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
  v_state record;
BEGIN
  SELECT deleted_at INTO v_state FROM chat_user_state
  WHERE chat_id = p_chat_id AND user_id = p_user_id AND deleted_at IS NOT NULL;
  RETURN v_state.deleted_at IS NOT NULL;
END;
$$;
