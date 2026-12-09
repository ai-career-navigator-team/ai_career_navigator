import '../src/env.js';
import { setTimeout as wait } from 'node:timers/promises';
import pool from '../src/db/pool.js';
import { configuredEmailSender } from '../src/services/account-mail.js';
import { deliverNotificationEmails } from '../src/services/notification-email.js';
import { materializeNotifications } from '../src/services/settings.js';
import { verifyDatabaseReadiness } from '../src/db/readiness.js';

const watching = process.argv.includes('--watch');
const shutdown = new AbortController();
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => shutdown.abort());

try {
  const send = configuredEmailSender();
  if (!send) throw new Error('Account email must be configured');
  await verifyDatabaseReadiness(pool);
  do {
    try {
      const events = await materializeNotifications(pool);
      const delivery = await deliverNotificationEmails(pool, send);
      if (!watching || events.reminders || events.announcements || delivery.sent || delivery.failed) {
        console.log(JSON.stringify({ event: 'notification_batch', ...events, ...delivery }));
      }
      if (!watching && delivery.failed) process.exitCode = 1;
    } catch (error) {
      if (!watching) throw error;
      console.error(JSON.stringify({ event: 'notification_batch_failed' }));
    }
    if (watching && !shutdown.signal.aborted) await wait(30_000, undefined, { signal: shutdown.signal }).catch(() => {});
  } while (watching && !shutdown.signal.aborted);
} catch {
  console.error('Notification delivery is unavailable. Check email configuration and database migrations.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
