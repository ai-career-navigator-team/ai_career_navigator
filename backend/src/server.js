import './env.js';
import app from './app.js';
import pool from './db/pool.js';
import { verifyDatabaseReadiness } from './db/readiness.js';
import { validateProductionEnvironment } from './deployment.js';
import { localUnlimitedAi } from './services/ai-config.js';

validateProductionEnvironment();
if (process.env.NODE_ENV === 'production') {
  try {
    await verifyDatabaseReadiness(pool);
  } catch {
    await pool.end();
    throw new Error('Production requires a reachable PostgreSQL database with all repository migrations applied.');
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
