import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { json, methodNotAllowed, readJson, sameOrigin } from '../../server/http.js';
import { authError } from '../../server/authError.js';
import { getPrisma } from '../../server/prisma.js';
import { clientIp, createRateLimiter } from '../../server/rateLimit.js';
import { assertSessionConfig, setSession } from '../../server/session.js';

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
});

const limited = createRateLimiter({ windowMs: 15 * 60_000, max: 10 });
// Valid bcrypt hash used so unknown emails cost the same as wrong passwords.
const DUMMY_HASH = '$2b$12$dNcco6/OOJWFhGViFezc6u1ficWU6MH6ntPifvIco6zsUFutrhk7K';

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });

  try {
    const parsed = schema.safeParse(await readJson(req));
    if (!parsed.success) return json(res, 400, { error: 'Enter a valid email and password.' });
    if (Buffer.byteLength(parsed.data.password, 'utf8') > 72) return json(res, 401, { error: 'Invalid email or password.' });

    if (limited(`${clientIp(req)}|${parsed.data.email.toLowerCase()}`)) {
      return json(res, 429, { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
    }
    assertSessionConfig();
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true, name: true, email: true, passwordHash: true },
    });
    const passwordOk = await bcrypt.compare(parsed.data.password, user?.passwordHash || DUMMY_HASH);
    if (!user || !passwordOk) {
      return json(res, 401, { error: 'Invalid email or password.' });
    }

    await setSession(res, user.id);
    return json(res, 200, { user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    return authError(res, error, 'Could not sign in. Please try again.');
  }
}
