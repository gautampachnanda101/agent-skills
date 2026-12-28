create table orders (
  id serial primary key,
  email text not null,
  total_cents integer not null,
  created_at timestamptz not null default now()
);
