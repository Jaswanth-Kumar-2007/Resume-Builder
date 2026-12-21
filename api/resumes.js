import { z } from 'zod';
import { json, methodNotAllowed, readJson, sameOrigin } from '../server/http.js';
import { getPrisma } from '../server/prisma.js';
import { cleanResume, resumeTitle } from '../server/resume.js';
import { sessionUserId } from '../server/session.js';

const schema = z.object({
  title: z.string().trim().max(120).optional(),
  content: z.unknown(),
});

export default async function handler(req, res) {
  try {
    const userId = await sessionUserId(req);
    if (!userId) return json(res, 401, { error: 'Sign in to access your resumes.' });
    const prisma = await getPrisma();

    if (req.method === 'GET') {
      const resumes = await prisma.resume.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, title: true, createdAt: true, updatedAt: true },
      });
      return json(res, 200, { resumes });
    }
    if (req.method !== 'POST') return methodNotAllowed(res, ['GET', 'POST']);
    if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });

    const parsed = schema.safeParse(await readJson(req));
    const content = parsed.success ? cleanResume(parsed.data.content) : null;
    if (!parsed.success || !content) return json(res, 400, { error: 'Provide a valid resume.' });
    const resume = await prisma.resume.create({
      data: { userId, title: resumeTitle(content, parsed.data.title), content },
      select: { id: true, title: true, content: true, createdAt: true, updatedAt: true },
    });
    return json(res, 201, { resume });
  } catch (error) {
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    console.error('Resume collection request failed:', error);
    return json(res, 500, { error: 'Could not load or create resumes.' });
  }
}
