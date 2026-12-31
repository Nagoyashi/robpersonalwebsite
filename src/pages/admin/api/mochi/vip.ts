// Makes somebody a VIP or takes it back (gated by the /admin middleware). A plain form, so it works without JS.
export const prerender = false;
import type { APIRoute } from 'astro';
import { audit } from '../../../../lib/ctrl/db';
import { setVip } from '../../../../lib/ctrl/mochi';

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const form = await request.formData().catch(() => null);
  const user = String(form?.get('user') ?? ''), vip = form?.get('vip') === 'yes', q = String(form?.get('q') ?? '').slice(0, 16);
  const name = /^[0-9a-f-]{36}$/.test(user) ? await setVip(user, vip) : null;
  if (name) await audit(locals.operator ?? '', vip ? 'mochi.vip.on' : 'mochi.vip.off', name);
  const back = new URLSearchParams({ ...(q && { q }), ...(name ? { done: vip ? 'on' : 'off', who: name } : { done: 'failed' }) });
  return redirect(`/admin/mochi?${back}#people`, 303);
};
