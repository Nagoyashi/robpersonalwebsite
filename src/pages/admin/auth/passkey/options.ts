// The challenge for signing in with a passkey. Open, like the locked page itself.
export const prerender = false;
import type { APIRoute } from 'astro';
import { enterOptions, siteOf } from '../../../../lib/ctrl/passkeys';

export const POST: APIRoute = async ({ url }) => {
  const site = siteOf(url), options = site && (await enterOptions(site));
  return options ? Response.json(options) : new Response(null, { status: 503 });
};
