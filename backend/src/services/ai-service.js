import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import Ajv from 'ajv';
import { aiInteger, localUnlimitedAi } from './ai-config.js';
import { configuredAiProviders } from './ai-providers.js';

const CACHE_TTL_MS = 5 * 60_000;
const TASK_TIMEOUT_MS = 34_000;
const ATTEMPT_TIMEOUT_MS = 15_000;
const MAX_TASK_ATTEMPTS = 3;
const PROVIDER_CIRCUIT_COOLDOWN_MS = 30_000;
const RELAY_SETTLEMENT_WAIT_MS = 2_000;
const OPENCODE_CAREER_MAX_OUTPUT_TOKENS = 8192;
const responseSchemas = new Ajv({ addUsedSchema: false });
const cache = new Map();
const inFlight = new Map();
const cooldowns = new Map();
let attempts = [];
let injectedGemini;
let injectedProviders;

function fallback(reason) {
  return { status: 'fallback', reason };
}

async function reserveAttempt(initial, options, deadline, spacingDeadline, provider, request, active) {
  const { beforeRequest, quotaReason, limits } = options;
  if (!active() || performance.now() >= deadline) return { reason: 'timeout' };
  const now = Date.now();
  const day = Math.floor(now / 86_400_000);
  attempts = attempts.filter(({ time }) => now - time < 60_000 ||
    (!limits.unlimited && time >= day * 86_400_000));
  const minuteCount = attempts.filter(({ time }) => now - time < 60_000).length;
  if (minuteCount >= limits.attemptsPerMinute ||
      (!limits.unlimited && attempts.filter(({ time }) => time >= day * 86_400_000).length >= limits.attemptsPerDay)) {
    return { reason: 'rate_limited' };
  }

  const lastInitial = attempts.findLast((attempt) => attempt.initial);
  const delay = initial && lastInitial ? lastInitial.time + limits.requestIntervalMs - now : 0;
  if (delay > 0) {
    const waitMs = delay + 5;
    if (performance.now() + waitMs >= Math.min(spacingDeadline, deadline)) return { reason: 'rate_limited' };
    await wait(waitMs);
    return reserveAttempt(initial, options, deadline, spacingDeadline, provider, request, active);
  }

  const slot = { time: now, initial };
  attempts.push(slot);
  let spending;
  let reason;
  try {
    if (provider.reserveSpend) {
      spending = await provider.reserveSpend(request);
    }
    reason = spending?.reason;
  } catch {
    reason = 'spending_limit_unavailable';
  }
  if (!reason) {
    try {
      if (!active() || performance.now() >= deadline) reason = 'timeout';
      else if (beforeRequest && !(await beforeRequest())) reason = quotaReason;
      else if (!active() || performance.now() >= deadline) reason = 'timeout';
    } catch {
      reason = 'daily_limit_unavailable';
    }
  }
  if (reason) {
    attempts = attempts.filter((entry) => entry !== slot);
    const cancellation = spending?.cancel?.().catch(() => {});
    if (reason !== 'timeout') await cancellation;
  }
  return { reason, spending };
}

function retryAfterMs(error) {
  const header = error?.retryAfter;
  if (header != null && /^\d+(?:\.\d+)?$/.test(String(header))) return Number(header) * 1000;
  if (header && Number.isFinite(Date.parse(header))) return Math.max(0, Date.parse(header) - Date.now());
  return 0;
}

function failureFor(error, canFailOverAccess = false) {
  const status = Number(error?.status || error?.response?.status);
  if (error?.contentRefusal) return { reason: 'unavailable', retry: false };
  if (status === 401 || (status === 403 && error?.providerAccessDenied)) {
    return { reason: 'provider_authentication', retry: false, tryBackup: canFailOverAccess };
  }
  if (status === 402) return { reason: 'provider_billing', retry: false, tryBackup: canFailOverAccess };
  if (status === 400) return { reason: 'provider_request_rejected', retry: false, tryBackup: true };
  if (status === 404) return { reason: 'model_unavailable', retry: false, tryBackup: true };
  if (status === 429) return { reason: 'quota_exceeded', retry: true, retryAfter: retryAfterMs(error) || 15_000 };
  if (status === 408 || error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return { reason: 'timeout', retry: true };
  }
  if (status >= 500 && status <= 599) return { reason: 'service_unavailable', retry: true, retryAfter: retryAfterMs(error) };
  if (status >= 400 && status <= 499) return { reason: 'unavailable' };
  const detail = `${error?.code || ''} ${error?.cause?.code || ''} ${error?.message || ''}`;
  if (/fetch failed|network error|ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|UND_ERR/i.test(detail)) {
    return { reason: 'network_error', retry: true };
  }
  if (error instanceof SyntaxError) return { reason: 'invalid_response', retry: true };
  return { reason: 'unavailable' };
}

