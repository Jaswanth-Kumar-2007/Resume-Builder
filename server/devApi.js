import { json } from './http.js';

const routes = new Map([
  ['/api/ai', '/api/ai.js'],
  ['/api/auth/account', '/api/auth/account.js'],
  ['/api/auth/login', '/api/auth/login.js'],
  ['/api/auth/logout', '/api/auth/logout.js'],
  ['/api/auth/me', '/api/auth/me.js'],
  ['/api/auth/register', '/api/auth/register.js'],
  ['/api/jobs', '/api/jobs.js'],
  ['/api/jobs/chat', '/api/jobs/chat.js'],
  ['/api/resumes', '/api/resumes.js'],
]);

async function parseBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) {
      req.resume();
      const error = new Error('Request is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must be valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

export function createDevApiMiddleware(vite) {
  return async (req, res, next) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return next();

    let modulePath = routes.get(url.pathname);
    const resumeMatch = url.pathname.match(/^\/api\/resume\/([^/]+)$/);
    if (resumeMatch) {
      modulePath = '/api/resume/[id].js';
      try {
        req.query = { id: decodeURIComponent(resumeMatch[1]) };
      } catch {
        return json(res, 400, { error: 'Resume ID is invalid.' });
      }
    } else {
      req.query = Object.fromEntries(url.searchParams);
    }
    if (!modulePath) return json(res, 404, { error: 'API route not found.' });

    if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
      try {
        req.body = await parseBody(req);
      } catch (error) {
        return json(res, error.statusCode || 400, { error: error.message });
      }
    }

    try {
      const { default: handler } = await vite.ssrLoadModule(modulePath);
      await handler(req, res);
    } catch (error) {
      console.error('Local API request failed:', error);
      if (!res.writableEnded) json(res, 500, { error: 'The local API request failed.' });
    }
  };
}
