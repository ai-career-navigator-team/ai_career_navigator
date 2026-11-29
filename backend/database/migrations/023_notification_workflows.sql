ALTER TABLE user_notifications DROP CONSTRAINT user_notifications_kind_check,
  ADD CONSTRAINT user_notifications_kind_check CHECK (kind IN (
    'career_recommendations', 'roadmap_created', 'roadmap_completed', 'cv_analysis_completed',
    'support_update', 'job_status_changed', 'learning_reminder', 'platform_update'
  ));

ALTER TABLE learning_resource_progress ADD COLUMN remind_at timestamptz;
CREATE INDEX learning_reminders_due_idx ON learning_resource_progress(user_id, remind_at)
  WHERE remind_at IS NOT NULL;

CREATE TABLE platform_announcements (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  message_en text NOT NULL CHECK (char_length(btrim(message_en)) BETWEEN 1 AND 500),
  message_zh text NOT NULL CHECK (char_length(btrim(message_zh)) BETWEEN 1 AND 500),
  published_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX user_notification_platform_idx ON user_notifications(user_id, related_id)
  WHERE kind = 'platform_update';

CREATE FUNCTION notify_opportunity_and_support_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'saved_job_events' THEN
    INSERT INTO user_notifications (user_id, kind, related_id)
    SELECT u.id, 'job_status_changed', j.id::text
    FROM saved_jobs j JOIN users u ON j.user_id = u.id
    WHERE j.id = NEW.job_id AND NEW.status <> 'saved' AND u.notification_settings -> 'job_alerts' = 'true'::jsonb;
  ELSIF NEW.actor = 'staff' THEN
    INSERT INTO user_notifications (user_id, kind, related_id)
    SELECT user_id, 'support_update', id::text FROM support_tickets WHERE id = NEW.ticket_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_job_status AFTER INSERT ON saved_job_events
  FOR EACH ROW EXECUTE FUNCTION notify_opportunity_and_support_update();
CREATE TRIGGER notify_support_status AFTER INSERT ON support_ticket_events
  FOR EACH ROW EXECUTE FUNCTION notify_opportunity_and_support_update();
