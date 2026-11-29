ALTER TABLE interview_sessions
  ADD COLUMN mode text NOT NULL DEFAULT 'mixed'
    CHECK (mode IN ('mixed', 'technical', 'behavioral', 'custom')),
  ADD COLUMN paused_at timestamptz,
  ADD COLUMN ended_early_at timestamptz,
  ADD CHECK (paused_at IS NULL OR ended_early_at IS NULL),
  DROP CONSTRAINT interview_sessions_rounds_check,
  ADD CONSTRAINT interview_sessions_rounds_check CHECK (
    jsonb_typeof(rounds) = 'array'
    AND CASE WHEN mode = 'custom' THEN jsonb_array_length(rounds) BETWEEN 1 AND 3
             ELSE jsonb_array_length(rounds) = 3 END
  );
