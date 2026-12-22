\set ON_ERROR_STOP on

-- Run only against a fresh disposable PostgreSQL database.
-- Minimal stand-ins for Supabase-managed schemas. Managed services need their own staging tests.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key);
create schema storage;
create table storage.buckets (
  id text primary key, name text unique not null, public boolean not null,
  file_size_limit bigint, allowed_mime_types text[]
);

\ir ../supabase/migrations/20261128193000_staging_orders.sql
\ir ../supabase/migrations/20261128200000_staging_app_role.sql
\ir ../supabase/migrations/20261222062745_production_staff_roles.sql
\ir ../supabase/migrations/20261222063858_production_rate_limits.sql
\ir ../supabase/migrations/20261222091206_ensure_private_proof_bucket.sql

begin;

insert into ark_private.orders (
  order_code, status_token_hash, checkout_key_hash, checkout_request_hash,
  customer_name, phone, fulfillment, items, total_idr, payment_method, status
) values (
  'ARK-STAGING-A', decode(repeat('ab', 32), 'hex'), decode(repeat('cd', 32), 'hex'),
  decode(repeat('ef', 32), 'hex'), 'Synthetic Guest', '6280000000000', 'takeaway',
  '[{"itemId":"espresso","quantity":1}]', 22000, 'cash', 'awaiting_cash_payment'
);

do $$
begin
  if has_schema_privilege('anon', 'ark_private', 'USAGE')
     or has_schema_privilege('authenticated', 'ark_private', 'USAGE')
     or has_table_privilege('anon', 'ark_private.orders', 'SELECT')
     or has_table_privilege('authenticated', 'ark_private.orders', 'UPDATE') then
    raise exception 'Private schema is accessible through an application client role';
  end if;

  if not has_table_privilege('ark_staging_app', 'ark_private.orders', 'INSERT')
     or has_table_privilege('ark_staging_app', 'ark_private.orders', 'DELETE')
     or has_table_privilege('ark_staging_app', 'ark_private.staff_members', 'UPDATE') then
    raise exception 'Staging app role has incorrect database grants';
  end if;

  if not has_table_privilege('ark_production_app', 'ark_private.orders', 'INSERT')
     or has_table_privilege('ark_production_app', 'ark_private.orders', 'DELETE')
     or has_table_privilege('ark_production_app', 'ark_private.staff_members', 'UPDATE') then
    raise exception 'Production app role has incorrect database grants';
  end if;

  if not exists (
    select 1 from information_schema.check_constraints
    where constraint_schema = 'ark_private' and constraint_name = 'staff_members_role_check'
  ) then
    raise exception 'Staff role constraint is missing';
  end if;

  if not has_table_privilege('ark_production_app', 'ark_private.request_rate_limits', 'INSERT')
     or has_table_privilege('anon', 'ark_private.request_rate_limits', 'SELECT')
     or not exists (
       select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'ark_private' and c.relname = 'request_rate_limits' and c.relrowsecurity
     ) then
    raise exception 'Production rate-limit table is not private or usable by the app role';
  end if;

  if not exists (
    select 1 from storage.buckets
    where id = 'ark-payment-proofs' and not public and file_size_limit = 3145728
      and allowed_mime_types @> array['image/jpeg', 'image/png', 'application/pdf']
  ) then
    raise exception 'Private proof bucket configuration is missing';
  end if;

  begin
    insert into ark_private.orders (
      order_code, status_token_hash, checkout_key_hash, checkout_request_hash,
      customer_name, phone, fulfillment, items, total_idr, payment_method, status
    )
    select 'ARK-STAGING-B', decode(repeat('00', 32), 'hex'), checkout_key_hash,
      checkout_request_hash, customer_name, phone, fulfillment,
      items, total_idr, payment_method, status
    from ark_private.orders where order_code = 'ARK-STAGING-A';
    raise exception 'Duplicate checkout key was accepted';
  exception when unique_violation then null;
  end;

  begin
    update ark_private.orders set status = 'paid' where order_code = 'ARK-STAGING-A';
    raise exception 'Paid status without a verification timestamp was accepted';
  exception when check_violation then null;
  end;

  begin
    update ark_private.orders set fulfillment = 'reservation' where order_code = 'ARK-STAGING-A';
    raise exception 'Reservation without booking details was accepted';
  exception when check_violation then null;
  end;
end $$;

rollback;
