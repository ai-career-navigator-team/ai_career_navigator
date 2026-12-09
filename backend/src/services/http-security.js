import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';

export function trustedProxies(env = process.env) {
  const proxies = (env.TRUST_PROXY_CIDRS ?? '').split(',').map(value => value.trim()).filter(Boolean);
  for (const proxy of proxies) {
    const [address, length, extra] = proxy.split('/');
    const family = isIP(address);
    if (!family || extra !== undefined || (length !== undefined &&
        (!/^[1-9]\d{0,2}$/.test(length) || Number(length) > (family === 4 ? 32 : 128)))) {
      throw new Error('TRUST_PROXY_CIDRS must list individual proxy addresses or specific CIDR ranges.');
    }
  }
  return proxies.length ? proxies : false;
}

export function securityHeaders(production) {
  return (request, response, next) => {
    response.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (production) response.set('Strict-Transport-Security', 'max-age=31536000');
    if (production || !/^\/api-docs(?:\/|$)/.test(request.path)) {
      response.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    }
    next();
  };
}

export function requestLog(write = (entry) => console.info(JSON.stringify(entry))) {
  return (request, response, next) => {
    const id = randomUUID();
    const start = performance.now();
    response.set('X-Request-ID', id);
    response.once('finish', () => {
      write({ event: 'http_request', id, method: request.method, route: request.route?.path ?? null,
        status: response.statusCode, duration_ms: Math.round(performance.now() - start) });
    });
    next();
  };
}

export function apiRateLimit({ total = 600, writes = 120, guestStarts = 25, capacity = 20_000, now = Date.now } = {}) {
  const counters = new Map();
  let minute;
  return (request, response, next) => {
    if (request.method === 'OPTIONS' || request.path === '/api/health') return next();
    const time = now();
    const window = Math.floor(time / 60_000);
    if (minute !== window) {
      counters.clear();
      minute = window;
    }
    const ip = request.ip;
    let count = counters.get(ip);
    if (!count && counters.size < capacity) {
      count = { total: 0, writes: 0, guestStarts: 0 };
      counters.set(ip, count);
    }
    const write = !['GET', 'HEAD'].includes(request.method);
    const guestStart = request.method === 'POST' && !request.get('authorization') &&
      /^\/api\/(?:auth\/guest|(?:assessment|quiz)\/(?:start|evaluate))\/?$/i.test(request.path);
    if (!count || count.total >= total || (write && count.writes >= writes) || (guestStart && count.guestStarts >= guestStarts)) {
      response.set('Retry-After', String(Math.ceil(((window + 1) * 60_000 - time) / 1000)));
      return response.status(429).json({ error: 'Too many requests' });
    }
    count.total++;
    if (write) count.writes++;
    if (guestStart) count.guestStarts++;
    return next();
  };
}
