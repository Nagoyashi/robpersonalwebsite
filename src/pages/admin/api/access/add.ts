// Stores a new passkey (gated by the /admin middleware). The database writes the audit entry.
export const prerender = false;
import type { APIRoute } from 'astro';
import { addPasskey, siteOf } from '../../../../lib/ctrl/passkeys';

// Only to tell the entries apart in the list, nothing relies on it.
const device = (agent: string) => /iPhone|iPad|Android|Macintosh|Windows/.exec(agent)?.[0].replace('Macintosh', 'Mac') ?? 'device';

export const POST: APIRoute = async ({ url, request }) => {
  const site = siteOf(url), response = await request.json().catch(() => null);
  const ok = Boolean(site && response && (await addPasskey(site, response, device(request.headers.get('user-agent') ?? ''))));
  return new Response(null, { status: ok ? 204 : 400 });
};
