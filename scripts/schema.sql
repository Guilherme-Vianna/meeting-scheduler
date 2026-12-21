create table if not exists users (
  id serial primary key,
  email text unique not null,
  password_hash text not null
);

create table if not exists sessions (
  token text primary key,
  user_id int not null references users on delete cascade
);

create table if not exists login_failures (
  email text not null,
  ip text not null,
  at timestamptz not null default now()
);
