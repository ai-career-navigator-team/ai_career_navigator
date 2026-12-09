ALTER TABLE resumes ADD COLUMN revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0);

CREATE INDEX learning_reminders_schedule_idx ON learning_resource_progress(remind_at, user_id)
  WHERE remind_at IS NOT NULL;

CREATE INDEX platform_announcements_schedule_idx ON platform_announcements(published_at, id);
