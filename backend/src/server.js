import './env.js';
import app from './app.js';
import pool from './db/pool.js';
import { validateProductionEnvironment } from './deployment.js';
import { localUnlimitedAi } from './services/ai-config.js';

validateProductionEnvironment();
if (process.env.NODE_ENV === 'production') {
  const relayRouter = process.env.AI_PRIMARY_PROVIDER?.trim() === 'openai-compatible';
  try {
    const { rows: [schema] } = await pool.query(
      `SELECT to_regclass('groq_token_reservations') IS NOT NULL
          AND to_regclass('ai_provider_daily_requests') IS NOT NULL
          AND to_regclass('auth_sessions') IS NOT NULL AND to_regclass('retired_legacy_access_tokens') IS NOT NULL
          AND (NOT $1::boolean OR (to_regclass('relayrouter_ai_daily_usage') IS NOT NULL
            AND to_regclass('relayrouter_ai_attempts') IS NOT NULL)) AS ready`,
      [relayRouter],
    );
    if (!schema.ready) throw new Error();
  } catch {
    await pool.end();
    const migrations = relayRouter ? '027, 028, 038 and 039' : '027, 028 and 039';
    throw new Error(`Production requires a reachable PostgreSQL database with migrations ${migrations} applied.`);
  }
}

const port = process.env.PORT || 3000;

const unlimited = localUnlimitedAi();
const host = unlimited ? '127.0.0.1' : process.env.HOST;
const address = host ? { port, host } : port;
app.listen(address, () => {
  console.log(`Career Compass API is listening on port ${port}`);
  if (unlimited) console.log('Local AI daily quota bypass is active on loopback.');
});
