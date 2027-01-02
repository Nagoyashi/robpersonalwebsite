/**
 * mochi.ts — Mochi Games seen from the control center (ADR-018).
 *
 * Asks four functions of the games database and nothing else: no tables, no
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
export interface Person { id: string; username: string; joined: string; last: string | null; vip: boolean; xp: number; rounds: number; cookies: number; /** days played out of the last 30 */ days: number }
export interface People { total: number; people: Person[] }
/** One account: sums only, no names of friends or trips. */
export interface Profile extends Omit<Person, 'days'> {
  wins: number; devices: number; /** devices that get notifications */ calls: number; friends: number; trips: number;
  streak: { day: string; days: number } | null; days: { day: string; xp: number }[];
}
export const SORTS = { seen: 'last seen', new: 'newest', active: 'most active', vip: 'VIPs' } as const;
export type Sort = keyof typeof SORTS;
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
export const people = (search: string, skip: number, sort: Sort) => ask<People>('admin_people', { p_search: search, p_skip: skip, p_sort: sort });
export const isUser = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
/** Null for guests and deleted accounts too. */
export const person = (user: string) => ask<Profile>('admin_person', { p_user: user });
/** Answers with the user name, or null when nothing changed. */
export const setVip = (user: string, vip: boolean) => ask<string>('admin_set_vip', { p_user: user, p_vip: vip });

// How the pages write numbers and days -------------------------------------------------------------------------
export const count = (x: number) => x.toLocaleString('en-GB');
export const date = (day: string | null) =>
  day ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`)) : '—';
/** "today", "yesterday", "5 days ago", then the date. The games count days in Vienna time. */
export function ago(day: string | null): string {
  if (!day) return 'never';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date());
  const days = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : date(day);
}
