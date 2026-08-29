-- Content Engine OS production schema
-- Run in Supabase SQL editor before deploying with Supabase mode enabled.

create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id text primary key,
  name text not null,
  brand_dna jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  team jsonb not null default '[]'::jsonb,
  owner_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'strategist', 'editor', 'designer', 'viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create table if not exists public.campaigns (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  source_type text not null,
  source_text text not null,
  core_promise text not null,
  campaign_payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.approval_items (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  campaign_id text not null references public.campaigns(id) on delete cascade,
  asset_id text not null,
  title text not null,
  requested_by text not null,
  reviewer text not null,
  status text not null check (status in ('draft', 'pending', 'approved', 'changes_requested')),
  note text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.content_assets (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  campaign_id text not null references public.campaigns(id) on delete cascade,
  asset_type text not null,
  channel text not null,
  title text not null,
  hook text not null,
  body text not null,
  cta text not null,
  goal text not null,
  score integer not null check (score between 0 and 100),
  status text not null check (status in ('draft', 'in_review', 'approved', 'scheduled', 'published', 'needs_revision', 'changes_requested')),
  owner text not null,
  due_day integer not null,
  estimated_minutes integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.publication_calendar (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  campaign_id text not null references public.campaigns(id) on delete cascade,
  day_number integer not null,
  date_label text not null,
  channel text not null,
  asset_id text not null,
  title text not null,
  best_time text not null,
  objective text not null,
  status text not null check (status in ('draft', 'in_review', 'approved', 'scheduled', 'published', 'needs_revision', 'changes_requested')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, day_number)
);

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null references public.workspaces(id) on delete cascade,
  event text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.campaign_sections (
  id text primary key,
  workspace_id text not null references public.workspaces(id) on delete cascade,
  campaign_id text not null references public.campaigns(id) on delete cascade,
  section text not null check (section in ('content', 'calendar', 'research', 'growth', 'revenue', 'twin')),
  payload jsonb not null default '{}'::jsonb,
  status text not null check (status in ('queued', 'generating', 'ready', 'failed')) default 'ready',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, section)
);

create table if not exists public.outbox_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null references public.workspaces(id) on delete cascade,
  recipient text not null,
  subject text not null,
  body text not null,
  provider text not null check (provider in ('resend', 'local')),
  status text not null check (status in ('sent', 'queued')),
  created_at timestamptz not null default now()
);

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null references public.workspaces(id) on delete cascade,
  name text not null,
  key_prefix text not null,
  key_hash text not null,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null references public.workspaces(id) on delete cascade,
  plan text not null check (plan in ('creator', 'studio', 'growth', 'enterprise')),
  status text not null,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspace_members_user on public.workspace_members(user_id);
create index if not exists idx_campaigns_workspace on public.campaigns(workspace_id, created_at desc);
create index if not exists idx_approval_workspace on public.approval_items(workspace_id, status);
create index if not exists idx_content_assets_workspace on public.content_assets(workspace_id, campaign_id);
create index if not exists idx_publication_calendar_workspace on public.publication_calendar(workspace_id, campaign_id, day_number);
create index if not exists idx_campaign_sections_workspace on public.campaign_sections(workspace_id, campaign_id, section);
create index if not exists idx_usage_workspace on public.usage_events(workspace_id, created_at desc);
create index if not exists idx_outbox_workspace on public.outbox_messages(workspace_id, created_at desc);
create index if not exists idx_api_keys_workspace on public.api_keys(workspace_id, created_at desc);
create unique index if not exists idx_subscriptions_workspace_unique on public.subscriptions(workspace_id);
create unique index if not exists idx_subscriptions_stripe_subscription_unique on public.subscriptions(stripe_subscription_id) where stripe_subscription_id is not null;

