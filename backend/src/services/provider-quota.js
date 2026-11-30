import pool from '../db/pool.js';
import { aiInteger } from './ai-config.js';

const defaults = {
  groq: { limit: 900, reserve: 90 },
  gemini: { limit: 100, reserve: 10 },
};

export async function reserveProviderRequest(provider, priority, database = pool, transaction = database) {
  const settings = defaults[provider];
  const prefix = provider.toUpperCase();
  const limit = aiInteger(prefix + '_DAILY_REQUEST_LIMIT', settings.limit, 0, 1_000_000);
  const reserve = aiInteger(prefix + '_DAILY_PRIORITY_RESERVE', Math.min(settings.reserve, Math.floor(limit / 10)), 0, limit);
  const ceiling = priority ? limit : limit - reserve;
  if (ceiling === 0) return { reason: 'provider_daily_limit' };

  const { rows: [reservation] } = await transaction.query(
    `INSERT INTO ai_provider_daily_requests AS daily (provider, usage_date, request_count)
     VALUES ($1, (clock_timestamp() AT TIME ZONE 'UTC')::date, 1)
     ON CONFLICT (provider, usage_date) DO UPDATE SET request_count = daily.request_count + 1
     WHERE daily.request_count < $2
     RETURNING usage_date::text AS day`,
    [provider, ceiling],
  );
  if (!reservation) return { reason: 'provider_daily_limit' };
  let cancellation;
  return {
    cancel: () => cancellation ??= database.query(
      `UPDATE ai_provider_daily_requests SET request_count = request_count - 1
       WHERE provider = $1 AND usage_date = $2 AND request_count > 0`,
      [provider, reservation.day],
    ),
  };
}
