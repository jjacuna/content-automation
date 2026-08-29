# Content Engine OS Cutover Report

Date: 2026-07-05

## Verdict

The project root is now cut over to Content Engine OS as a Next.js App Router product. The old PropPilot/Flask/Railway app and the static Netlify-drop tester are quarantined under `legacy/` and are not active runtime or deployment paths.

Production URL: `https://ninja-avatar-ai.vercel.app`

Note: the existing Vercel project slug still uses the historical `ninja-avatar-ai` name, but the deployed product surface now reports and renders Content Engine OS. Rename the Vercel project only as a separate URL/identity decision.

## Runtime Decisions

- Canonical runtime: Next.js App Router
- Canonical deploy path: Vercel via `vercel.json`
- Product identity: Content Engine OS
- AI behavior: deterministic no-key generator first; OpenAI Responses adapter upgrades copy only when configured
- Hosted no-key persistence: `demo-memory`
- Durable hosted persistence: Supabase

## Quarantined Surfaces

- `legacy/prop-pilot-flask/`: archived PropPilot Flask, Jinja, SQLite, Python, and Railway/Gunicorn files
- `legacy/content-automation-flask/`: archived final Flask content-automation runtime reconciled from `origin/main` before the Next.js cutover
- `legacy/static-drop-test-harness/`: archived Netlify/static tester and old Netlify config

These files are kept only for recovery/history. They should not be imported, tested, deployed, or used as product truth.

## Active Verification Targets

```text
GET  /api/health
GET  /api/admin
GET  /api/autopilot
POST /api/content/generate
```

Expected generation contract:

- all asset types in `assetCatalog`
- 30 calendar days
- approval queue
- research, growth, revenue, analytics
- Digital Twin OS readiness model
- explicit no-key states for OpenAI, Stripe, Supabase, and Resend

## Verification Completed

Local production server on `http://localhost:3003`:

- `npm run lint`: passed
- `npm run typecheck`: passed
- `npm run test`: passed, 15 tests
- `npm run build`: passed, 26 generated pages
- `GET /api/health`: 200, product `Content Engine OS`, persistence `local-file`
- `GET /api/admin`: 200
- `GET /api/autopilot`: 200
- `POST /api/content/generate`: 200, local engine, 29 assets, 30 calendar days, 8 approvals, 5 revenue ideas, 5 readiness checks
- Rendered `/`: 200, Content Engine OS present, no old product-name hits in the active HTML smoke

Vercel production after `vercel deploy --prod --yes`:

- Deployment aliased to `https://ninja-avatar-ai.vercel.app`
- `GET /`: 200, Content Engine OS present
- `GET /api/health`: 200, product `Content Engine OS`, persistence `demo-memory`
- `GET /api/autopilot`: 200, public-safe ephemeral demo mode
- `POST /api/content/generate`: 200, local engine, 29 assets, 30 calendar days, 8 approvals, 5 revenue ideas, 5 readiness checks

## Current Follow-Up Risks

- Hosted Vercel reachability has historically oscillated between public 200, stale 404, and SSO/login redirects, so every public URL still needs fresh smoke testing.
- Major framework upgrades should be handled as separate loops after checking official release notes and migration guides.
- Supabase is required for durable hosted data; no-key hosted demos are intentionally ephemeral.

## Phase 0 Reconciliation — 2026-08-29

- Reconciled the local cutover with the full `origin/main` history on `chore/production-phase-0`.
- Preserved the final remote Flask content-automation runtime under `legacy/content-automation-flask/` instead of discarding it or mixing it with the older PropPilot archive.
- Kept `legacy/prop-pilot-flask/` as a separate historical runtime and removed all Flask runtime files from the active root.
- Retained the linked Vercel project name `ninja-avatar-ai` temporarily to avoid breaking the existing URL. Final domain naming remains a private-beta launch decision.
- Updated Next.js within the supported 15.5 line and refreshed transitive dependencies after the production dependency audit found high-severity advisories.
- Fresh verification passed on Next.js 15.5.24: lint, typecheck, 17 Vitest tests, production build with 34 routes/pages, and a production dependency audit with zero reported vulnerabilities.
- Local production smoke passed for `/`, `/api/health`, `/api/admin`, `/api/autopilot`, and `/api/content/generate`; generation returned 29 assets, 30 calendar days, and 8 approval items using local-file persistence.
- Protected Vercel preview `https://ninja-avatar-cjflet8e6-neo-s-hackathon.vercel.app` reached `Ready`; authenticated health reported release `2888c43e3d7d90735f453fe17f16814c483a56bf` with `demo-memory` persistence.
- Production deployment `dpl_qU914N2seFjNuzM1B89n2uJWZ1mp` reached `Ready` and was aliased to `https://ninja-avatar-ai.vercel.app`.
- Anonymous production smoke passed for `/`, `/api/health`, `/api/admin`, `/api/autopilot`, and `/api/content/generate`; health reported release `2888c43e3d7d90735f453fe17f16814c483a56bf`, and generation returned 29 assets, 30 calendar days, and 8 approvals.
- Upstream write access remains unavailable: GitHub reports `push: false` for `Neopotter555` on `jjacuna/content-automation`. A user-owned fork was created at `Neopotter555/content-automation`, and `chore/production-phase-0` was pushed there without rewriting `origin`.
- Provider-side revocation of the four retired API keys still requires an authenticated OpenRouter, Firecrawl, KIE, and GetLate dashboard session. The local browser-control session had no connected browser, so no ambiguous or unrelated keys were revoked.