function logAttempt(provider, unlimited, usage, reason, error, timing) {
  if (unlimited) {
    const status = Number(error?.status || error?.response?.status);
    const { prompt_tokens, completion_tokens, cost } = usage ?? {};
    console.info('Local AI provider attempt', {
      provider: provider.id, model: provider.model, outcome: reason ?? 'success',
      ...(status >= 400 && status <= 599 && { status }),
      ...(Number.isSafeInteger(prompt_tokens) && prompt_tokens >= 0 && { prompt_tokens }),
      ...(Number.isSafeInteger(completion_tokens) && completion_tokens >= 0 && { completion_tokens }),
      ...(Number.isFinite(cost) && cost >= 0 && { provider_reported_cost: cost }),
    });
    return;
  }
  if (!reason) return;
  if (process.env.AI_LOG_FAILURES !== 'true') return;
  const status = Number(error?.status || error?.response?.status);
  console.warn('AI provider attempt failed', { provider: provider.id, reason,
    ...timing,
    ...(status >= 400 && status <= 599 && { status }) });
}

function parseRankingResponse(text, validatesSchema, validate, report) {
  if (typeof text !== 'string' || !text.trim()) {
    report('missing_content');
    return;
  }
  const trimmed = text.trim();
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
  let parsed;
  try {
    parsed = JSON.parse(fenced ? fenced[1] : trimmed);
  } catch {
    report('json_parse');
    return;
  }
  if (!validatesSchema(parsed)) {
    const { keyword, schemaPath, params } = validatesSchema.errors[0];
    const stage = schemaPath.endsWith('/slug/enum') ? 'profession_catalog'
      : schemaPath.includes('/evidence_ids/') ? 'answer_evidence' : 'schema';
    report(stage, { keyword, schema_path: schemaPath,
      ...(keyword === 'required' && { missing_field: params.missingProperty }) });
    return;
  }
  return validate(parsed, report);
}

async function withinTimeout(timeoutMs, operation, onTimeout) {
  let timer;
  try {
    return await Promise.race([
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new DOMException('AI provider timed out', 'TimeoutError');
          reject(error);
          onTimeout?.(error);
        }, timeoutMs);
      }),
      Promise.resolve().then(operation),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function settleUsage(spending, usage, deadline, relay) {
  if (!spending?.settle || !usage) return true;
  // A delayed or failed settlement leaves the existing reservation in the ledger.
  const started = performance.now();
  try {
    return (await withinTimeout(Math.max(1, Math.ceil(deadline - started)), () => spending.settle(usage))) !== false;
  } catch (error) {
    if (relay) logAttempt(relay, false, undefined, error?.name === 'TimeoutError' ? 'timeout' : 'spending_limit_unavailable',
      undefined, { phase: 'settlement', duration_ms: Math.round(performance.now() - started) });
    return true;
  }
}

