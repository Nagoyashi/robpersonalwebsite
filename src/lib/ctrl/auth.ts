/**
 * auth.ts — control-center authentication (ADR-018).
 *
 * One operator, no passwords, no sign-in button: a one-time link opens a
 * session, and the page itself only offers signing out. Links are made with
 * direct SQL access to the control-center database (see DEPLOY.md), which this
 * code cannot do. Only hashes leave this file towards the database.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { db } from './db';

/** The only role there is. Also the actor in the audit log. */
export const SUPERADMIN = 'superadmin';

const COOKIE = '__Secure-ctrl';
/** Limited to /admin, so public pages never carry it. Lax, or a link from a chat would arrive signed out. */
const SCOPE = { path: '/admin', httpOnly: true, secure: true, sameSite: 'lax' } as const;
const WEEK = 7 * 86_400; // as long as the session in the database

const TOKEN = /^[0-9a-f]{64}$/;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const sessionOf = (cookies: AstroCookies): string | null => {
  const token = cookies.get(COOKIE)?.value ?? '';
  return TOKEN.test(token) ? hash(token) : null;
};

/** Trades a one-time link for a session. False when it is used up, too old or made up. */
export async function enter(cookies: AstroCookies, link: unknown): Promise<boolean> {
  const c = db();
  if (!c || typeof link !== 'string' || !TOKEN.test(link)) return false;
  const token = randomBytes(32).toString('hex');
  const { data, error } = await c.rpc('admin_enter', { p_link: hash(link), p_session: hash(token) });
  if (error || data !== true) return false;
  cookies.set(COOKIE, token, { ...SCOPE, maxAge: WEEK });
  return true;
}

/** Whether this request belongs to the operator. Fails closed. */
export async function isSignedIn(cookies: AstroCookies): Promise<boolean> {
  const c = db(), session = sessionOf(cookies);
  if (!c || !session) return false;
  const { data, error } = await c.rpc('admin_session', { p_session: session });
  return !error && data === true;
}

export async function leave(cookies: AstroCookies): Promise<void> {
  const c = db(), session = sessionOf(cookies);
  if (c && session) await c.rpc('admin_leave', { p_session: session });
  cookies.delete(COOKIE, SCOPE);
}
