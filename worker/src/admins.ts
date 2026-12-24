import { accountCode } from '../../shared/account';
import { userOf } from './session';
import type { Env } from './env';
import { HttpError } from './http';

/** Whether this stored user is one of the admins the Worker's `ADMIN_USERS` names by code. */
export function isAdmin(env: Env, user: string | undefined): boolean {
  if (!user) return false;
  const codes = (env.ADMIN_USERS ?? '').split(',').map((code) => code.trim().toLowerCase());
  return codes.includes(accountCode(user));
}

/**
 * The admin making a request, checked before anything else an admin route does: 401 without
 * a valid session, 403 for anyone else.
 */
export async function adminOf(request: Request, env: Env): Promise<string> {
  const user = await userOf(request, env);
  if (!isAdmin(env, user)) throw new HttpError(403, 'Not allowed');
  return user;
}
