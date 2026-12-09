export const OPENROUTER_DEFAULT_MODEL = 'nvidia/nemotron-3.5-super-vl:free';
export const OPENROUTER_FALLBACK_MODEL = 'baidu/ernie-5.5-flash-preview:free';
export const OPENCODE_DEFAULT_MODEL = 'deepseek-v4.1-flash';
export const OPENCODE_DEFAULT_BASE_URL = 'https://opencode.ai/inference/go/openai/v1';
export const OPENCODE_FREE_BASE_URL = 'https://opencode.ai/inference/openai/v1';
export const OPENCODE_FREE_MODELS = new Set(['deepseek-v4.1-flash-free', 'deepseek-v4-flash-free']);
export const RELAYROUTER_MODEL = 'deepseek-v4.1-flash';

export function localUnlimitedAi() {
  if (process.env.NODE_ENV !== 'development' || process.env.AI_LOCAL_UNLIMITED !== 'true') return false;
  try {
    const database = new URL(process.env.DATABASE_URL);
    const loopback = ['localhost', '127.0.0.1', '[::1]'];
    return ['postgres:', 'postgresql:'].includes(database.protocol) && loopback.includes(database.hostname) &&
      ['host', 'hostaddr'].every((name) => database.searchParams.getAll(name).every((value) => loopback.includes(value)));
  } catch {
    return false;
  }
}

export function aiInteger(name, fallback, min, max = Number.MAX_SAFE_INTEGER) {
  const raw = process.env[name]?.trim();
  const value = Number(raw);
  return /^\d+$/.test(raw ?? '') && Number.isSafeInteger(value) && value >= min && value <= max
    ? value
    : fallback;
}

export function openRouterModels() {
  return [...new Set([
    process.env.OPENROUTER_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL,
    process.env.OPENROUTER_FALLBACK_MODEL?.trim() || OPENROUTER_FALLBACK_MODEL,
  ])].filter((model) => model !== 'none');
}

function positivePriceSetting(name, env = process.env) {
  const raw = env[name]?.trim();
  return /^[1-9]\d{0,11}$/.test(raw ?? '') ? BigInt(raw) : undefined;
}

export function relayRouterSettings(env = process.env) {
  const baseUrl = env.AI_OPENAI_COMPATIBLE_BASE_URL?.trim();
  let endpoint;
  try {
    endpoint = new URL(baseUrl);
  } catch {
    throw new Error('AI_OPENAI_COMPATIBLE_BASE_URL must be the RelayRouter HTTPS API root.');
  }
  if (endpoint.protocol !== 'https:' || !/^https:\/\//i.test(baseUrl) || /[\s\\?#]/u.test(baseUrl) ||
      endpoint.username || endpoint.password || ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) ||
      /\/chat\/completions\/*$/.test(endpoint.pathname)) {
    throw new Error('AI_OPENAI_COMPATIBLE_BASE_URL must be the RelayRouter HTTPS API root without credentials, query or fragment.');
  }
  if (env.AI_OPENAI_COMPATIBLE_MODEL?.trim() !== RELAYROUTER_MODEL) {
    throw new Error(`AI_OPENAI_COMPATIBLE_MODEL must be ${RELAYROUTER_MODEL} for the production RelayRouter profile.`);
  }
  const apiKey = env.AI_OPENAI_COMPATIBLE_API_KEY?.trim();
  if (!apiKey || /\s/u.test(apiKey)) {
    throw new Error('The production RelayRouter profile requires a valid AI_OPENAI_COMPATIBLE_API_KEY.');
  }
  const budgetSettings = [
    'AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION',
    'AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION',
    'AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS',
  ];
  const configuredBudgetSettings = budgetSettings.filter((name) => env[name]?.trim());
  let pricing;
  if (configuredBudgetSettings.length === 0) {
    pricing = { inputRate: null, outputRate: null, limit: null, unlimited: true };
  } else {
    const inputRate = positivePriceSetting(budgetSettings[0], env);
    const outputRate = positivePriceSetting(budgetSettings[1], env);
    const limit = positivePriceSetting(budgetSettings[2], env);
    if (configuredBudgetSettings.length !== budgetSettings.length || !inputRate || !outputRate || !limit) {
      throw new Error('RelayRouter budget settings must either all be omitted or provide positive integer prices and a UTC daily spend limit via AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION, AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION and AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS.');
    }
    pricing = { inputRate, outputRate, limit };
  }
  return { baseUrl: endpoint.href, model: RELAYROUTER_MODEL, apiKey, pricing };
}

export function openRouterPricing(model) {
  if (typeof model !== 'string' || !/^[\w.-]+\/[\w.-]+(?::free)?$/.test(model)) return undefined;
  if (model.endsWith(':free')) return { inputRate: 0n, outputRate: 0n, limit: null };
  if (process.env.OPENROUTER_ALLOW_PAID_MODELS?.trim() !== 'true') return undefined;
  const inputRate = positivePriceSetting('OPENROUTER_MAX_INPUT_COST_MICROS_PER_MILLION');
  const outputRate = positivePriceSetting('OPENROUTER_MAX_OUTPUT_COST_MICROS_PER_MILLION');
  const limit = localUnlimitedAi() ? null : positivePriceSetting('OPENROUTER_DAILY_SPEND_LIMIT_MICROS');
  return inputRate && outputRate && limit !== undefined ? { inputRate, outputRate, limit } : undefined;
}

export function openRouterDailyLimit() {
  return aiInteger('OPENROUTER_DAILY_REQUEST_LIMIT', process.env.OPENROUTER_DAILY_REQUEST_LIMIT?.trim() ? 0 : 50, 0, 50);
}

export function opencodePricing(model = process.env.OPENCODE_MODEL?.trim() || OPENCODE_DEFAULT_MODEL) {
  if (OPENCODE_FREE_MODELS.has(model)) {
    if (process.env.OPENCODE_ALLOW_FREE_MODELS?.trim() !== 'true') return undefined;
    return { inputRate: 0n, outputRate: 0n, limit: null, free: true };
  }
  if (process.env.OPENCODE_ALLOW_PAID_MODELS?.trim() !== 'true') return undefined;
  const inputRate = positivePriceSetting('OPENCODE_MAX_INPUT_COST_MICROS_PER_MILLION');
  const outputRate = positivePriceSetting('OPENCODE_MAX_OUTPUT_COST_MICROS_PER_MILLION');
  const limit = localUnlimitedAi() ? null : positivePriceSetting('OPENCODE_DAILY_SPEND_LIMIT_MICROS');
  return inputRate && outputRate && limit !== undefined ? { inputRate, outputRate, limit } : undefined;
}

export function opencodeDailyLimit() {
  return aiInteger('OPENCODE_DAILY_REQUEST_LIMIT', 100, 0, 1000);
}
