import { json, methodNotAllowed } from '../../server/http.js';
import { getPrisma } from '../../server/prisma.js';
import { sessionUserId } from '../../server/session.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);
  try {
    const userId = await sessionUserId(req);
    if (!userId) return json(res, 401, { error: 'Not signed in.' });
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!user) return json(res, 401, { error: 'Not signed in.' });
    return json(res, 200, { user });
  } catch (error) {
    console.error('Session lookup failed:', error);
    return json(res, 500, { error: 'Could not check the current session.' });
  }
}
