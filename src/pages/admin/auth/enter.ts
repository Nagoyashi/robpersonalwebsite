// Trades the one-time link for a session. POST only: a chat app that previews
// links must not be able to use one up. Astro refuses forms from other sites.
export const prerender = false;
import type { APIRoute } from 'astro';
import { enter } from '../../../lib/ctrl/auth';

export const POST: APIRoute = async ({ cookies, request, redirect }) => {
  const form = await request.formData().catch(() => null);
  return redirect((await enter(cookies, form?.get('link'))) ? '/admin/mochi' : '/admin/login?error=used', 303);
};
