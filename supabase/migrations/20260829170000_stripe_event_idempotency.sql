create table if not exists public.processed_stripe_events (
  event_id text primary key,
  event_type text not null,
  livemode boolean not null,
  processed_at timestamptz not null default now()
);

alter table public.processed_stripe_events enable row level security;
