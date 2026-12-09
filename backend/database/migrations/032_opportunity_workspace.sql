CREATE TABLE IF NOT EXISTS opportunity_workspace_records (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('organizations', 'contacts', 'messages', 'analyses')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  details JSONB NOT NULL CHECK (jsonb_typeof(details) = 'object'),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS opportunity_workspace_by_owner
  ON opportunity_workspace_records (user_id, kind, updated_at DESC, id DESC);