async function runProviders(providers, request, options) {
  const { validate, validatesSchema, waitForSlot = false, limits } = options;
  const maxAttempts = Math.min(options.maxAttempts ?? MAX_TASK_ATTEMPTS, MAX_TASK_ATTEMPTS);
  const taskTimeoutMs = options.taskTimeoutMs ?? limits.taskTimeoutMs;
  const deadline = performance.now() + taskTimeoutMs;
  const spacingDeadline = waitForSlot ? performance.now() + limits.requestIntervalMs + 100 : 0;
  let used = 0;
  let reason = 'not_configured';

  for (const [index, provider] of providers.entries()) {
    if (used >= maxAttempts) break;
    const providerRequest = provider.id === 'opencode' && request.careerRanking
      ? { ...request, maxOutputTokens: Math.max(request.maxOutputTokens, OPENCODE_CAREER_MAX_OUTPUT_TOKENS) }
      : request;
    const cooldownKey = provider.cooldownKey ?? provider.id;
    const circuit = cooldowns.get(cooldownKey);
    if (circuit && circuit.until > Date.now()) {
      reason = circuit.reason;
      continue;
    }
    // Leave one attempt for a configured secondary provider.
    const hasBackup = maxAttempts - used > 1 && index + 1 < providers.length;
    const relayRouter = provider.id === 'openai-compatible' && provider.paid;
    const relayWithGroqBackup = relayRouter && hasBackup && providers[index + 1].id === 'groq';
    const settlementProvider = relayWithGroqBackup ? provider : undefined;
    const providerLimit = Math.min(maxAttempts - Number(hasBackup), used + (provider.attemptLimit ?? maxAttempts));
    const providerDeadline = hasBackup ? deadline - Math.min(8_000, taskTimeoutMs / 3) : deadline;
    const settlementDeadline = () => relayWithGroqBackup
      ? Math.min(providerDeadline, performance.now() + RELAY_SETTLEMENT_WAIT_MS) : deadline;
    for (let retry = 0; used < providerLimit; retry += 1) {
      if (performance.now() >= providerDeadline) {
        reason = 'timeout';
        break;
      }
      let active = true;
      let reservation;
      const reservationStarted = performance.now();
      try {
        reservation = await withinTimeout(Math.max(1, Math.ceil(providerDeadline - performance.now())),
          () => reserveAttempt(used === 0, options, providerDeadline, spacingDeadline, provider, providerRequest, () => active),
          () => { active = false; });
      } catch (error) {
        reason = failureFor(error).reason;
        logAttempt(provider, limits.unlimited, undefined, reason, error,
          { phase: 'reservation', duration_ms: Math.round(performance.now() - reservationStarted) });
        if (relayWithGroqBackup && reason === 'timeout') break;
        return fallback(reason);
      }
      if (reservation.reason) {
        reason = reservation.reason;
        logAttempt(provider, limits.unlimited, undefined, reason, undefined,
          { phase: 'reservation', duration_ms: Math.round(performance.now() - reservationStarted) });
        if (['spending_limit', 'spending_limit_unavailable', 'provider_daily_limit', 'provider_token_limit'].includes(reason)) break;
        if (relayWithGroqBackup && reason === 'timeout') break;
        return fallback(reason);
      }
      if (performance.now() >= providerDeadline) {
        void reservation.spending?.cancel?.().catch(() => {});
        reason = 'timeout';
        if (relayWithGroqBackup) break;
        return fallback('timeout');
      }
      used += 1;
      let failure;
      let usage;
      let providerError;
      const dispatchStarted = performance.now();
      const attemptLimit = relayRouter ? options.relayAttemptTimeoutMs ?? limits.attemptTimeoutMs : limits.attemptTimeoutMs;
      const timeoutMs = Math.min(attemptLimit, Math.max(1, Math.floor(providerDeadline - dispatchStarted)));
      let durationMs;
      try {
        const controller = new AbortController();
        const response = await withinTimeout(timeoutMs,
          () => provider.generate({ ...providerRequest, signal: controller.signal, timeoutMs }),
          (error) => controller.abort(error));
        durationMs = Math.round(performance.now() - dispatchStarted);
        const text = typeof response === 'string' ? response : response?.text;
        usage = response?.usage;
        if (!(await settleUsage(reservation.spending, usage, settlementDeadline(), settlementProvider))) {
          reason = 'spending_limit';
          if (relayWithGroqBackup) break;
          return fallback(reason);
        }
        if (performance.now() >= deadline) throw new DOMException('AI task timed out', 'TimeoutError');
        const report = (stage, details) => console.warn('Career ranking response rejected', {
          provider: provider.id, stage, ...details,
          ...(response?.completionIssue && { completion_issue: response.completionIssue }),
        });
        const value = options.careerRanking
          ? parseRankingResponse(text, validatesSchema, validate, report)
          : (() => {
            const parsed = typeof text === 'string' ? JSON.parse(text) : null;
            return validatesSchema(parsed) && validate(parsed);
          })();
        if (value) {
          logAttempt(provider, limits.unlimited, usage);
          const model = typeof response?.model === 'string' && /^[a-z0-9][a-z0-9_.:/-]{0,127}$/i.test(response.model)
            ? response.model : provider.model;
          return { ...value, status: 'ai', provider: provider.id,
            ...(options.includeModel && model && { model }), cached: false };
        }
        failure = { reason: 'invalid_response', retry: true };
      } catch (error) {
        providerError = error;
        usage ??= error?.usage;
        if (!(await settleUsage(reservation.spending, error?.usage, settlementDeadline(), settlementProvider))) {
          reason = 'spending_limit';
          if (relayWithGroqBackup) break;
          return fallback(reason);
        }
        const canFailOverAccess = hasBackup &&
          ((provider.id === 'groq' && providers[index + 1]?.id === 'gemini') ||
           (provider.id === 'opencode' && providers[index + 1]?.id === 'groq') || relayWithGroqBackup);
        failure = failureFor(error, canFailOverAccess);
      }
      logAttempt(provider, limits.unlimited, usage, failure.reason, providerError,
        { phase: 'provider', duration_ms: durationMs ?? Math.round(performance.now() - dispatchStarted), attempt_timeout_ms: timeoutMs });

      reason = failure.reason;
      // An interrupted paid request may already have been processed upstream.
      if (provider.paid && ['timeout', 'network_error'].includes(reason)) {
        if (provider.id === 'opencode' || relayWithGroqBackup) {
          cooldowns.set(cooldownKey, { reason, until: Date.now() + PROVIDER_CIRCUIT_COOLDOWN_MS });
        }
        if (relayWithGroqBackup) break;
        return fallback(reason);
      }
      if (failure.tryBackup) break;
      if (!failure.retry) return fallback(reason);
      const opensCircuit = (provider.id === 'opencode' || relayWithGroqBackup) &&
        ['quota_exceeded', 'service_unavailable', 'network_error', 'timeout'].includes(reason);
      if (failure.retryAfter || opensCircuit) {
        const cooldown = failure.retryAfter || PROVIDER_CIRCUIT_COOLDOWN_MS;
        cooldowns.set(cooldownKey, { reason, until: Date.now() + Math.min(cooldown, 86_400_000) });
        break;
      }
      // An alternate model gets the next attempt when the current output failed validation.
      if (failure.reason === 'invalid_response' && hasBackup) break;
      const delay = 250 * 2 ** retry + Math.random() * 100;
      if (used >= providerLimit || delay >= providerDeadline - performance.now()) break;
      await wait(delay);
    }
  }
  return fallback(reason);
}

