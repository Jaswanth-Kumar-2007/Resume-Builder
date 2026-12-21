import { clearSession } from '../../server/session.js';
import { json, methodNotAllowed, sameOrigin } from '../../server/http.js';

export default function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });
  clearSession(res);
  return json(res, 200, { ok: true });
}
