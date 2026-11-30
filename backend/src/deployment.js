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
      signingSecret === env.GROQ_API_KEY?.trim() || signingSecret === env.GEMINI_API_KEY?.trim()) {
    throw new Error('Production requires a dedicated AUTH_TOKEN_SECRET of at least 32 bytes.');
  }
  if (!env.GROQ_API_KEY?.trim() || !env.GEMINI_API_KEY?.trim()) {
    throw new Error('Production requires GROQ_API_KEY and GEMINI_API_KEY.');
  }
  if (env.AI_PRIMARY_PROVIDER?.trim() !== 'groq' || env.AI_SECONDARY_PROVIDER?.trim() !== 'gemini') {
    throw new Error('Production requires AI_PRIMARY_PROVIDER=groq and AI_SECONDARY_PROVIDER=gemini.');
  }
  if (env.AI_LOCAL_UNLIMITED?.trim() === 'true' || env.OPENROUTER_ALLOW_PAID_MODELS?.trim() === 'true') {
    throw new Error('Production requires local AI quota bypass and paid OpenRouter routing to be disabled.');
  }
  if (env.RUN_OPENROUTER_LIVE_TEST === '1' || env.RUN_ARK_LIVE_TEST === '1' ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('Production requires live smoke tests to be disabled and TLS verification to be enabled.');
  }
}
