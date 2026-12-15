create role racho_member nologin nobypassrls;

create table users (
  id uuid primary key,
  name text not null check(length(name) between 1 and 80),
  login text unique,
  salt text,
  verifier bytea,
  check ((login is null and salt is null and verifier is null) or
         (login is not null and salt is not null and verifier is not null))
);

create table sessions (
  digest text primary key,
  user_id uuid not null references users,
  expires timestamptz not null default now() + interval '30 days'
);

create function actor() returns uuid language sql stable as $$
  select nullif(current_setting('racho.actor', true), '')::uuid
$$;

create table groups (
  id uuid primary key,
  owner_id uuid not null references users,
  version integer not null check (version >= 1),
  data jsonb not null,
  check (data->>'id' = id::text and data->>'ownerId' = owner_id::text and (data->>'version')::int = version)
);

create index groups_people on groups using gin ((data->'people') jsonb_path_ops);
create table revisions (
  group_id uuid not null references groups,
  version integer not null,
  user_id uuid not null references users,
  occurred timestamptz not null default now(),
  operation_id uuid not null,
  request_hash text not null,
  data jsonb not null,
  primary key(group_id, version),
  unique(user_id, operation_id)
);

create table invites (
  digest text primary key,
  group_id uuid not null references groups,
  person_id uuid not null,
  expires timestamptz not null default now() + interval '7 days',
  unique(group_id, person_id)
);

alter table users enable row level security;
alter table sessions enable row level security;
alter table groups enable row level security;
alter table revisions enable row level security;
alter table invites enable row level security;

grant select,insert on groups, revisions to racho_member;
grant update (version,data) on groups to racho_member;
grant select,insert,delete on invites to racho_member;
create policy membership on groups for select using (
  data->'people' @> jsonb_build_array(jsonb_build_object('userId', actor()::text))
  or id = nullif(current_setting('racho.claim', true),'')::uuid
);
create policy creator on groups for insert with check(owner_id = actor() and version = 1);
create policy change on groups for update using (
  data->'people' @> jsonb_build_array(jsonb_build_object('userId', actor()::text))
  or id = nullif(current_setting('racho.claim', true),'')::uuid
) with check (data->'people' @> jsonb_build_array(jsonb_build_object('userId', actor()::text)));
create policy history on revisions for select using (
  exists(select 1 from groups where id = group_id)
);
create policy record on revisions for insert with check (
  user_id = actor() and exists(select 1 from groups g where g.id = group_id and g.version = revisions.version and g.data = revisions.data)
);
create policy manage on invites using (
  exists(select 1 from groups where id = group_id and owner_id = actor())
);
