import { X509Certificate } from 'node:crypto';

export function databaseOptions(env = process.env) {
  const connectionString = env.DATABASE_URL;
  const options = { connectionString, connectionTimeoutMillis: 5000 };
  if (env.NODE_ENV !== 'production' && env.DATABASE_SSL_CA === undefined) return options;

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('A valid PostgreSQL DATABASE_URL is required.');
  }
  if (!['postgresql:', 'postgres:'].includes(url.protocol)) throw new Error('A valid PostgreSQL DATABASE_URL is required.');
  const hosts = url.searchParams.getAll('host');
  const hostname = hosts[0] ?? url.hostname;
  const local = hostname.startsWith('/') || ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
  if (hosts.length > 1 || url.searchParams.has('hostaddr')) throw new Error('Use a single PostgreSQL host in DATABASE_URL.');
  if (local && env.DATABASE_SSL_CA === undefined) return options;

  const modes = url.searchParams.getAll('sslmode');
  if (modes.length !== 1 || modes[0] !== 'verify-full' ||
      [...url.searchParams.keys()].some(key => (key.startsWith('ssl') && key !== 'sslmode') || key === 'uselibpqcompat')) {
    throw new Error('Production PostgreSQL requires sslmode=verify-full for remote connections. Use DATABASE_SSL_CA for a custom CA.');
  }
  if (env.DATABASE_SSL_CA === undefined) return options;

  const ca = env.DATABASE_SSL_CA.trim();
  try {
    new X509Certificate(ca);
  } catch {
    throw new Error('DATABASE_SSL_CA must contain a PEM certificate.');
  }
  url.searchParams.delete('sslmode');
  return { ...options, connectionString: url.href, ssl: { ca, rejectUnauthorized: true } };
}
