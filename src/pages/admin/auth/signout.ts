// End the session and lock the area again.
export const prerender = false;
import type { APIRoute } from 'astro';
import { leave } from '../../../lib/ctrl/auth';

export const POST: APIRoute = async ({ cookies, redirect }) => {
  await leave(cookies);
  return redirect('/admin/login', 303);
};
