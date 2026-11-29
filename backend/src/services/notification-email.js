export async function deliverNotificationEmails(database, send, limit = 20) {
  const deliveries = { sent: 0, failed: 0 };
  for (let index = 0; index < limit; index += 1) {
    const { rows: [item] } = await database.query(
      `WITH due AS (
         SELECT d.notification_id FROM notification_email_deliveries d
         JOIN user_notifications n ON n.id = d.notification_id JOIN users u ON u.id = n.user_id
         WHERE d.sent_at IS NULL AND d.attempts < 3 AND d.next_attempt_at <= clock_timestamp()
           AND u.email = d.destination AND u.email_verified_at IS NOT NULL
           AND u.notification_settings -> 'email_notifications' = 'true'::jsonb
         ORDER BY d.next_attempt_at, d.notification_id LIMIT 1 FOR UPDATE OF d SKIP LOCKED
       )
       UPDATE notification_email_deliveries d SET attempts = attempts + 1,
         next_attempt_at = clock_timestamp() + interval '5 minutes'
       FROM due WHERE d.notification_id = due.notification_id RETURNING d.*`,
    );
    if (!item) break;
    try {
      await send({ to: item.destination, subject: item.subject, text: item.message,
        idempotencyKey: 'career-navigator-notification-' + item.notification_id });
    } catch {
      deliveries.failed += 1;
      continue;
    }
    await database.query('UPDATE notification_email_deliveries SET sent_at = clock_timestamp() WHERE notification_id = $1',
      [item.notification_id]);
    deliveries.sent += 1;
  }
  return deliveries;
}
