import { X509Certificate } from 'node:crypto';

export function databaseOptions(env = process.env) {
  const connectionString = env.DATABASE_URL;
  if (env.DATABASE_SSL_CA === undefined) return { connectionString };

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_SSL_CA requires a valid PostgreSQL DATABASE_URL.');
  }
  const modes = url.searchParams.getAll('sslmode');
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || modes.length !== 1 || modes[0] !== 'verify-full' ||
      [...url.searchParams.keys()].some(key => (key.startsWith('ssl') && key !== 'sslmode') || key === 'uselibpqcompat')) {
    throw new Error('DATABASE_SSL_CA requires sslmode=verify-full without other PostgreSQL TLS URL options.');
  }

  const ca = env.DATABASE_SSL_CA.trim();
  try {
    new X509Certificate(ca);
  } catch {
    throw new Error('DATABASE_SSL_CA must contain a PEM certificate.');
  }
  // pg replaces an explicit ssl object when the URI contains sslmode.
  url.searchParams.delete('sslmode');
  return { connectionString: url.href, ssl: { ca, rejectUnauthorized: true } };
}

function connectionFailure(code) {
  switch (code) {
    case 'ENOENT':
    case 'EACCES':
      return 'TLS file unavailable. Check DATABASE_URL certificate paths or use DATABASE_SSL_CA.';
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return 'Database hostname could not be resolved.';
    case '28P01':
    case '28000':
      return 'PostgreSQL rejected authentication. Check the pooler user and credentials.';
    case '3D000':
      return 'PostgreSQL database name was rejected.';
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
    case 'CERT_HAS_EXPIRED':
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
    case 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY':
      return 'Database TLS certificate verification failed. Check the pooler hostname and CA.';
    case 'ECONNREFUSED':
    case 'ECONNRESET':
    case 'ETIMEDOUT':
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
      return 'Database connection failed. Check the session pooler host, port and networking.';
    default:
      return 'Database readiness query failed. Check connectivity, TLS and database permissions.';
  }
}

export async function verifyProductionDatabase(database) {
  let ready;
  try {
    const { rows } = await database.query(
      "SELECT to_regclass('groq_token_reservations') IS NOT NULL AND to_regclass('ai_provider_daily_requests') IS NOT NULL AS ready",
    );
    ready = rows[0]?.ready;
  } catch (error) {
    throw new Error(connectionFailure(error?.code));
  }
  if (!ready) {
    throw new Error('Database connection succeeded, but tables from migrations 027 and 028 are not visible to the application role.');
  }
}
