// Makes somebody a VIP or takes it back (gated by the /admin middleware). A plain form, so it works without JS.
export const prerender = false;
import type { APIRoute } from 'astro';
import { audit } from '../../../../lib/ctrl/db';
import { isUser, setVip } from '../../../../lib/ctrl/mochi';

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const form = await request.formData().catch(() => null);
  const user = form?.get('user'), vip = form?.get('vip') === 'yes';
  if (!isUser(user)) return redirect('/admin/mochi/users', 303);
  const name = await setVip(user, vip);
  if (name) await audit(locals.operator ?? '', vip ? 'mochi.vip.on' : 'mochi.vip.off', name);
  return redirect(`/admin/mochi/users/${user}?done=${name ? (vip ? 'on' : 'off') : 'failed'}`, 303);
};
