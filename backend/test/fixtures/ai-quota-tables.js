import pool from '../../src/db/pool.js';

export async function isolateAiQuotaTables(t, { includeAccountBudget = false } = {}) {
  const database = await pool.connect();
  t.after(() => database.release(true));
  const tables = ['ai_provider_daily_requests'];
  if (includeAccountBudget) tables.push('groq_token_reservations', 'ai_usage_daily', 'users');
  for (const table of tables) {
    await database.query(`CREATE TEMP TABLE ${table} (LIKE public.${table} INCLUDING ALL)`);
  }
  t.mock.method(pool, 'query', database.query.bind(database));
  if (includeAccountBudget) {
    t.mock.method(pool, 'connect', async () => ({ query: database.query.bind(database), release() {} }));
  }
  return database;
}
