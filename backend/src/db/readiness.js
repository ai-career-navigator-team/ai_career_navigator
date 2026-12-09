import { migrationFiles } from './migrate.js';

export async function verifyDatabaseReadiness(database) {
  const files = await migrationFiles();
  const { rows } = await database.query({ text: 'SELECT version FROM schema_migrations', query_timeout: 3000 });
  const applied = new Set(rows.map(({ version }) => version));
  if (files.some((file) => !applied.has(file))) throw new Error('Database has pending migrations');
  const { rows: [schema] } = await database.query({
    query_timeout: 3000,
    text: `SELECT to_regclass('auth_sessions') IS NOT NULL AND to_regclass('retired_legacy_access_tokens') IS NOT NULL
      AND to_regclass('groq_token_reservations') IS NOT NULL AND to_regclass('ai_provider_daily_requests') IS NOT NULL
      AND to_regclass('relayrouter_ai_daily_usage') IS NOT NULL AND to_regclass('relayrouter_ai_attempts') IS NOT NULL
      AND to_regclass('notification_email_deliveries') IS NOT NULL AS ready`,
  });
  if (!schema?.ready) throw new Error('Database is missing required tables');
}
