import { z } from 'zod';
import { json, methodNotAllowed, readJson, sameOrigin } from '../../server/http.js';
import { getPrisma } from '../../server/prisma.js';
import { cleanResume, resumeTitle } from '../../server/resume.js';
import { sessionUserId } from '../../server/session.js';

const schema = z.object({
  title: z.string().trim().max(120).optional(),
  content: z.unknown(),
});

export default async function handler(req, res) {
  try {
    const userId = await sessionUserId(req);
    if (!userId) return json(res, 401, { error: 'Sign in to access this resume.' });
    const prisma = await getPrisma();
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id) return json(res, 400, { error: 'Resume ID is required.' });

    if (req.method === 'GET') {
      const resume = await prisma.resume.findFirst({
        where: { id, userId },
        select: { id: true, title: true, content: true, createdAt: true, updatedAt: true },
      });
      return resume ? json(res, 200, { resume }) : json(res, 404, { error: 'Resume not found.' });
    }
    if (req.method === 'DELETE') {
      if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });
      const deleted = await prisma.resume.deleteMany({ where: { id, userId } });
      return deleted.count ? json(res, 200, { ok: true }) : json(res, 404, { error: 'Resume not found.' });
    }
    if (req.method !== 'PATCH') return methodNotAllowed(res, ['GET', 'PATCH', 'DELETE']);
    if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });

    const parsed = schema.safeParse(await readJson(req));
    const content = parsed.success ? cleanResume(parsed.data.content) : null;
    if (!parsed.success || !content) return json(res, 400, { error: 'Provide a valid resume.' });
    const updated = await prisma.resume.updateMany({
      where: { id, userId },
      data: { title: resumeTitle(content, parsed.data.title), content },
    });
    if (!updated.count) return json(res, 404, { error: 'Resume not found.' });
    return json(res, 200, { ok: true });
  } catch (error) {
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    console.error('Resume request failed:', error);
    return json(res, 500, { error: 'Could not access or save this resume.' });
  }
}
