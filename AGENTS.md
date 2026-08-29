# Content Engine OS

## Project Overview

Content Engine OS is a Next.js content automation operating system. It turns one source idea into a digital twin profile, avatar prompts, consented voice workflow, video scene pack, channel-native assets, research, growth recommendations, revenue ideas, approval queue, and 30-day calendar.

## Active Runtime

- Runtime: Next.js App Router
- Language: TypeScript
- Styling: Tailwind CSS
- Persistence: Supabase when configured, local file on localhost, `demo-memory` on hosted no-key demos
- AI: deterministic local engine by default; OpenAI Responses adapter when `OPENAI_API_KEY` is present
- Billing: Stripe Checkout + webhook route
- Email: Resend + local outbox fallback
- Deployment: Vercel from the project root via `vercel.json`

## Cutover Boundary

The old Flask runtimes are quarantined under `legacy/prop-pilot-flask/` and `legacy/content-automation-flask/`. Do not treat them as active runtimes, test targets, deploy targets, or sources of product truth. The static Netlify-drop tester is quarantined under `legacy/static-drop-test-harness/` and is not a production path.

## Product Promise

- Save creators and teams from blank-page content operations
- Preserve brand voice, proof, and consent boundaries
- Turn one source input into a publishable content and revenue system
- Keep every missing integration honest with explicit local/demo states

## Engineering Rules

- Preserve the existing visual design, layout, styling, and interaction patterns unless explicitly asked to change design.
- Make functional changes in the Next.js surface under `app/`, `components/`, `lib/`, `supabase/`, and `tests/`.
- Keep Vercel as the canonical deployment path.
- Keep the no-key deterministic generator complete and testable before relying on external AI.
- If external docs or APIs may have changed, re-check official sources before upgrading.
- Update `ENGINEERING_LOOP.md` when the operating prompt itself learns something durable.
- Ping the user only at critical or pivot decisions: product positioning changes, major framework upgrades, paid infrastructure changes, destructive data changes, or a deployability blocker that cannot be resolved locally.

## Verification Contract

Use the strongest practical proof available:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Then smoke-test the running Next app with:

```text
GET  /api/health
GET  /api/admin
GET  /api/autopilot
POST /api/content/generate
```

Report hosted URLs only after checking public reachability. Treat Vercel project metadata, deployment listings, auth redirects, and real public HTTP 200 responses as separate facts.
