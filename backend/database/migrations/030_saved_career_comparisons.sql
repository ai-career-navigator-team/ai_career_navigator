CREATE TABLE IF NOT EXISTS saved_career_comparisons (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career_ids INTEGER[] NOT NULL CHECK (cardinality(career_ids) BETWEEN 2 AND 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, career_ids)
);

CREATE INDEX IF NOT EXISTS saved_career_comparisons_history
  ON saved_career_comparisons (user_id, created_at DESC, id DESC);