export async function generateAiJson(options) {
  const { userId, contents, systemInstruction, schema, maxOutputTokens } = options;
  const providers = injectedProviders ?? configuredAiProviders(injectedGemini);
  const request = { contents, systemInstruction, schema, maxOutputTokens, careerRanking: options.careerRanking, groqContents: options.groqContents, priority: options.priority, disableReasoning: options.disableReasoning };
  if (!providers.length) return fallback('not_configured');
  if (!schema || typeof options.validate !== 'function') return fallback('unavailable');
  const executionOptions = {
    quotaReason: 'daily_limit',
    ...options,
    limits: {
      unlimited: localUnlimitedAi(),
      taskTimeoutMs: aiInteger('AI_TASK_TIMEOUT_MS', options.defaultTaskTimeoutMs ?? TASK_TIMEOUT_MS, 1, 90_000),
      attemptTimeoutMs: aiInteger('AI_ATTEMPT_TIMEOUT_MS', options.defaultAttemptTimeoutMs ?? ATTEMPT_TIMEOUT_MS, 1, 90_000),
      attemptsPerMinute: aiInteger('AI_MAX_ATTEMPTS_PER_MINUTE', 10, 1),
      attemptsPerDay: aiInteger('AI_MAX_ATTEMPTS_PER_DAY', 1000, 1),
      requestIntervalMs: aiInteger('AI_MIN_REQUEST_INTERVAL_MS', 3_000, 0, 30_000),
    },
  };
  const run = () => {
    try {
      const validatesSchema = responseSchemas.compile(schema);
      responseSchemas.removeSchema(schema);
      return runProviders(providers, request, { ...executionOptions, validatesSchema });
    } catch {
      return fallback('unavailable');
    }
  };
  const scope = providers.map(({ id, model, cacheScope }) => ({ id, model, cacheScope }));
  const key = createHash('sha256').update(JSON.stringify({
    userId, scope, request, quotaReason: executionOptions.quotaReason, includeModel: Boolean(options.includeModel),
  })).digest('hex');
  const retainResult = options.cache !== false && options.cacheResult !== false;
  const flightKey = retainResult ? key : key + ':transient';
  const now = Date.now();
  for (const [id, entry] of cache) {
    if (now - entry.createdAt >= CACHE_TTL_MS) cache.delete(id);
  }
  const cached = cache.get(key);
  if (retainResult && cached) return { ...cached.value, cached: true };

  if (options.cache === false && (options.dedupe !== true || userId == null)) return run();
  const pending = inFlight.get(flightKey);
  if (pending) return pending;
  const operation = run();
  inFlight.set(flightKey, operation);
  try {
    const result = await operation;
    if (retainResult && result.status === 'ai') {
      cache.set(key, { value: result, createdAt: Date.now() });
    }
    return result;
  } finally {
    inFlight.delete(flightKey);
  }
}

export function setGeminiClientForTests(client) {
  injectedGemini = client;
}

export function setAiProvidersForTests(providers) {
  injectedProviders = providers;
}

export function resetGeminiStateForTests() {
  injectedGemini = undefined;
  injectedProviders = undefined;
  attempts = [];
  cache.clear();
  inFlight.clear();
  cooldowns.clear();
}
