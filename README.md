# Content Engine OS

Content Engine OS turns one source idea into a complete content automation system: digital twin profile, avatar prompts, consented voice workflow, video scene packs, channel-native content, research, growth recommendations, revenue map, approval queue, and a 30-day calendar.

The active runtime is the Next.js app. The old Flask/Railway surfaces are quarantined under `legacy/prop-pilot-flask/` and `legacy/content-automation-flask/` and are not part of local development, tests, or deployment.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Supabase data and auth adapters
- OpenAI Responses API upgrade adapter
- Deterministic no-key content engine
- Stripe Checkout and webhook route
- Resend transactional email adapter
- Vercel deployment config

## Local Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000/dashboard`.

Local mode works without third-party keys. With `CONTENT_ENGINE_DATA_MODE=auto`, localhost stores data in `.data/content-engine-os.json`. Hosted previews can use isolated `demo-memory` workspaces. Vercel production fails closed until Supabase Auth, durable persistence, an HTTPS app URL, and the private-beta email allowlist are configured.

## Core Product Surface

- Authentication with local signed-cookie fallback and Supabase SSR Auth support
- Workspace management with team, settings, white-label domain, subscription, plan limits, and API access state
- Content creation from idea, video notes, audio notes, transcript, blog draft, or URL
- Route-owned workspace views: `/dashboard`, `/twin`, `/content`, `/calendar`, `/research`, `/growth`, `/revenue`, and `/approvals`
- Digital Twin OS profile with memory model, knowledge sources, readiness score, and trust controls
- AI Avatar Studio prompts for creator, sales, educator, support, community, and executive modes
- Consented Voice Lab workflow with sample capture script, emotion controls, provider handoff notes, and quality checklist
- Video Studio scene pack for short-form, teaching, sales, and support avatar videos
- Role agents for sales, educator, customer success, and community management
- Conversation simulations that test usefulness, escalation boundaries, and consent-sensitive answers
- AI Research Engine for competitors, trends, keywords, audience pain, and opportunity gaps
- AI Writer for long-form, short-form, social, email, lead magnet, CRM, sales, landing page, funnel, product, and course outputs
- Autopilot Command Brief with score, next moves, risk radar, revenue lever, and channel mix
- Independent streaming regeneration for content assets, calendar, research, growth, revenue ideas, and Twin OS
- Approval workflow with persisted per-asset `draft`, `approved`, and `changes_requested` states
- Analytics, growth recommendations, revenue ideas, usage events, outbox, billing, admin dashboard, white-label mode, and API key creation

## API Routes

```text
GET    /api/health
GET    /api/ready
GET    /api/workspace
GET    /api/autopilot
POST   /api/generate
POST   /api/content/generate
POST   /api/content/sections/[section]
POST   /api/content/sections/[section]/stream
POST   /api/brand
PATCH  /api/settings
PATCH  /api/approvals
POST   /api/email
POST   /api/email/send
POST   /api/api-keys
GET    /api/admin
POST   /api/billing/checkout
POST   /api/stripe/webhook
POST   /api/auth/login
POST   /api/auth/logout
```

Every write route validates input with Zod and returns explicit operational states when external services are not configured.

## Supabase Setup

Supabase is the durable persistence and authentication path for private beta and production. Preview deployments may still run in explicit demo-memory mode, but production requests return `503` until the readiness contract is complete.

1. Create a Supabase project.
2. Authenticate and link the CLI: `npx supabase login` and `npx supabase link --project-ref <ref>`.
3. Apply the tracked migrations with `npx supabase db push`.
4. Create invited users in Supabase Auth; public sign-up should remain disabled during private beta.
5. Add these environment variables:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
# NEXT_PUBLIC_SUPABASE_ANON_KEY= also works for older projects.
SUPABASE_SECRET_KEY=
# SUPABASE_SERVICE_ROLE_KEY= also works for older projects.
AUTH_REQUIRED=true
PRIVATE_BETA_EMAILS=founder@example.com,editor@example.com
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

The server secret/service role key is used only in server routes. Do not expose it to the browser. Supabase Auth sessions use the SSR cookie client, and the first successful Supabase login creates or reuses a workspace membership.

## Integrations

OpenAI is optional. Without `OPENAI_API_KEY`, the deterministic local engine generates complete campaigns and Digital Twin OS plans. With `OPENAI_API_KEY`, the OpenAI Responses adapter upgrades campaign copy while preserving the deterministic output contract.

Avatar and voice rendering providers are provider-ready rather than faked. The app generates consent scripts, scene prompts, avatar modes, simulations, and trust controls locally; real cloned audio or rendered avatar video should be connected through approved providers only when credentials and consent workflows are configured.

Stripe is optional locally. Checkout returns `configuration_required` until `STRIPE_SECRET_KEY` and the relevant `STRIPE_PRICE_*` variables exist. When webhook events arrive, the workspace subscription record is updated and campaign generation is checked against the effective tier limit.

Resend is optional locally. Email requests queue to the local outbox until `RESEND_API_KEY` exists.

## Commands

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm run test
npm run security:secrets
npm run smoke
```

## Deployment

Vercel is the canonical deployment path. Deploy the root project with:

```bash
npm run build
```

Set environment variables from `.env.example`. Demo-memory is for previews only. Production requires Supabase, authentication, and `PRIVATE_BETA_EMAILS`; verify `/api/ready` before promotion. Configure Stripe webhook delivery to:

```text
https://your-domain.com/api/stripe/webhook
```

There is no active Flask, Railway, Gunicorn, or static-drop deployment path in the root project.

## Important Files

```text
app/                         Next.js pages and API routes
components/                  Client console and login UI
lib/content-engine.ts        Deterministic campaign, twin, research, growth, revenue, calendar engine
lib/section-generation.ts    Independent section refresh engine and streaming progress labels
lib/autopilot.ts             Strategy score, risks, next moves, channel mix, and launch brief
lib/data.ts                  Supabase, local file, and hosted demo-memory data adapter
lib/openai.ts                OpenAI Responses campaign upgrade adapter
lib/product.ts               Product identity constants
lib/billing.ts               Stripe checkout adapter
lib/email.ts                 Resend/local outbox adapter
supabase/schema.sql          Production database schema and RLS policies
supabase/migrations/         Repeatable production database migrations
supabase/seed.sql            Demo workspace seed
scripts/smoke-check.mjs      Local, preview, and production smoke contract
docs/PRIVATE_BETA_RUNBOOK.md Private-beta launch, verification, and rollback procedure
tests/                       Vitest domain and API contract tests
vercel.json                  Vercel deployment configuration
ENGINEERING_LOOP.md          Self-engineering loop prompt for future agents
CUTOVER_REPORT.md            Current cutover state and verification report
legacy/                      Quarantined non-runtime history
```
