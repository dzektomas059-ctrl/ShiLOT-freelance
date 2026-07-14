-- Drop old text-parameter overloads and recreate with uuid parameters

-- Drop all overloads first
DROP FUNCTION IF EXISTS edit_message(p_message_id text, p_new_text text);
DROP FUNCTION IF EXISTS edit_message(p_message_id uuid, p_new_text text);
DROP FUNCTION IF EXISTS delete_message_for_all(p_message_id text);
DROP FUNCTION IF EXISTS delete_message_for_all(p_message_id uuid);
DROP FUNCTION IF EXISTS delete_chat_for_me(p_chat_id text);
DROP FUNCTION IF EXISTS delete_chat_for_me(p_chat_id uuid);
DROP FUNCTION IF EXISTS delete_chat_for_both(p_chat_id text);
DROP FUNCTION IF EXISTS delete_chat_for_both(p_chat_id uuid);
DROP FUNCTION IF EXISTS recompute_chat_last_message(p_chat_id text);
DROP FUNCTION IF EXISTS recompute_chat_last_message(p_chat_id uuid);

-- 1. Create edit_message
CREATE OR REPLACE FUNCTION edit_message(p_message_id uuid, p_new_text text)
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

  SELECT id::text INTO v_me_id FROM public_profiles WHERE id::text = auth.uid()::text;
  IF v_me_id IS NULL OR v_msg.sender_id::text != v_me_id THEN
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

-- 2. Create delete_message_for_all
CREATE OR REPLACE FUNCTION delete_message_for_all(p_message_id uuid)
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

  SELECT id::text INTO v_me_id FROM public_profiles WHERE id::text = auth.uid()::text;
  IF v_me_id IS NULL OR v_msg.sender_id::text != v_me_id THEN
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

-- 3. Create delete_chat_for_me
CREATE OR REPLACE FUNCTION delete_chat_for_me(p_chat_id uuid)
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

  SELECT id::text INTO v_me_id FROM public_profiles WHERE id::text = auth.uid()::text;
  IF v_me_id IS NULL OR (v_chat.client_id::text != v_me_id AND v_chat.freelancer_id::text != v_me_id) THEN
    RETURN jsonb_build_object('error', 'Not a participant');
  END IF;

  INSERT INTO chat_user_state (chat_id, user_id, deleted_at)
  VALUES (p_chat_id::text, v_me_id, now())
  ON CONFLICT (chat_id, user_id)
  DO UPDATE SET deleted_at = now(), updated_at = now();

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 4. Create delete_chat_for_both
CREATE OR REPLACE FUNCTION delete_chat_for_both(p_chat_id uuid)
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

  SELECT id::text INTO v_me_id FROM public_profiles WHERE id::text = auth.uid()::text;
  IF v_me_id IS NULL OR (v_chat.client_id::text != v_me_id AND v_chat.freelancer_id::text != v_me_id) THEN
    RETURN jsonb_build_object('error', 'Not a participant');
  END IF;

  v_other_id := CASE WHEN v_chat.client_id::text = v_me_id THEN v_chat.freelancer_id::text ELSE v_chat.client_id::text END;

  UPDATE messages SET deleted_at = now(), deleted_for_all = true
  WHERE chat_id = p_chat_id::text AND deleted_at IS NULL;

  INSERT INTO chat_user_state (chat_id, user_id, deleted_at)
  VALUES (p_chat_id::text, v_me_id, now()), (p_chat_id::text, v_other_id, now())
  ON CONFLICT (chat_id, user_id)
  DO UPDATE SET deleted_at = now(), updated_at = now();

  UPDATE chats SET last_text = '', last_at = NULL WHERE id = p_chat_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 5. Create recompute_chat_last_message
CREATE OR REPLACE FUNCTION recompute_chat_last_message(p_chat_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE chats
  SET last_text = sub.last_text, last_at = sub.last_at
  FROM (
    SELECT text AS last_text, created_at AS last_at
    FROM messages
    WHERE chat_id = p_chat_id::text AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1
  ) sub
  WHERE chats.id = p_chat_id;
END;
$$;

-- 6. Grant execute to anon and authenticated
GRANT EXECUTE ON FUNCTION edit_message(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION delete_message_for_all(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION delete_chat_for_me(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION delete_chat_for_both(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION recompute_chat_last_message(uuid) TO anon, authenticated;

-- 7. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
