// Trades a signed challenge for a session.
export const prerender = false;
import type { APIRoute } from 'astro';
import { enterWithPasskey, siteOf } from '../../../../lib/ctrl/passkeys';

export const POST: APIRoute = async ({ url, cookies, request }) => {
  const site = siteOf(url), response = await request.json().catch(() => null);
  const ok = Boolean(site && response && (await enterWithPasskey(cookies, site, response)));
  return new Response(null, { status: ok ? 204 : 403 });
};
