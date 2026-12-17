create table public.app_versions (
  id            bigint generated always as identity primary key,
  version       text        not null check (length(trim(version)) > 0),
  version_code  integer     not null unique check (version_code > 0),
  apk_url       text        not null check (apk_url ~ '^https://'),
  sha256        text        not null check (sha256 ~ '^[0-9a-fA-F]{64}$'),
  release_notes text        not null default '',
  force_update  boolean     not null default false,
  created_at    timestamptz not null default now()
);

-- The app may only read. Publish releases from the Supabase dashboard.
alter table public.app_versions enable row level security;

revoke all on public.app_versions from anon, authenticated;
grant select on public.app_versions to anon, authenticated;

create policy "Anyone can read app versions"
  on public.app_versions for select
  to anon, authenticated
  using (true);
