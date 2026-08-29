insert into public.workspaces (id, name, brand_dna, settings, team)
values (
  'demo-workspace',
  'Content Engine OS',
  '{
    "voice": "clear, premium, useful, direct, and never generic",
    "values": ["speed with taste", "creator autonomy", "owned audience", "consistent publishing", "monetization integrity"],
    "audience": "creators, founders, consultants, agencies, educators, and lean content teams",
    "positioning": "the operating system that turns one source idea into an entire content, growth, and revenue ecosystem",
    "proofPoints": ["30-day calendar from one input", "brand voice persistence", "approval-ready assets", "business assets beyond posts"],
    "contentRules": ["lead with a concrete promise", "write in the brand voice before optimizing for the channel", "turn attention into owned audience capture", "ship specific next actions, not vague inspiration"],
    "bannedPhrases": ["unlock your potential", "game changer", "revolutionary", "10x your content"],
    "offers": ["30-day content operating plan", "creator growth audit", "brand DNA workshop", "content-to-revenue launch sprint"],
    "updatedAt": "2026-06-17T00:00:00.000Z"
  }'::jsonb,
  '{
    "brandName": "Content Engine OS",
    "accentColor": "#D7B56D",
    "whiteLabelDomain": "",
    "apiAccessEnabled": true,
    "plan": "growth"
  }'::jsonb,
  '[
    {"id": "tm-founder", "name": "Founder", "role": "owner", "email": "founder@contentengineos.com"},
    {"id": "tm-editor", "name": "Editorial Lead", "role": "editor", "email": "editor@contentengineos.com"},
    {"id": "tm-growth", "name": "Growth Lead", "role": "strategist", "email": "growth@contentengineos.com"}
  ]'::jsonb
)
on conflict (id) do update set
  name = excluded.name,
  brand_dna = excluded.brand_dna,
  settings = excluded.settings,
  team = excluded.team,
  updated_at = now();

insert into public.workspace_members (workspace_id, email, role)
values
  ('demo-workspace', 'founder@contentengineos.com', 'owner'),
  ('demo-workspace', 'editor@contentengineos.com', 'editor'),
  ('demo-workspace', 'growth@contentengineos.com', 'strategist')
on conflict (workspace_id, email) do update set role = excluded.role;
