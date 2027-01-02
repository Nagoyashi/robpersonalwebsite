// Takes access away: one passkey with its sessions, or every other session (gated by the /admin middleware).
// Plain forms, so it works without JS. The database writes the audit entries.
export const prerender = false;
import type { APIRoute } from 'astro';
import { leaveOthers } from '../../../../lib/ctrl/auth';
import { removePasskey } from '../../../../lib/ctrl/passkeys';

export const POST: APIRoute = async ({ cookies, request, redirect }) => {
  const form = await request.formData().catch(() => null), id = form?.get('passkey');
  const ok = typeof id === 'string' ? await removePasskey(id) : form?.get('others') === 'yes' ? await leaveOthers(cookies) : false;
  return redirect(`/admin/access?done=${ok ? 'yes' : 'failed'}`, 303);
};
