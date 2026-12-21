import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { json, methodNotAllowed, readJson, sameOrigin } from '../../server/http.js';
import { authError } from '../../server/authError.js';
import { getPrisma } from '../../server/prisma.js';
import { assertSessionConfig, setSession } from '../../server/session.js';

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });

  try {
    const parsed = schema.safeParse(await readJson(req));
    if (!parsed.success) return json(res, 400, { error: 'Enter a valid email and password.' });
    if (Buffer.byteLength(parsed.data.password, 'utf8') > 72) return json(res, 401, { error: 'Invalid email or password.' });

    assertSessionConfig();
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, name: true, email: true, passwordHash: true },
    });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return json(res, 401, { error: 'Invalid email or password.' });
    }

    await setSession(res, user.id);
    return json(res, 200, { user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    return authError(res, error, 'Could not sign in. Please try again.');
  }
}
