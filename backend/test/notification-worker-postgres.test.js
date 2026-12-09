import assert from 'node:assert/strict';
import test from 'node:test';
import pool from '../src/db/pool.js';
import { deliverNotificationEmails } from '../src/services/notification-email.js';
import { materializeNotifications } from '../src/services/settings.js';

test('background notifications create and retry localized mail without opening the inbox', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async () => {
  const database = await pool.connect();
  try {
    for (const table of ['users', 'learning_resource_progress', 'platform_announcements', 'user_notifications', 'notification_email_deliveries']) {
      await database.query(`CREATE TEMP TABLE ${table} (LIKE public.${table} INCLUDING ALL)`);
    }
    await database.query(`CREATE TRIGGER fixture_queue AFTER INSERT ON user_notifications
      FOR EACH ROW EXECUTE FUNCTION public.queue_notification_email()`);
    const { rows: [zh, en, optedOut] } = await database.query(`INSERT INTO users
      (email, is_guest, preferred_language, email_verified_at, notification_settings) VALUES
      ('chinese@example.test', false, 'zh-CN', now(), '{"learning_reminders":true,"email_notifications":true}'),
      ('english@example.test', false, 'en', now(), '{"platform_updates":true,"email_notifications":true}'),
      ('opted-out@example.test', false, 'en', now(), '{"learning_reminders":true,"email_notifications":false}') RETURNING id`);
    await database.query(`INSERT INTO learning_resource_progress(user_id, resource_id, remind_at) VALUES
      ($1, 'lesson-a', now() - interval '1 minute'), ($2, 'lesson-b', now() - interval '1 minute'),
      ($1, 'future-lesson', now() + interval '1 day')`, [zh.id, optedOut.id]);
    await database.query(`INSERT INTO platform_announcements(message_en, message_zh) VALUES ('Update', '公告')`);

    assert.deepEqual(await materializeNotifications(database), { reminders: 2, announcements: 1 });
    assert.deepEqual(await materializeNotifications(database), { reminders: 0, announcements: 0 });
    const onlyEmail = [];
    const first = await deliverNotificationEmails(database, async (item) => {
      onlyEmail.push(item);
      if (item.to === 'chinese@example.test') throw new Error('Synthetic provider failure');
    });
    assert.deepEqual(first, { sent: 1, failed: 1 });
    assert.match(onlyEmail.find(({ to }) => to === 'chinese@example.test').text, /通知/u);
    assert.match(onlyEmail.find(({ to }) => to === 'english@example.test').text, /notification/);
    assert.equal(onlyEmail.some(({ to }) => to === 'opted-out@example.test'), false);
    assert.deepEqual(await deliverNotificationEmails(database, () => assert.fail('Retried prematurely')), { sent: 0, failed: 0 });
    await database.query('UPDATE notification_email_deliveries SET next_attempt_at = now() WHERE sent_at IS NULL');
    const retry = await deliverNotificationEmails(database, (item) => {
      assert.equal(item.idempotencyKey, onlyEmail.find(({ to }) => to === item.to).idempotencyKey);
    });
    assert.deepEqual(retry, { sent: 1, failed: 0 });
    assert.equal((await database.query('SELECT count(*)::int AS count FROM user_notifications WHERE user_id = $1', [en.id])).rows[0].count, 1);
  } finally {
    database.release(true);
    await pool.end();
  }
});
