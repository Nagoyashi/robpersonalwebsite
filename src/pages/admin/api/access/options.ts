// The challenge for adding a passkey (gated by the /admin middleware).
export const prerender = false;
import type { APIRoute } from 'astro';
import { addOptions, siteOf } from '../../../../lib/ctrl/passkeys';

export const POST: APIRoute = async ({ url, cookies }) => {
  const site = siteOf(url), options = site && (await addOptions(cookies, site));
  return options ? Response.json(options) : new Response(null, { status: 503 });
};
