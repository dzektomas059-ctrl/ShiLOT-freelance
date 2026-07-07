-- Prevent duplicate proposals at the DB level

-- proposals table: one response per freelancer per task
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'proposals'::regclass AND conname = 'proposals_task_id_freelancer_id_key'
  ) THEN
    ALTER TABLE public.proposals ADD CONSTRAINT proposals_task_id_freelancer_id_key UNIQUE (task_id, freelancer_id);
  END IF;
END $$;

-- tavern_proposals table: one response per freelancer per project
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'tavern_proposals'::regclass AND conname = 'tavern_proposals_project_id_freelancer_id_key'
  ) THEN
    ALTER TABLE public.tavern_proposals ADD CONSTRAINT tavern_proposals_project_id_freelancer_id_key UNIQUE (project_id, freelancer_id);
  END IF;
END $$;
