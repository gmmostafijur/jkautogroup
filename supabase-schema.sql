-- Run this once in a NEW Supabase project (SQL Editor).
-- Do not reuse the MRFolio project.
create table if not exists public.jk_site_data (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);
alter table public.jk_site_data enable row level security;
-- No public policies: only the server (service role key) can read/write.
