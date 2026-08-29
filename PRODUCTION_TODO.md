# Content Engine OS Production TODO

Last reviewed: 2026-08-29

## Goal

Move Content Engine OS from a strong public demo to a secure, durable, observable, paid multi-tenant product without weakening the no-key local demo.

## Production Definition of Done

- Customer data is durable, backed up, isolated by workspace, and recoverable.
- Every private page and API route enforces authentication and workspace membership.
- Production has no development credentials or legacy provider secrets.
- Billing, email, AI, and other integrations expose verified operational states.
- A release is built from a known commit and passes CI, smoke tests, and public health checks.
- Errors, latency, usage, abuse, and integration failures are observable and alertable.
- Voice, likeness, publishing, and sensitive claims require durable human consent and approval.

## Phase 0 — Secure and Stabilize the Source

- [ ] Revoke and rotate every credential-shaped value currently present in the root `.env`.
  - [x] Inventory completed without printing secret values: OpenRouter, Firecrawl, KIE, and GetLate.
  - [x] Confirmed `.env` is ignored, is not tracked, and has no path history in Git.
  - [x] Confirmed the known legacy key patterns are absent from the current tracked tree and reachable Git history.
  - [ ] Revoke the existing OpenRouter key in the OpenRouter dashboard; create a replacement only if the legacy app still needs it.
  - [ ] Revoke the existing Firecrawl key in the Firecrawl dashboard; create a replacement only if a future active integration needs it.
  - [ ] Revoke the existing KIE key in the KIE dashboard; create a replacement only after an approved avatar/video provider decision.
  - [ ] Revoke the existing GetLate key in the GetLate dashboard; create a replacement only after the first publishing integration is selected.
  - [ ] Confirm all four old keys are revoked before deleting them from `.env`.
- [x] Replace the root `.env` with a sanitized local-only configuration based on `.env.example`.
- [x] Confirm `.env`, `.env.local`, environment variants, local data, build/test output, logs, and Vercel metadata remain ignored by Git.
- [x] Review the current dirty cutover tree and preserve any unrelated user work.
- [x] Reconcile the cutover with `origin/main` on `chore/production-phase-0` before committing.
- [x] Commit the active Next.js runtime and the intentional deletion/quarantine of the Flask runtime (`569c855`).
- [x] Confirm Vercel deploys from a clean commit, not an uncommitted CLI snapshot (`2888c43`; protected preview and public production verified through Vercel CLI).
- [x] Publish `chore/production-phase-0` to the user-owned `Neopotter555/content-automation` fork while upstream write access remains unavailable.
- [x] Keep the historical `ninja-avatar-ai` Vercel project temporarily for URL continuity; make the final custom-domain decision during private-beta launch.

### Exit criteria

- The repository is clean or has only explicitly documented work in progress.
- Production secrets have been rotated and are absent from source control.
- The running deployment exposes its commit SHA and matches the intended release.

## Phase 1 — Durable Data, Authentication, and Tenant Isolation

- [ ] Create separate Supabase projects or schemas for development/staging and production.
- [x] Apply the schema through a repeatable migration workflow under `supabase/migrations/`; verified against local Supabase Postgres.
- [ ] Configure production Supabase URL, publishable key, and server secret in Vercel.
- [x] Require authentication automatically in production and return `503` when production auth or persistence configuration is incomplete.
- [x] Remove production access through the default local email, password, and fallback session secret.
- [x] Require authentication for every private UI page and API route.
- [x] Ignore caller-supplied workspace IDs for authenticated requests; the session membership is authoritative.
- [x] Add server-side role checks for owner, strategist, editor, designer, and viewer actions.
- [ ] Add tests proving one workspace cannot read or mutate another workspace.
- [ ] Test Supabase RLS with authenticated user clients in addition to the service-role adapter.
- [ ] Add workspace invitation, acceptance, removal, and role-change flows.
- [ ] Define data retention, account deletion, workspace deletion, and data export behavior.
- [ ] Enable automated database backups and perform a documented restore test.

### Exit criteria

- Anonymous requests cannot access customer workspaces.
- Cross-tenant read and write tests pass.
- Data survives redeploys and a restore drill succeeds.

## Phase 2 — API and Application Security

- [ ] Add rate limits by IP, authenticated user, workspace, and operation cost.
- [ ] Add generation quotas and concurrency limits to prevent AI-cost abuse.
- [x] Add a one-megabyte request body limit to API routes.
- [x] Add production security headers: CSP, HSTS, frame protection, referrer policy, and permissions policy.
- [ ] Add a consistent API error boundary that does not return provider or stack details.
- [ ] Add structured security and audit events for login, settings, approvals, billing, API keys, and publishing.
- [ ] Add API-key authentication to the routes intended for external customers.
- [ ] Add API-key scopes, expiry, revocation, rotation, and `last_used_at` updates.
- [ ] Add abuse and moderation checks for generated content and outbound email.
- [x] Add automated dependency, credential-pattern, lint, type, test, build, and smoke checks in CI.

