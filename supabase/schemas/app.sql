-- Schema de dados do Rachô no Supabase Postgres.
-- Acesso somente pelo servidor (Cloudflare Worker/Node) com credencial secreta:
-- RLS habilitado em todas as tabelas e nenhum grant/policy para anon/authenticated.

create table if not exists public.users (
  id text primary key,
  name text not null check (length(name) between 1 and 80),
  email text unique,
  google_sub text unique,
  picture text,
  created_at text not null
);

create table if not exists public.sessions (
  digest text primary key,
  user_id text not null references public.users(id) on delete cascade,
  expires_at text not null,
  created_at text not null
);
create index if not exists sessions_user on public.sessions(user_id);

create table if not exists public.groups (
  id text primary key,
  owner_id text not null references public.users(id),
  version integer not null check (version >= 1),
  data text not null,
  check ((data::jsonb ->> 'id') = id),
  check ((data::jsonb ->> 'ownerId') = owner_id),
  check ((data::jsonb ->> 'version')::integer = version)
);

create table if not exists public.revisions (
  group_id text not null references public.groups(id) on delete cascade,
  version integer not null,
  user_id text not null references public.users(id),
  occurred text not null,
  operation_id text not null,
  request_hash text not null,
  data text not null,
  primary key (group_id, version),
  unique (user_id, operation_id)
);
create index if not exists revisions_group on public.revisions(group_id, version desc);

create table if not exists public.invites (
  digest text primary key,
  group_id text not null references public.groups(id) on delete cascade,
  person_id text not null,
  expires_at text not null,
  unique (group_id, person_id)
);
create index if not exists invites_group on public.invites(group_id);

create table if not exists public.oauth_states (
  digest text primary key,
  link_user_id text references public.users(id) on delete cascade,
  return_to text not null default '/',
  expires_at text not null
);

create table if not exists public.auth_codes (
  digest text primary key,
  user_id text not null references public.users(id) on delete cascade,
  expires_at text not null
);

create table if not exists public.rate_limits (
  key text primary key,
  window_start integer not null,
  count integer not null
);

alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.groups enable row level security;
alter table public.revisions enable row level security;
alter table public.invites enable row level security;
alter table public.oauth_states enable row level security;
alter table public.auth_codes enable row level security;
alter table public.rate_limits enable row level security;

revoke all on table
  public.users,
  public.sessions,
  public.groups,
  public.revisions,
  public.invites,
  public.oauth_states,
  public.auth_codes,
  public.rate_limits
from public, anon, authenticated;
