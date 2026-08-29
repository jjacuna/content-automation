# Content Engine OS

Content Engine OS is a Next.js App Router product for content automation, digital twin planning, avatar and voice workflows, growth recommendations, revenue ideas, and approval-ready publishing calendars.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Test

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Notes

- The active runtime is Next.js only.
- Vercel is the canonical deploy path.
- The old Flask runtimes are quarantined under `legacy/prop-pilot-flask/` and `legacy/content-automation-flask/`.
- The deterministic engine must keep working without OpenAI, Supabase, Stripe, or Resend keys.
- OpenAI, Stripe, Supabase, and Resend activate from environment variables and must return honest configuration states when absent.
