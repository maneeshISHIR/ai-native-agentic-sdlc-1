-- Migration: add_auth_fields_to_tasks
-- Adds created_by, assigned_to, updated_at columns to taskmanager.tasks
-- created_by is nullable so Sprint 1 legacy tasks remain visible to all authenticated members

-- Add auth columns to taskmanager.tasks
ALTER TABLE taskmanager.tasks
  ADD COLUMN created_by  UUID REFERENCES auth.users(id),
  ADD COLUMN assigned_to UUID REFERENCES auth.users(id),
  ADD COLUMN updated_at  TIMESTAMPTZ NOT NULL DEFAULT now();

-- Indexes for performance on auth-scoped queries
CREATE INDEX tasks_created_by_idx ON taskmanager.tasks(created_by);
CREATE INDEX tasks_assigned_to_idx ON taskmanager.tasks(assigned_to);

-- RLS SELECT policy: visible to creator, assignee, or legacy unassigned (NULL created_by)
-- (SELECT auth.uid()) wrapping avoids per-row function calls — Postgres optimises as a constant
CREATE POLICY "tasks_select_policy"
  ON taskmanager.tasks
  FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR (SELECT auth.uid()) = assigned_to
    OR created_by IS NULL
  );

-- RLS INSERT policy: authenticated user; created_by must equal caller's auth.uid()
CREATE POLICY "tasks_insert_policy"
  ON taskmanager.tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = created_by
  );

-- RLS UPDATE policy: same visibility rules as SELECT for both USING and WITH CHECK
CREATE POLICY "tasks_update_policy"
  ON taskmanager.tasks
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = created_by
    OR (SELECT auth.uid()) = assigned_to
    OR created_by IS NULL
  )
  WITH CHECK (
    (SELECT auth.uid()) = created_by
    OR (SELECT auth.uid()) = assigned_to
    OR created_by IS NULL
  );