### Exit criteria

- Sensitive operations are authorized, rate-limited, and auditable.
- API keys can be safely issued, scoped, used, rotated, and revoked.

## Phase 3 — Verification, CI/CD, and Operations

- [x] Add CI jobs for `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`.
- [ ] Add API integration tests for auth, workspace isolation, generation, approvals, billing, and email.
- [ ] Add browser end-to-end coverage for sign-in → input → generation → approval → calendar.
- [ ] Add staging deployment checks before production promotion.
- [x] Add a smoke script for `/`, `/api/health`, `/api/ready`, `/api/admin`, `/api/autopilot`, and `/api/content/generate`.
- [x] Keep `/api/health` as liveness and add `/api/ready` as the production dependency readiness gate.
- [ ] Add error tracking and release correlation.
- [ ] Add structured logs with request, user, workspace, release, latency, and integration identifiers.
- [ ] Add uptime checks and alerts for the public app, health route, generation, Stripe webhook, and email delivery.
- [ ] Add performance budgets for page load, API latency, generated payload size, and provider timeouts.
- [ ] Document rollback, incident response, database migration, and backup restore procedures.

### Exit criteria

- Production deploys only after automated checks pass.
- A failed release can be detected, diagnosed, and rolled back from written procedures.

## Phase 4 — Billing and Email

- [ ] Create production Stripe products and prices for every supported plan.
- [ ] Configure Stripe production keys and the production webhook destination.
- [ ] Store processed Stripe event IDs and make webhook processing idempotent.
- [ ] Add a Stripe customer portal for invoices, payment methods, upgrades, downgrades, and cancellation.
- [ ] Reconcile local entitlements against Stripe subscription state.
- [ ] Test successful payment, failed payment, cancellation, refund, trial, and webhook replay cases.
- [ ] Verify the Resend sending domain and configure SPF, DKIM, and DMARC.
- [ ] Track provider message IDs and process delivery, bounce, complaint, and suppression events.
- [ ] Add retry/dead-letter behavior for transactional email failures.
- [ ] Prevent arbitrary outbound email until sender permissions and abuse controls are enforced.

### Exit criteria

- Entitlements always match Stripe truth.
- Transactional email is authenticated, observable, retryable, and abuse-resistant.

## Phase 5 — Make Product Promises Real

- [ ] Connect the research surface to a current, attributable research provider and preserve citations.
- [ ] Clearly label deterministic, AI-generated, simulated, and live-provider results in persisted data and UI.
- [ ] Choose approved avatar and voice providers before implementing real rendering.
- [ ] Store versioned consent evidence for likeness and voice use, including withdrawal.
- [ ] Add asset editing and version history before publishing integrations.
- [ ] Add approval notifications, reviewer assignments, and immutable approval history.
- [ ] Add export/share formats for client and team handoff.
- [ ] Choose the first publishing channel and implement OAuth, token refresh, scheduling, retry, and revocation end to end.
- [ ] Ingest real channel performance data before presenting production analytics or recommendations as measured results.
- [ ] Add an approval-aware learning loop so accepted and rejected assets influence future output without erasing history.

### Exit criteria

- Every live integration has authentication, consent, failure handling, revocation, and monitoring.
- The interface never presents simulated or generated information as live external truth.

## Phase 6 — Private Beta Launch

- [ ] Create a first-run onboarding path that reaches a useful campaign in under one minute.
- [ ] Add production Terms of Service, Privacy Policy, consent language, and AI-output disclosures.
- [ ] Define support, incident, refund, abuse-reporting, and account-recovery channels.
- [ ] Configure the final custom domain, canonical URLs, email domain, and product identity.
- [ ] Invite a small private-beta cohort and instrument activation, generation completion, approval, retention, and conversion.
- [ ] Run accessibility, responsive, performance, security, and recovery audits.
- [ ] Complete a launch checklist with named owners and rollback criteria.
- [ ] Promote to public production only after beta incidents and high-severity findings are resolved.

## Suggested First Build Sprint

Work in this order:

1. Rotate secrets and stabilize the Git/deployment baseline.
2. Configure durable Supabase persistence.
3. Enforce authentication and workspace authorization.
4. Add cross-tenant security tests.
5. Add CI and a reproducible production smoke check.

Do not add new visual design or new provider integrations during this sprint. The objective is to make the existing product safe and durable first.
