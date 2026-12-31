/**
 * middleware.ts — gate the private plane (ADR-018).
 *
 * Runs for on-demand routes at request time. Only /admin is guarded; the public
 * static plane passes straight through (and prerenders unaffected at build). The
 * locked page + auth routes are open so there's no redirect loop. Fails closed:
 * any request without a valid session is bounced to the locked page.
 */
import { defineMiddleware } from 'astro:middleware';

const isOpen = (path: string) => /^\/admin\/(login\/?$|auth\/)/.test(path);

export const onRequest = defineMiddleware(async (context, next) => {
  const path = context.url.pathname;
  if (!path.startsWith('/admin')) return next();

  if (!isOpen(path)) {
    // Load the database client only for guarded /admin requests — never during
    // public-page prerender.
    const { isSignedIn, SUPERADMIN } = await import('./lib/ctrl/auth');
    if (!(await isSignedIn(context.cookies))) return context.redirect('/admin/login');
    // Hand the operator identity down to API routes for the audit trail (#27).
    context.locals.operator = SUPERADMIN;
  }
  const response = await next();
  response.headers.set('cache-control', 'private, no-store');
  return response;
});
