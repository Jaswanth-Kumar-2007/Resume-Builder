import { json, methodNotAllowed } from '../server/http.js';
import { searchJobs } from '../server/jobs.js';
import { sessionUserId } from '../server/session.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  try {
    const userId = await sessionUserId(req);
    if (!userId) return json(res, 401, { error: 'Sign in to search jobs.' });

    const { jobs, warnings } = await searchJobs({
      query: typeof req.query.query === 'string' ? req.query.query : '',
      location: typeof req.query.location === 'string' ? req.query.location : '',
    });
    return json(res, 200, { jobs, warnings });
  } catch (error) {
    console.error('Job search failed:', error);
    return json(res, 502, { error: error.message || 'Job search is temporarily unavailable.' });
  }
}
