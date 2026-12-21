import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { authError } from '../../server/authError.js';
import { getPrisma } from '../../server/prisma.js';
import { clearSession, sessionUserId } from '../../server/session.js';
import { json, methodNotAllowed, readJson, sameOrigin } from '../../server/http.js';

const updateSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  email: z.string().trim().email().max(254).optional(),
  password: z.string().min(12).max(72).optional(),
  confirmPassword: z.string().min(12).max(72).optional(),
}).superRefine((value, context) => {
  if (!value.email && !value.password) {
    context.addIssue({ code: 'custom', message: 'Enter a new email address or password.' });
  }
  if (Boolean(value.password) !== Boolean(value.confirmPassword)) {
    context.addIssue({ code: 'custom', message: 'Confirm your new password.' });
  } else if (value.password && value.password !== value.confirmPassword) {
    context.addIssue({ code: 'custom', message: 'Passwords do not match.' });
  }
});

const deleteSchema = z.object({
  currentPassword: z.string().min(1).max(72),
});

export default async function handler(req, res) {
  if (!['PATCH', 'DELETE'].includes(req.method)) return methodNotAllowed(res, ['PATCH', 'DELETE']);
  if (!sameOrigin(req)) return json(res, 403, { error: 'Request origin could not be verified.' });

  try {
    const userId = await sessionUserId(req);
    if (!userId) return json(res, 401, { error: 'Sign in to manage your account.' });

    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, passwordHash: true },
    });
    if (!user) {
      clearSession(res);
      return json(res, 401, { error: 'Sign in to manage your account.' });
    }

    const body = await readJson(req);
    if (req.method === 'PATCH') {
      const parsed = updateSchema.safeParse(body);
      if (!parsed.success) return json(res, 400, { error: parsed.error.issues[0]?.message || 'Check your account details.' });

      const { currentPassword, password, confirmPassword } = parsed.data;
      if (Buffer.byteLength(currentPassword, 'utf8') > 72 || (password && Buffer.byteLength(password, 'utf8') > 72)) {
        return json(res, 400, { error: 'Passwords must be 72 bytes or fewer.' });
      }
      if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
        return json(res, 401, { error: 'Current password is incorrect.' });
      }

      const changes = {};
      if (parsed.data.email) changes.email = parsed.data.email.toLowerCase();
      if (password) {
        if (password !== confirmPassword) return json(res, 400, { error: 'Passwords do not match.' });
        changes.passwordHash = await bcrypt.hash(password, 12);
      }
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: changes,
        select: { id: true, name: true, email: true },
      });
      return json(res, 200, { user: updatedUser });
    }

    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) return json(res, 400, { error: 'Enter your current password to delete the account.' });
    if (Buffer.byteLength(parsed.data.currentPassword, 'utf8') > 72
      || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
      return json(res, 401, { error: 'Current password is incorrect.' });
    }

    await prisma.user.delete({ where: { id: userId } });
    clearSession(res);
    return json(res, 200, { ok: true });
  } catch (error) {
    if (error?.code === 'P2002') return json(res, 409, { error: 'An account with this email already exists.' });
    if (error?.statusCode) return json(res, error.statusCode, { error: error.message });
    return authError(res, error, 'Could not update your account. Please try again.');
  }
}
