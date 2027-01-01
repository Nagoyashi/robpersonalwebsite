/**
 * /api/spiele-relay/* — passes calls of Mochi Games on to its game server (ADR-019).
 *
 * Some networks cut the line to supabase.co. The app then runs under the vercel.app
 * address of this site and sends its calls here instead. Adds no rights: the caller
 * brings the same public key and sign-in as on the direct way. Only the calls the
 * app makes get through, and only the three headers they need. Cookies stay here,
 * because `/admin` shares this origin.
 */
export const prerender = false;
import type { APIRoute } from 'astro';

const SERVER = 'https://ctorfhlpczjyydvinvqm.supabase.co';
const HERE = '/api/spiele-relay';
const CALLS = /^\/(?:auth\/v1\/(?:token|logout)|functions\/v1\/api|rest\/v1\/(?:rpc\/)?[a-z_]+)$/;
const PASSED = ['apikey', 'authorization', 'content-type'];
const MOST_BYTES = 200_000;

const refuse = (status: number) => new Response(JSON.stringify({ error: 'server' }), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const pass: APIRoute = async ({ request, url }) => {
  const path = url.pathname.slice(HERE.length);
  if (!CALLS.test(path)) return refuse(404);
  const headers = new Headers();
  for (const name of PASSED) { const value = request.headers.get(name); if (value) headers.set(name, value); }
  try {
    const body = request.method === 'POST' ? await request.arrayBuffer() : undefined;
    if (body && body.byteLength > MOST_BYTES) return refuse(413);
    const r = await fetch(SERVER + path + url.search, { method: request.method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(14_000) });
    const empty = r.status === 204 || r.status === 304;
    return new Response(empty ? null : await r.arrayBuffer(), { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' } });
  } catch {
    // The app reads 503 as "the server does not answer".
    return refuse(503);
  }
};
export const GET = pass;
export const POST = pass;
