/**
 * auth.ts — control-center sessions (ADR-018, ADR-020).
 *
 * One operator, no passwords: a one-time link opens a session, and from then on
 * a passkey does (passkeys.ts). Links are made with direct SQL access to the
 * control-center database (see DEPLOY.md), which this code cannot do. Only
 * hashes of tokens leave this file towards the database.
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
export const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const sessionOf = (cookies: AstroCookies): string | null => {
  const token = cookies.get(COOKIE)?.value ?? '';
  return TOKEN.test(token) ? hash(token) : null;
};

/** Opens a session if `grant` agrees to store its hash, and only then sets the cookie. */
export async function openSession(cookies: AstroCookies, grant: (sessionHash: string) => Promise<boolean>): Promise<boolean> {
  const token = randomBytes(32).toString('hex');
  if (!(await grant(hash(token)))) return false;
  cookies.set(COOKIE, token, { ...SCOPE, maxAge: WEEK });
  return true;
}

/** Trades a one-time link for a session. False when it is used up, too old or made up. */
export async function enter(cookies: AstroCookies, link: unknown): Promise<boolean> {
  const c = db();
  if (!c || typeof link !== 'string' || !TOKEN.test(link)) return false;
  return openSession(cookies, async (session) => {
    const { data, error } = await c.rpc('admin_enter', { p_link: hash(link), p_session: session });
    return !error && data === true;
  });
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

export interface Access {
  /** open sessions besides this one */
  others: number;
  passkeys: { id: string; rp: string; label: string; created_at: string; used_at: string | null }[];
  log: { action: string; target: string | null; created_at: string }[];
}
/** Who can get in right now. Null when the database does not answer. */
export async function access(cookies: AstroCookies): Promise<Access | null> {
  const c = db(), session = sessionOf(cookies);
  if (!c || !session) return null;
  const { data, error } = await c.rpc('admin_access', { p_session: session });
  return error ? null : (data as Access);
}

/** Ends every session but this one. */
export async function leaveOthers(cookies: AstroCookies): Promise<boolean> {
  const c = db(), session = sessionOf(cookies);
  return Boolean(c && session && !(await c.rpc('admin_leave_others', { p_session: session })).error);
}
