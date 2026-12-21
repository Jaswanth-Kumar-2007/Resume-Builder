import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { json, methodNotAllowed, readJson, sameOrigin } from '../../server/http.js';
import { authError } from '../../server/authError.js';
import { getPrisma } from '../../server/prisma.js';
import { assertSessionConfig, setSession } from '../../server/session.js';

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(72),
  confirmPassword: z.string().min(12).max(72),
}).refine((value) => value.password === value.confirmPassword, {
  message: 'Passwords do not match.',
  path: ['confirmPassword'],
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });

  try {
    const parsed = schema.safeParse(await readJson(req));
    if (!parsed.success) return json(res, 400, { error: parsed.error.issues[0]?.message || 'Check the registration details.' });
    assertSessionConfig();
    const { name, password } = parsed.data;
    const email = parsed.data.email.toLowerCase();
    if (Buffer.byteLength(password, 'utf8') > 72) return json(res, 400, { error: 'Password must be 72 bytes or fewer.' });

    const passwordHash = await bcrypt.hash(password, 12);
    const prisma = await getPrisma();
    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true, name: true, email: true },
    });
    await setSession(res, user.id);
    return json(res, 201, { user });
  } catch (error) {
    if (error?.code === 'P2002') return json(res, 409, { error: 'An account with this email already exists.' });
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    return authError(res, error, 'Could not create the account. Please try again.');
  }
}
