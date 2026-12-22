begin;

create table ark_private.request_rate_limits (
  scope text not null check (scope in ('checkout', 'status', 'proof', 'login')),
  key_hash bytea not null check (octet_length(key_hash) = 32),
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  updated_at timestamptz not null default now(),
  primary key (scope, key_hash, window_start)
);

create index request_rate_limits_window_idx
  on ark_private.request_rate_limits (window_start);

alter table ark_private.request_rate_limits enable row level security;
revoke all on ark_private.request_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on ark_private.request_rate_limits to ark_production_app;

create policy production_handles_rate_limits on ark_private.request_rate_limits
  for all to ark_production_app using (true) with check (true);

commit;
