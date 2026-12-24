create table if not exists users (
  id serial primary key, email text unique not null, pass text not null,
  fails int not null default 0, locked_until timestamptz,
  settings jsonb not null default '{}', created_at timestamptz not null default now());
create table if not exists trades (
  user_id int not null references users(id) on delete cascade,
  id text not null, data jsonb not null, updated_at timestamptz not null default now(),
  primary key (user_id, id));
create table if not exists images (
  id serial primary key, user_id int not null references users(id) on delete cascade,
  trade_id text not null, data text not null);