create table if not exists public.security_audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id text references public.workspaces(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text,
  event text not null,
  outcome text not null check (outcome in ('success', 'failure', 'denied')),
  request_id text,
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.processed_stripe_events (
  event_id text primary key,
  event_type text not null,
  livemode boolean not null,
  processed_at timestamptz not null default now()
);

create index if not exists idx_security_audit_workspace_created on public.security_audit_events(workspace_id, created_at desc);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.campaigns enable row level security;
alter table public.approval_items enable row level security;
alter table public.content_assets enable row level security;
alter table public.publication_calendar enable row level security;
alter table public.campaign_sections enable row level security;
alter table public.usage_events enable row level security;
alter table public.outbox_messages enable row level security;
alter table public.api_keys enable row level security;
alter table public.subscriptions enable row level security;
alter table public.security_audit_events enable row level security;
alter table public.processed_stripe_events enable row level security;

create or replace function public.user_workspace_ids()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select workspace_id from public.workspace_members where user_id = auth.uid()
$$;

create or replace function public.user_workspace_role(target_workspace_id text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.workspace_members
  where workspace_id = target_workspace_id and user_id = auth.uid()
  limit 1
$$;

revoke all on function public.user_workspace_ids() from public, anon;
grant execute on function public.user_workspace_ids() to authenticated;
revoke all on function public.user_workspace_role(text) from public, anon;
grant execute on function public.user_workspace_role(text) to authenticated;

drop policy if exists "members can read their workspaces" on public.workspaces;
create policy "members can read their workspaces"
on public.workspaces for select
using (id in (select public.user_workspace_ids()));

drop policy if exists "owners can update workspaces" on public.workspaces;
create policy "owners can update workspaces"
on public.workspaces for update
using (
  exists (
    select 1 from public.workspace_members
    where workspace_id = workspaces.id and user_id = auth.uid() and role = 'owner'
  )
);

drop policy if exists "members can read workspace members" on public.workspace_members;
create policy "members can read workspace members"
on public.workspace_members for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read campaigns" on public.campaigns;
create policy "members can read campaigns"
on public.campaigns for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read approvals" on public.approval_items;
create policy "members can read approvals"
on public.approval_items for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read content assets" on public.content_assets;
create policy "members can read content assets"
on public.content_assets for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read publication calendar" on public.publication_calendar;
create policy "members can read publication calendar"
on public.publication_calendar for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read campaign sections" on public.campaign_sections;
create policy "members can read campaign sections"
on public.campaign_sections for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read usage" on public.usage_events;
create policy "members can read usage"
on public.usage_events for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "members can read outbox" on public.outbox_messages;
create policy "members can read outbox"
on public.outbox_messages for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "owners can read api keys" on public.api_keys;
create policy "owners can read api keys"
on public.api_keys for select
using (
  exists (
    select 1 from public.workspace_members
    where workspace_id = api_keys.workspace_id and user_id = auth.uid() and role = 'owner'
  )
);

drop policy if exists "members can read subscriptions" on public.subscriptions;
create policy "members can read subscriptions"
on public.subscriptions for select
using (workspace_id in (select public.user_workspace_ids()));

drop policy if exists "owners can manage workspace members" on public.workspace_members;
create policy "owners can manage workspace members" on public.workspace_members for all
using (public.user_workspace_role(workspace_id) = 'owner')
with check (public.user_workspace_role(workspace_id) = 'owner');

drop policy if exists "content roles can create campaigns" on public.campaigns;
create policy "content roles can create campaigns" on public.campaigns for insert
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can update campaigns" on public.campaigns;
create policy "content roles can update campaigns" on public.campaigns for update
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can manage assets" on public.content_assets;
create policy "content roles can manage assets" on public.content_assets for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can manage calendar" on public.publication_calendar;
create policy "content roles can manage calendar" on public.publication_calendar for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can manage sections" on public.campaign_sections;
create policy "content roles can manage sections" on public.campaign_sections for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "review roles can manage approvals" on public.approval_items;
create policy "review roles can manage approvals" on public.approval_items for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor'));

drop policy if exists "review roles can create outbox messages" on public.outbox_messages;
create policy "review roles can create outbox messages" on public.outbox_messages for insert
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor'));

drop policy if exists "owners can manage api keys" on public.api_keys;
create policy "owners can manage api keys" on public.api_keys for all
using (public.user_workspace_role(workspace_id) = 'owner')
with check (public.user_workspace_role(workspace_id) = 'owner');

drop policy if exists "owners can manage subscriptions" on public.subscriptions;
create policy "owners can manage subscriptions" on public.subscriptions for all
using (public.user_workspace_role(workspace_id) = 'owner')
with check (public.user_workspace_role(workspace_id) = 'owner');

drop policy if exists "owners can read security audit events" on public.security_audit_events;
create policy "owners can read security audit events" on public.security_audit_events for select
using (public.user_workspace_role(workspace_id) = 'owner');
