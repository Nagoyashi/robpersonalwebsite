# DEPLOY.md — deploy runbook

**Target:** **Vercel**, deploying the Astro app via the `@astrojs/vercel`
adapter. Public pages are prerendered to static HTML; the private `/admin`
plane and `/api/*` routes run server-side on Vercel (added in later v0.3.0
issues). See [DECISIONS.md](DECISIONS.md) ADR-009/010. **Supersedes the GitHub
Pages flow** (ADR-002/008 — retired).

## One-time setup (owner only)

1. **Create the Vercel project.** Vercel → **Add New → Project → Import** the
   `Nagoyashi/robpersonalwebsite` repo. Framework preset auto-detects **Astro**;
   build command `astro build` and output are handled by the adapter — accept
   the defaults. The first deploy gives a `*.vercel.app` preview URL.
2. **Custom domain.** Vercel → Project → **Settings → Domains → Add**
   `kissrobert.com`. Vercel shows the DNS records to set at the registrar:
   - apex `kissrobert.com` → `A` record to `76.76.21.21`, **or** a `CNAME`/ALIAS
     to `cname.vercel-dns.com` (use whichever the dashboard prints — it is
     authoritative over this doc).
   - Add `www` as a redirect to the apex if desired.
   - ⚠️ Until DNS propagates, browse the `*.vercel.app` URL.
3. **(Optional) Live data for PRIVATE repos** — a read-only GitHub App
   installation token (ADR-007), set as a **Vercel Environment Variable**.
   Without it, private repos (SabeValor, Pandavo) render `products.ts`
   fallbacks; public repos still fetch. Read by both `src/lib/github.ts`
   (build-time) and the server connector.
   - Vercel → Settings → **Environment Variables**: `FLEET_GITHUB_TOKEN` (the
     installation token). Scope: Production + Preview. Non-`PUBLIC_` name → never
     exposed to the client bundle.
4. **Server-plane secrets** (private plane — set as Vercel env vars, server-only,
   no `PUBLIC_` prefix; full contract in [`.env.example`](.env.example)):
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — Postgres (ADR-011).
   - `SPIELE_WAKE_TOKEN` — lets `/api/spiele-server` start the paused game
     server (ADR-017). Supabase access token scoped to the project `reisespiele`,
     permission "Project settings: Read and write".
   - `CRON_SECRET` — protects `/api/cron/ping` + `/api/cron/snapshot`; set the
     **same** value as a **GitHub repo secret** (the Actions send it). Also add
     repo **variable** `CTRL_PING_URL` = the deployed origin (e.g.
     `https://kissrobert.com`) so the cron Actions know where to call.

## Getting into `/admin` (ADR-018, ADR-020)

Robert asks Claude for a link, or runs this himself in the SQL editor of the
Supabase project `kissrobert-control-center`:

```sql
select private.admin_link();  -- works once, within ten minutes
select private.admin_lock();  -- emergency: ends every session, link and passkey
```

As an app on an iPhone: open `/admin/login` in Safari, Share → Add to Home
Screen, open the app, paste a link, then more → access → set up Face ID. From
then on Face ID is enough. On networks that block the domain, doing all of it at
`https://robpersonalwebsite.vercel.app/admin/login` may work without a VPN (not
tested there); links work at both addresses.

## Mochi Games in the control center (ADR-018)

Once, or to change the key: run the first line in `kissrobert-control-center`
and put the hash it prints into the second one, in `reisespiele`.

```sql
select private.new_service_key('mochi');
insert into private.admin_keys (hash) values ('<hash>');
```

Delete older rows of `private.admin_keys` when changing it.

## Deploy procedure (per release)

1. Merge all changes (including `docs/releases/vX.Y.Z.md`) to `main` via PR.
2. Vercel's Git integration auto-deploys: **push to `main` → Production deploy**;
   **every PR → a Preview deploy** with its own URL (use these for parity checks).
3. Verify (below) on the Production URL.
4. Only after verification, push the annotated tag `vX.Y.Z` ("ship it") —
   `release.yml` then publishes the GitHub Release and closes the milestone.
   (Releasing is independent of deploying — Vercel already served the push.)

> **Data refresh.** The *public* homepage's fleet data (`github.ts`) is
> build-time, so it refreshes on each push-triggered deploy. The *private* Ops
> View refreshes independently: a scheduled **GitHub Action** (`snapshot.yml`,
> hourly) hits `/api/cron/snapshot`, which writes GitHub snapshots to Supabase —
> **not** Vercel Cron, which needs Pro for sub-daily runs (ADR-013, #25). The
> uptime pinger (`uptime.yml`) works the same way, and the daily fleet-digest
> (`digest.yml` → `/api/cron/digest`, ADR-015) is the same pattern.
>
> **Instant refresh (webhook, #62).** For zero-lag ops data, add a **GitHub
> webhook** per fleet repo (or org-level): repo → Settings → Webhooks → Add:
> - **Payload URL:** `https://www.kissrobert.com/api/webhooks/github`
> - **Content type:** `application/json`
> - **Secret:** the same value as the `GITHUB_WEBHOOK_SECRET` Vercel env var
> - **Events:** "Let me select" → **Releases** + **Pushes**
>
> On release/push the endpoint HMAC-verifies the payload, runs the connector for
> the matching product, and writes a snapshot. It fails closed (401) on a bad or
> missing signature. The hourly Action stays as the catch-all.

## Local build / preview

```
npm install        # once
npm run dev        # http://localhost:4321 (hot reload)
npm run build      # adapter output -> .vercel/output (static pages prerendered)
npm run preview    # serve the build locally
npm run check      # astro type-check
```
Locally, without the App secret, private-repo data falls back to `products.ts`;
public repos fetch unauthenticated.

## Per-deploy verification checklist

- [ ] Vercel deployment is **Ready** (Deployments tab), no build errors.
- [ ] Live URL loads the homepage with styling (no unstyled page).
- [ ] Fleet shows correct versions/status; `/now`, `/uses`, `/log` all load.
- [ ] Nav links resolve (no 404s); external links open correctly.
- [ ] Looks correct on mobile width.
- [ ] **`/admin` is gated** — an unauthenticated request redirects to
      `/admin/login` (fails closed).
- [ ] **Security headers present** — `curl -sSIL https://kissrobert.com` shows
      CSP `frame-ancestors 'none'`, `X-Frame-Options`, HSTS, nosniff,
      referrer- and permissions-policy (#27).

## Backups

The **public plane is stateless** — source + git history are the only state;
product data is re-fetched at each build. The **private plane** holds state in
**Supabase Postgres** (notes, marketing, uptime checks, snapshots, audit log).
Rely on Supabase's managed backups (Point-in-Time Recovery / daily backups per
plan); the ordered `supabase/migrations/` are the schema's source of truth and
recreate it from scratch.
