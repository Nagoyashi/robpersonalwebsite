/**
 * mochi.ts — Mochi Games seen from the control center (ADR-018).
 *
 * Asks three functions of the games database and nothing else: no tables, no
 * service-role key. The key for them is made in the control-center database,
 * lives in its vault and is only read here, on the server.
 */
import { db } from './db';

// Both are public by design, the app carries them too.
const URL = process.env.MOCHI_URL || 'https://ctorfhlpczjyydvinvqm.supabase.co';
const PUBLISHABLE = process.env.MOCHI_KEY || 'sb_publishable_O_pFebd_XBQPHfdEYXDf3w_zgYS5KvV';

export interface Day { day: string; joined: number; /** null before anybody counted */ active: number | null }
export interface Overview {
  accounts: number; joined7: number; joined30: number;
  active1: number; active7: number; active30: number;
  /** accounts older than a week, and how many of them played within the last one */
  older: number; stayed: number;
  vips: number; guests: number; trips: number; tables: number; friends: number; rounds: number;
  /** accounts that existed before the first of `days` */
  before: number; days: Day[];
  games: { game: string; online: number; phone: number }[]; games_since: string | null; active_since: string | null;
}
export interface Person { id: string; username: string; joined: string; last: string | null; vip: boolean; xp: number; rounds: number; cookies: number }
export interface People { total: number; people: Person[] }
export const PAGE = 50; // as many as admin_people answers

let key: string | null = null;
async function secret(): Promise<string | null> {
  if (!key) key = ((await db()?.rpc('service_key', { p_name: 'mochi' }))?.data as string | null) ?? null;
  return key;
}
/** Null when the games database sleeps, refuses or is not set up. The page says so instead of showing zeros. */
async function ask<T>(name: string, body: object): Promise<T | null> {
  try {
    const mine = await secret();
    if (!mine) return null;
    const r = await fetch(`${URL}/rest/v1/rpc/${name}`, {
      method: 'POST', signal: AbortSignal.timeout(10_000), body: JSON.stringify(body),
      headers: { apikey: PUBLISHABLE, 'x-admin-key': mine, 'content-type': 'application/json' },
    });
    if (r.status === 401 || r.status === 403) key = null; // changed meanwhile, read it again next time
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export const overview = (days: number) => ask<Overview>('admin_overview', { p_days: days });
export const people = (search: string, skip: number) => ask<People>('admin_people', { p_search: search, p_skip: skip });
/** Answers with the user name, or null when nothing changed. */
export const setVip = (user: string, vip: boolean) => ask<string>('admin_set_vip', { p_user: user, p_vip: vip });
