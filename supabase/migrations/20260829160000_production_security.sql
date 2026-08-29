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

create index if not exists idx_security_audit_workspace_created
on public.security_audit_events(workspace_id, created_at desc);

alter table public.security_audit_events enable row level security;

create or replace function public.user_workspace_role(target_workspace_id text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.workspace_members
  where workspace_id = target_workspace_id and user_id = auth.uid()
  limit 1
$$;

revoke all on function public.user_workspace_ids() from public, anon;
grant execute on function public.user_workspace_ids() to authenticated;
revoke all on function public.user_workspace_role(text) from public, anon;
grant execute on function public.user_workspace_role(text) to authenticated;

drop policy if exists "owners can manage workspace members" on public.workspace_members;
create policy "owners can manage workspace members"
on public.workspace_members for all
using (public.user_workspace_role(workspace_id) = 'owner')
with check (public.user_workspace_role(workspace_id) = 'owner');

drop policy if exists "content roles can create campaigns" on public.campaigns;
create policy "content roles can create campaigns"
on public.campaigns for insert
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can update campaigns" on public.campaigns;
create policy "content roles can update campaigns"
on public.campaigns for update
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can manage assets" on public.content_assets;
create policy "content roles can manage assets"
on public.content_assets for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can manage calendar" on public.publication_calendar;
create policy "content roles can manage calendar"
on public.publication_calendar for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "content roles can manage sections" on public.campaign_sections;
create policy "content roles can manage sections"
on public.campaign_sections for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor', 'designer'));

drop policy if exists "review roles can manage approvals" on public.approval_items;
create policy "review roles can manage approvals"
on public.approval_items for all
using (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor'))
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor'));

drop policy if exists "review roles can create outbox messages" on public.outbox_messages;
create policy "review roles can create outbox messages"
on public.outbox_messages for insert
with check (public.user_workspace_role(workspace_id) in ('owner', 'strategist', 'editor'));

drop policy if exists "owners can manage api keys" on public.api_keys;
create policy "owners can manage api keys"
on public.api_keys for all
using (public.user_workspace_role(workspace_id) = 'owner')
with check (public.user_workspace_role(workspace_id) = 'owner');

drop policy if exists "owners can manage subscriptions" on public.subscriptions;
create policy "owners can manage subscriptions"
on public.subscriptions for all
using (public.user_workspace_role(workspace_id) = 'owner')
with check (public.user_workspace_role(workspace_id) = 'owner');

drop policy if exists "owners can read security audit events" on public.security_audit_events;
create policy "owners can read security audit events"
on public.security_audit_events for select
using (public.user_workspace_role(workspace_id) = 'owner');
