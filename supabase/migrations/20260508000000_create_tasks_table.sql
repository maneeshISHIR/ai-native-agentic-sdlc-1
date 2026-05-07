CREATE SCHEMA IF NOT EXISTS taskmanager;

CREATE TABLE taskmanager.tasks (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT        NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  status      TEXT        NOT NULL DEFAULT 'todo'
                          CHECK (status IN ('todo', 'done')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE taskmanager.tasks ENABLE ROW LEVEL SECURITY;
