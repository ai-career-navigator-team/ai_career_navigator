import { skillsBody, skillsError } from './user-skills.js';

export const privacyFields = [
  'profile_photo', 'first_name', 'last_name', 'username', 'country', 'city', 'current_status', 'career_goals', 'about_me',
];
export const notificationFields = [
  'career_recommendations', 'job_alerts', 'learning_reminders', 'roadmap_updates', 'platform_updates', 'email_notifications',
  'cv_analysis_completed',
];
const notificationCopy = {
  support_update: ['Your support ticket was updated.', '你的支持工单已更新。'],
  job_status_changed: ['A saved application changed status.', '已保存的申请状态已更新。'],
  learning_reminder: ['A learning reminder is due.', '学习提醒时间已到。'],
  career_recommendations: ['Your career recommendations are ready.', '你的职业推荐已生成。'],
  roadmap_created: ['Your career roadmap is ready.', '你的职业路线图已生成。'],
  roadmap_completed: ['You completed a roadmap milestone.', '你已完成一个路线图里程碑。'],
  cv_analysis_completed: ['Your CV analysis report is ready.', '你的简历分析报告已生成。'],
};

const settingsColumns = 'preferred_language, privacy_settings, notification_settings';

function defaultSettings(keys, value, saved) {
  return Object.fromEntries(keys.map((key) => [key, saved[key] ?? value]));
}

export function settingsResponse(row) {
  if (!row) throw skillsError(404, 'User not found');
  return {
    preferred_language: row.preferred_language,
    privacy_settings: defaultSettings(privacyFields, 'private', row.privacy_settings),
    notification_settings: defaultSettings(notificationFields, false, row.notification_settings),
  };
}

export async function getSettings(database, userId) {
  const { rows: [row] } = await database.query('SELECT ' + settingsColumns + ' FROM users WHERE id = $1', [userId]);
  return settingsResponse(row);
}

export async function updateSettings(database, userId, raw) {
  const { preferred_language: language, privacy_settings: privacy, notification_settings: notifications } =
    skillsBody(raw, ['preferred_language', 'privacy_settings', 'notification_settings']);
  if (!Object.keys(raw).length) throw skillsError(400, 'Supply at least one settings field');
  if (language !== undefined && !['en', 'zh-CN'].includes(language)) throw skillsError(400, 'language must be en or zh-CN');
  if (privacy !== undefined && Object.values(skillsBody(privacy, privacyFields)).some((value) => !['public', 'private'].includes(value))) {
    throw skillsError(400, 'Privacy settings must be public or private');
  }
  if (notifications !== undefined && Object.values(skillsBody(notifications, notificationFields)).some((value) => typeof value !== 'boolean')) {
    throw skillsError(400, 'Notification settings must be booleans');
  }
  const { rows: [row] } = await database.query(
    'UPDATE users SET preferred_language = COALESCE($2, preferred_language), ' +
    'privacy_settings = privacy_settings || $3::jsonb, notification_settings = notification_settings || $4::jsonb ' +
    'WHERE id = $1 RETURNING ' + settingsColumns,
    [userId, language ?? null, JSON.stringify(privacy ?? {}), JSON.stringify(notifications ?? {})],
  );
  return settingsResponse(row);
}

export async function materializeNotifications(database, userId = null) {
  const { rows: [result] } = await database.query(
    `WITH due AS (
       SELECT p.user_id, p.resource_id FROM learning_resource_progress p JOIN users u ON u.id = p.user_id
       WHERE ($1::integer IS NULL OR p.user_id = $1) AND p.remind_at <= clock_timestamp()
         AND u.notification_settings->'learning_reminders' = 'true'::jsonb
       ORDER BY p.remind_at, p.user_id, p.resource_id LIMIT 200 FOR UPDATE OF p SKIP LOCKED
     ), cleared AS (
       UPDATE learning_resource_progress p SET remind_at = NULL FROM due
       WHERE p.user_id = due.user_id AND p.resource_id = due.resource_id RETURNING p.user_id, p.resource_id
     ), reminders AS (
       INSERT INTO user_notifications (user_id, kind, related_id)
       SELECT user_id, 'learning_reminder', resource_id FROM cleared RETURNING id
     ), announcements AS (
       INSERT INTO user_notifications (user_id, kind, related_id)
       SELECT u.id, 'platform_update', a.id::text FROM platform_announcements a CROSS JOIN users u
       WHERE ($1::integer IS NULL OR u.id = $1) AND NOT u.is_guest
         AND u.notification_settings->'platform_updates' = 'true'::jsonb AND a.published_at <= clock_timestamp()
         AND NOT EXISTS (SELECT 1 FROM user_notifications n
           WHERE n.user_id = u.id AND n.kind = 'platform_update' AND n.related_id = a.id::text)
       ORDER BY a.published_at, a.id, u.id LIMIT 200
       ON CONFLICT (user_id, related_id) WHERE kind = 'platform_update' DO NOTHING RETURNING id
     )
     SELECT (SELECT count(*)::int FROM reminders) AS reminders, (SELECT count(*)::int FROM announcements) AS announcements`, [userId],
  );
  return result;
}

export async function listNotifications(database, userId, before) {
  if (before === null) await materializeNotifications(database, userId);
  const { rows } = await database.query(
    `SELECT n.id, n.kind, n.related_id, n.created_at, n.read_at, u.preferred_language,
       CASE WHEN u.preferred_language = 'zh-CN' THEN a.message_zh ELSE a.message_en END AS announcement
     FROM user_notifications n JOIN users u ON u.id = n.user_id
     LEFT JOIN platform_announcements a ON n.kind = 'platform_update' AND n.related_id = a.id::text
     WHERE n.user_id = $1 AND ($2::integer IS NULL OR n.id < $2)
     ORDER BY n.id DESC LIMIT 21`, [userId, before],
  );
  return {
    notifications: rows.slice(0, 20).map(({ preferred_language, announcement, ...row }) => ({
      ...row, message: announcement ?? notificationCopy[row.kind]?.[Number(preferred_language === 'zh-CN')] ?? '',
    })),
    next_before: rows.length > 20 ? rows[19].id : null,
  };
}

export async function markNotificationRead(database, userId, id) {
  const { rowCount } = await database.query(
    'UPDATE user_notifications SET read_at = COALESCE(read_at, clock_timestamp()) WHERE user_id = $1 AND id = $2', [userId, id],
  );
  if (!rowCount) throw skillsError(404, 'Notification not found');
}
