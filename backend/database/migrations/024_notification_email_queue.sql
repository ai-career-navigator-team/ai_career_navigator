CREATE TABLE notification_email_deliveries (
  notification_id integer PRIMARY KEY REFERENCES user_notifications(id) ON DELETE CASCADE,
  destination text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  sent_at timestamptz
);
CREATE INDEX notification_email_due_idx ON notification_email_deliveries(next_attempt_at)
  WHERE sent_at IS NULL AND attempts < 3;

CREATE FUNCTION queue_notification_email() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  heading text;
BEGIN
  heading := CASE WHEN (SELECT preferred_language FROM users WHERE id = NEW.user_id) = 'zh-CN'
    THEN 'AI Career Navigator 通知' ELSE 'AI Career Navigator notification' END;
  INSERT INTO notification_email_deliveries (notification_id, destination, subject, message)
  SELECT NEW.id, email, heading,
    CASE preferred_language WHEN 'zh-CN' THEN '你的账户有一条新通知。请登录 AI Career Navigator 查看。'
      ELSE 'Your account has a new notification. Sign in to AI Career Navigator to view it.' END
  FROM users WHERE id = NEW.user_id AND NOT is_guest AND email IS NOT NULL AND email_verified_at IS NOT NULL
    AND notification_settings -> 'email_notifications' = 'true'::jsonb;
  RETURN NEW;
END;
$$;
CREATE TRIGGER queue_new_notification_email AFTER INSERT ON user_notifications
  FOR EACH ROW EXECUTE FUNCTION queue_notification_email();
