-- Schema SQLite compartilhado entre a API local (node:sqlite) e o Cloudflare D1.
-- Autenticação do Rachô: sessão de visitante ou conta Google (OAuth direto no Worker).

CREATE TABLE IF NOT EXISTS schema_meta (
  version integer primary key
);

CREATE TABLE IF NOT EXISTS users (
  id text primary key,
  name text not null check (length(name) between 1 and 80),
  email text unique,
  google_sub text unique,
  picture text,
  created_at text not null
);

CREATE TABLE IF NOT EXISTS sessions (
  digest text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at text not null,
  created_at text not null
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS groups (
  id text primary key,
  owner_id text not null references users(id),
  version integer not null check (version >= 1),
  data text not null,
  check (json_extract(data, '$.id') = id),
  check (json_extract(data, '$.ownerId') = owner_id),
  check (json_extract(data, '$.version') = version)
);

CREATE TABLE IF NOT EXISTS revisions (
  group_id text not null references groups(id) on delete cascade,
  version integer not null,
  user_id text not null references users(id),
  occurred text not null,
  operation_id text not null,
  request_hash text not null,
  data text not null,
  primary key (group_id, version),
  unique (user_id, operation_id)
);
CREATE INDEX IF NOT EXISTS revisions_group ON revisions(group_id, version desc);

CREATE TABLE IF NOT EXISTS invites (
  digest text primary key,
  group_id text not null references groups(id) on delete cascade,
  person_id text not null,
  expires_at text not null,
  unique (group_id, person_id)
);
CREATE INDEX IF NOT EXISTS invites_group ON invites(group_id);

CREATE TABLE IF NOT EXISTS oauth_states (
  digest text primary key,
  link_user_id text references users(id) on delete cascade,
  return_to text not null default '/',
  expires_at text not null
);

CREATE TABLE IF NOT EXISTS auth_codes (
  digest text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at text not null
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text primary key,
  window_start integer not null,
  count integer not null
);

INSERT OR IGNORE INTO schema_meta(version) VALUES (1);
