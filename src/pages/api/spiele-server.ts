/**
 * /api/spiele-server — wakes the game server of the travel games (ADR-017).
 *
 * Free Supabase projects pause after about a week without use. The app offers a
 * button for that case, which posts here. Open on purpose: all a caller can do is
 * start one fixed, sleeping project, and starting it twice changes nothing.
 * SPIELE_WAKE_TOKEN is a Supabase token limited to that project and to
 * "Project settings"; it never leaves the server.
 */
export const prerender = false;
import type { APIRoute } from 'astro';

const TOKEN = import.meta.env.SPIELE_WAKE_TOKEN || process.env.SPIELE_WAKE_TOKEN || '';
const PROJECT = 'https://api.supabase.com/v1/projects/ctorfhlpczjyydvinvqm';
const reply = (state: string, status = 200) =>
  new Response(JSON.stringify({ state }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const ask = (path: string, method: string) =>
  fetch(PROJECT + path, { method, headers: { authorization: `Bearer ${TOKEN}` }, signal: AbortSignal.timeout(15_000) });

export const POST: APIRoute = async () => {
  if (!TOKEN) return reply('unavailable', 503);
  try {
    const r = await ask('', 'GET');
    if (!r.ok) return reply('unavailable', 502);
    const { status } = (await r.json()) as { status?: string };
    if (status === 'ACTIVE_HEALTHY') return reply('awake');
    if (status !== 'INACTIVE') return reply('waking');
    return (await ask('/restore', 'POST')).ok ? reply('waking') : reply('unavailable', 502);
  } catch {
    return reply('unavailable', 502);
  }
};
