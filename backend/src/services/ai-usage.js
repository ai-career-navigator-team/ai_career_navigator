import { randomUUID } from 'node:crypto';
import pool from '../db/pool.js';
import {
  localUnlimitedAi, openRouterDailyLimit, openRouterPricing, opencodeDailyLimit, opencodePricing,
} from './ai-config.js';

export { OPENROUTER_DEFAULT_MODEL, OPENROUTER_FALLBACK_MODEL } from './ai-config.js';

function configuredInteger(name) {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  return /^\d{1,12}$/.test(raw) ? BigInt(raw) : undefined;
}

function tokenCost(input, output, inputRate, outputRate) {
  return (BigInt(input) * inputRate + BigInt(output) * outputRate + 999999n) / 1000000n;
}

export function reserveArkSpend(model, request, database = pool) {
  return reserveSpend({
    model, request, database, prefix: 'ARK', daily: 'ark_ai_daily_usage', attempts: 'ark_ai_attempts',
  });
}

export function reserveOpenRouterSpend(model, request, database = pool, headroom = 0, pricing = openRouterPricing(model)) {
  if (!pricing) return { reason: 'spending_limit' };
  if (localUnlimitedAi()) {
    // The attempt ledger records every local request. The production counter has a 0–50 constraint.
    return reserveSpend({ model, request, database, pricing, daily: 'openrouter_ai_daily_usage',
      attempts: 'openrouter_ai_attempts', openRouter: true, acceptReportedCost: true });
  }
  const requestLimit = openRouterDailyLimit();
  if (!requestLimit) return { reason: 'spending_limit' };
  if (requestLimit <= headroom) return { reason: 'provider_daily_limit' };
  return reserveSpend({
    model, request, database, pricing, daily: 'openrouter_ai_daily_usage',
    attempts: 'openrouter_ai_attempts', requestLimit: requestLimit - headroom, openRouter: true,
    acceptReportedCost: true,
  });
}

export function reserveOpenCodeSpend(model, request, database = pool, pricing = opencodePricing(model)) {
  if (!pricing) return { reason: 'spending_limit' };
  const requestLimit = localUnlimitedAi() ? undefined : opencodeDailyLimit();
  if (requestLimit === 0) return { reason: 'provider_daily_limit' };
  return reserveSpend({
    model, request, database, pricing, daily: 'opencode_ai_daily_usage',
    attempts: 'opencode_ai_attempts', requestLimit, acceptReportedCost: true,
  });
}

export function reserveRelayRouterSpend(model, request, pricing, database = pool) {
  return reserveSpend({
    model, request, database, pricing, daily: 'relayrouter_ai_daily_usage', attempts: 'relayrouter_ai_attempts',
    acceptReportedCost: true, keepReservation: true,
  });
}

