-- Paste this once in Supabase > SQL Editor > New query > Run.
create table if not exists public.store (
  coll text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);
create table if not exists public.cache (
  key text primary key,
  body jsonb not null,
  at timestamptz not null default now()
);
-- Only the server (service key) reads and writes these tables.
alter table public.store enable row level security;
alter table public.cache enable row level security;
