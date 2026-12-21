import { json } from './http.js';

export function authError(res, error, fallback) {
  if (error?.message === 'SESSION_SECRET must contain at least 32 characters.') {
    return json(res, 503, { error: 'Session signing is not configured correctly in Vercel.' });
  }
  if (error?.message === 'DATABASE_URL must be configured.') {
    return json(res, 503, { error: 'DATABASE_URL is missing from this Vercel environment.' });
  }

  const code = error?.code || error?.cause?.code;
  if (code === 'P1000' || code === '28P01') {
    return json(res, 503, { error: 'The database rejected its connection credentials. Check DATABASE_URL in Vercel.' });
  }
  if (['P1001', 'P1002', 'P1017', 'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT'].includes(code)) {
    return json(res, 503, { error: 'The database is unreachable from this deployment. Check DATABASE_URL connectivity.' });
  }
  if (['ERR_MODULE_NOT_FOUND', 'ERR_UNKNOWN_FILE_EXTENSION', 'ERR_PACKAGE_PATH_NOT_EXPORTED'].includes(code)) {
    return json(res, 503, { error: 'The Prisma client is missing in this deployment. Redeploy after Prisma generation.' });
  }

  console.error('Authentication request failed:', error);
  return json(res, 500, { error: fallback });
}