async function reserveSpend({ model, request, database, prefix, daily, attempts, requestLimit, pricing,
  openRouter = false, acceptReportedCost = false, keepReservation = false }) {
  const bypass = !keepReservation && localUnlimitedAi();
  const { inputRate, outputRate, limit: configuredLimit } = pricing ?? {
    limit: configuredInteger(prefix + '_DAILY_SPEND_LIMIT_MICROS'),
    inputRate: configuredInteger(prefix + '_INPUT_COST_MICROS_PER_MILLION'),
    outputRate: configuredInteger(prefix + '_OUTPUT_COST_MICROS_PER_MILLION'),
  };
  const limit = bypass ? null : configuredLimit;
  if (limit === 0n) return { reason: 'spending_limit' };
  if (limit === undefined || (!bypass && [inputRate, outputRate].includes(undefined)) ||
      (limit !== null && (inputRate === null || outputRate === null))) {
    return { reason: 'spending_limit_unavailable' };
  }

  // Byte length plus message overhead conservatively estimates input tokens.
  const estimatedInput = Buffer.byteLength(JSON.stringify(request), 'utf8') + 256;
  const priced = typeof inputRate === 'bigint' && typeof outputRate === 'bigint';
  const reserved = priced ? tokenCost(estimatedInput, request.maxOutputTokens, inputRate, outputRate) : 0n;
  const id = randomUUID();
  const requestColumn = requestLimit ? ', request_count' : '';
  const initialRequestCount = requestLimit ? ', 1' : '';
  const incrementRequestCount = requestLimit ? `, request_count = ${daily}.request_count + 1` : '';
  const requestLimitCheck = requestLimit ? ` AND ${daily}.request_count < $5` : '';
  const result = await database.query(
    `WITH budget AS (
       INSERT INTO ${daily} (usage_date, accounted_cost_micros${requestColumn})
       SELECT (clock_timestamp() AT TIME ZONE 'UTC')::date, $2::bigint${initialRequestCount}
       WHERE $3::bigint IS NULL OR $2 <= $3
       ON CONFLICT (usage_date) DO UPDATE
       SET accounted_cost_micros = ${daily}.accounted_cost_micros + EXCLUDED.accounted_cost_micros${incrementRequestCount}
       WHERE ($3 IS NULL OR ${daily}.accounted_cost_micros + EXCLUDED.accounted_cost_micros <= $3)${requestLimitCheck}
       RETURNING usage_date
     )
     INSERT INTO ${attempts} (id, usage_date, model, reserved_cost_micros)
     SELECT $1, usage_date, $4, $2 FROM budget`,
    [id, reserved, limit, model, ...(requestLimit ? [requestLimit] : [])],
  );
  if (!result.rowCount) {
    if (!requestLimit || (limit !== null && reserved > limit)) return { reason: 'spending_limit' };
    if (limit === null) return { reason: 'provider_daily_limit' };
    const { rows: [usage] } = await database.query(
      `SELECT request_count FROM ${daily} WHERE usage_date = (clock_timestamp() AT TIME ZONE 'UTC')::date`,
    );
    return { reason: usage?.request_count >= requestLimit ? 'provider_daily_limit' : 'spending_limit' };
  }

  return {
    reservedCostMicros: reserved,
    async cancel() {
      await database.query(
        `WITH canceled AS (
           DELETE FROM ${attempts} WHERE id = $1 AND prompt_tokens IS NULL AND actual_cost_micros IS NULL
           RETURNING usage_date, reserved_cost_micros
         )
         UPDATE ${daily} AS daily
         SET accounted_cost_micros = daily.accounted_cost_micros - canceled.reserved_cost_micros
             ${requestLimit ? ', request_count = daily.request_count - 1' : ''}
         FROM canceled WHERE daily.usage_date = canceled.usage_date`,
        [id],
      );
    },
    async settle(usage) {
      const { prompt_tokens: input, completion_tokens: output } = usage ?? {};
      const hasTokens = [input, output].every((value) => Number.isSafeInteger(value) && value >= 0);
      const cost = usage?.cost;
      const billedMicros = Math.ceil(cost * 1_000_000);
      const hasCost = acceptReportedCost && typeof cost === 'number' && cost >= 0 && Number.isSafeInteger(billedMicros);
      const actual = hasCost ? BigInt(billedMicros) : !openRouter && priced && hasTokens
        ? tokenCost(input, output, inputRate, outputRate) : null;
      if (!hasTokens && !hasCost) return;
      // RelayRouter retains its full reservation as a floor, even if observed usage is lower.
      const accountedCost = keepReservation ? 'GREATEST($4, settled.reserved_cost_micros)'
        : 'COALESCE($4, settled.reserved_cost_micros)';
      await database.query(
        `WITH settled AS (
           UPDATE ${attempts}
           SET prompt_tokens = $2, completion_tokens = $3, actual_cost_micros = $4
           WHERE id = $1 AND prompt_tokens IS NULL AND actual_cost_micros IS NULL RETURNING usage_date, reserved_cost_micros
         )
         UPDATE ${daily} AS daily
         SET accounted_cost_micros = daily.accounted_cost_micros + ${accountedCost} - settled.reserved_cost_micros
         FROM settled WHERE daily.usage_date = settled.usage_date`,
        [id, hasTokens ? input : null, hasTokens ? output : null, hasCost ? billedMicros : actual],
      );
      return pricing?.unlimited === true || bypass || actual === null || actual <= reserved;
    },
  };
}
