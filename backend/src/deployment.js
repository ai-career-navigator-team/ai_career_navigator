import { relayRouterSettings } from './services/ai-config.js';

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseOrigin(value) {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && (value === url.origin || value === url.origin + '/')) {
      return url;
    }
  } catch {
    // Invalid origins are rejected by the caller.
  }
}

export function corsOptions(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const allowed = new Set();
  for (const entry of (env.CORS_ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim()).filter(Boolean)) {
    const url = parseOrigin(entry);
    if (!url || (production && (url.protocol !== 'https:' || localHosts.has(url.hostname)))) {
      throw new Error('CORS_ALLOWED_ORIGINS must contain exact origins. Production requires non-loopback HTTPS origins.');
    }
    allowed.add(url.origin);
  }
  return {
    credentials: true,
    origin(origin, callback) {
      const url = origin && parseOrigin(origin);
      callback(null, Boolean(url && (allowed.has(url.origin) || (!production && localHosts.has(url.hostname)))));
    },
  };
}

export function validateProductionEnvironment(env = process.env) {
  if (env.NODE_ENV !== 'production') return;

  let database;
  try {
    database = new URL(env.DATABASE_URL);
  } catch {
    throw new Error('Production requires a PostgreSQL DATABASE_URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(database.protocol) || database.pathname.length < 2) {
    throw new Error('Production requires a PostgreSQL DATABASE_URL.');
  }
  const signingSecret = env.AUTH_TOKEN_SECRET?.trim() ?? '';
  if (Buffer.byteLength(signingSecret) < 32 || signingSecret.startsWith('test-only-') ||
      [env.GROQ_API_KEY, env.GEMINI_API_KEY, env.AI_OPENAI_COMPATIBLE_API_KEY].some((key) => signingSecret === key?.trim())) {
    throw new Error('Production requires a dedicated AUTH_TOKEN_SECRET of at least 32 bytes.');
  }
  const primary = env.AI_PRIMARY_PROVIDER?.trim();
  const secondary = env.AI_SECONDARY_PROVIDER?.trim();
  if (!env.GROQ_API_KEY?.trim()) throw new Error('Production requires GROQ_API_KEY.');
  if (primary === 'openai-compatible' && secondary === 'groq') {
    relayRouterSettings(env);
  } else if (primary === 'groq' && secondary === 'gemini') {
    if (!env.GEMINI_API_KEY?.trim()) throw new Error('The Groq/Gemini profile requires GEMINI_API_KEY.');
  } else {
    throw new Error('Production requires AI_PRIMARY_PROVIDER=openai-compatible and AI_SECONDARY_PROVIDER=groq, or the Groq/Gemini profile.');
  }
  if (env.AI_LOCAL_UNLIMITED?.trim() === 'true' || env.OPENROUTER_ALLOW_PAID_MODELS?.trim() === 'true') {
    throw new Error('Production requires local AI quota bypass and paid OpenRouter routing to be disabled.');
  }
  if (env.RUN_OPENROUTER_LIVE_TEST === '1' || env.RUN_ARK_LIVE_TEST === '1' ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('Production requires live smoke tests to be disabled and TLS verification to be enabled.');
  }
}
