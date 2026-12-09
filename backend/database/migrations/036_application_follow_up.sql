ALTER TABLE saved_jobs
  ADD COLUMN IF NOT EXISTS follow_up_on DATE,
  ADD COLUMN IF NOT EXISTS next_action TEXT CHECK (char_length(next_action) <= 1000);
