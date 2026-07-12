-- Drop old recursive policies that were not caught by 20260712000007
DROP POLICY IF EXISTS "members read messages" ON messages;
DROP POLICY IF EXISTS "sender insert message" ON messages;
DROP POLICY IF EXISTS "members read chat" ON chats;
DROP POLICY IF EXISTS "members insert chat" ON chats;
DROP POLICY IF EXISTS "members update chat" ON chats;

NOTIFY pgrst, 'reload schema';
