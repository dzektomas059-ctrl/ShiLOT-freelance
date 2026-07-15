-- Add admin bypass policy for jobs INSERT
-- Администратор может создавать задания от имени любого клиента
CREATE POLICY "admins_can_insert_any_job" ON jobs
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
);
