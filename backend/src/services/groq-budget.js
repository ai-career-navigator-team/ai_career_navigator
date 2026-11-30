import { randomUUID } from 'node:crypto';
import { Tiktoken } from 'js-tiktoken/lite';
import encoding from 'js-tiktoken/ranks/o200k_base';
import pool from '../db/pool.js';
import { reserveProviderRequest } from './provider-quota.js';

const tokensPerMinute = 8000;
let tokenizer;

export async function reserveGroqTokens(scope, { messages, max_completion_tokens: output, response_format: format }, database = pool, priority = false) {
  tokenizer ??= new Tiktoken(encoding);
  // Count user and system text with the model's encoding. Reserve the full completion
  // allowance plus room for Groq's message framing and JSON mode instructions.
  const count = (text) => tokenizer.encode(text, [], []).length;
  const schemaTokens = format?.json_schema ? count(JSON.stringify(format.json_schema.schema)) : 0;
  const input = messages.reduce((total, { content }) => total + count(content ?? ''), 128 + schemaTokens);
  const tokens = input + output;
  if (!Number.isSafeInteger(tokens) || tokens > tokensPerMinute) return { reason: 'provider_token_limit' };

  const id = randomUUID();
  const client = await database.connect();
  let daily;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [scope]);
    // Allow a few seconds between reserving the request and its arrival at Groq.
    await client.query(
      "DELETE FROM groq_token_reservations WHERE account_scope = $1 AND reserved_at <= clock_timestamp() - interval '65 seconds'",
      [scope],
    );
    const result = await client.query(
      `INSERT INTO groq_token_reservations (id, account_scope, tokens)
       SELECT $1, $2, $3::integer
       WHERE $3::integer + (SELECT coalesce(sum(tokens), 0) FROM groq_token_reservations WHERE account_scope = $2) <= $4`,
      [id, scope, tokens, tokensPerMinute],
    );
    if (result.rowCount) daily = await reserveProviderRequest('groq', priority, database, client);
    if (!result.rowCount || daily.reason) {
      await client.query('ROLLBACK');
      return { reason: daily?.reason ?? 'provider_token_limit' };
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  return {
    async cancel() {
      // The rolling token row may already have expired when a pre-flight check ends.
      await daily.cancel();
      await database.query('DELETE FROM groq_token_reservations WHERE id = $1', [id]);
    },
  };
}
