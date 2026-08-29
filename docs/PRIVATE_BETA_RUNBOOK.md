# Private Beta Runbook

Private beta is invite-only. Do not promote a deployment while `/api/ready` returns anything other than HTTP 200.

## 1. Account prerequisites

- Revoke the retired OpenRouter, Firecrawl, KIE, and GetLate keys.
- Merge the production hardening pull request or deploy the verified fork commit.
- Create separate Supabase projects for staging and production.
- Keep Supabase public sign-up disabled and create only approved beta users.
- Confirm Vercel production access is limited by application authentication, not preview-only SSO.

## 2. Apply the database

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
npx supabase db lint --linked --level warning
```

Enable automated backups in Supabase before adding customer data. Perform a restore rehearsal in staging and record the date and operator.

## 3. Configure Vercel

Add these variables separately for Preview and Production. Never copy a production server key into Preview.

```text
NEXT_PUBLIC_APP_URL=https://your-production-domain
AUTH_REQUIRED=true
PRIVATE_BETA_EMAILS=founder@example.com,editor@example.com
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SECRET_KEY=...
CONTENT_ENGINE_DATA_MODE=auto
```

Use provider dashboards or `vercel env add`; do not paste secret values into source files, commits, issue comments, or chat logs.

## 4. Release gate

Deploy to Preview first, then run:

```bash
SMOKE_BASE_URL=https://preview-url \
SMOKE_EMAIL=invited-user@example.com \
SMOKE_PASSWORD='local-shell-only' \
SMOKE_REQUIRE_READY=true \
npm run smoke
```

Promote only if CI is green, migrations are applied, `/api/ready` is 200, cross-workspace authorization tests pass, and the authenticated smoke generates 29 assets, 30 calendar days, and 8 approvals.

## 5. Invite and observe

- Start with the founder account and at most five invited users.
- Confirm every user has the intended workspace role before sending access.
- Capture consent before using voice, likeness, or outbound publishing features.
- Review security audit events, authentication failures, generation latency, provider spend, and application errors daily.
- Treat all generated content as draft until a human approves it.

## 6. Rollback

- Roll back the Vercel alias to the last verified deployment.
- Disable affected beta accounts in Supabase Auth.
- Revoke any exposed provider credential immediately.
- Preserve audit events and provider logs before changing incident evidence.
- Restore the database only from a verified backup and rehearse the operation in staging first.
