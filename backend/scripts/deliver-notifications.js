import 'dotenv/config';
import pool from '../src/db/pool.js';
import { configuredEmailSender } from '../src/services/account-mail.js';
import { deliverNotificationEmails } from '../src/services/notification-email.js';

try {
  const send = configuredEmailSender();
  if (!send) throw new Error('Account email must be configured');
  console.log(await deliverNotificationEmails(pool, send));
} catch {
  console.error('Notification delivery is unavailable. Check email configuration and database migrations.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
