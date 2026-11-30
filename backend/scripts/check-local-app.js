import { readdir } from 'node:fs/promises';
import pool from '../src/db/pool.js';
import { corsOptions } from '../src/deployment.js';
import { configuredAiProviders } from '../src/services/ai-providers.js';
import { assertAuthConfigured } from '../src/services/auth.js';

try {
  assertAuthConfigured();
  const providers = configuredAiProviders();
  if (providers.map(({ id }) => id).join(',') !== 'groq,gemini') {
    throw new Error('Configure Groq as primary and Gemini as backup and supply both keys in backend/.env.');
  }
  corsOptions({ ...process.env, NODE_ENV: 'development' });
  let database;
  try {
    database = new URL(process.env.DATABASE_URL);
  } catch {
    throw new Error('Set DATABASE_URL to your local PostgreSQL connection.');
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'];
  if (!['postgres:', 'postgresql:'].includes(database.protocol) || !loopback.includes(database.hostname) ||
      !['host', 'hostaddr'].every(name => database.searchParams.getAll(name).every(value => loopback.includes(value)))) {
    throw new Error('The local launcher requires a loopback PostgreSQL URL.');
  }

  let applied;
  let connected;
  try {
    const { rows } = await pool.query('SELECT version FROM schema_migrations');
    applied = new Set(rows.map(({ version }) => version));
    const { rows: [schema] } = await pool.query(
      "SELECT current_database() AS database, to_regclass('groq_token_reservations') IS NOT NULL AND to_regclass('ai_provider_daily_requests') IS NOT NULL AS budget",
    );
    connected = schema;
  } catch {
    throw new Error('Could not read the migration status. Check PostgreSQL and DATABASE_URL.');
  }
  const files = await readdir(new URL('../database/migrations/', import.meta.url));
  const pending = files.filter(name => name.endsWith('.sql') && !applied.has(name)).sort();
  if (pending.length) throw new Error('Pending migrations. Back up the database before running npm run migrate: ' + pending.join(', '));
  if (!connected.budget) throw new Error('Missing provider quota tables. Verify PostgreSQL migrations 027 and 028.');
  console.log(`PostgreSQL connected (${connected.database}); all migrations applied. Groq primary and Gemini backup configured.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
