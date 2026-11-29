begin;

create schema ark_private;
revoke all on schema ark_private from public, anon, authenticated;

create table ark_private.staff_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table ark_private.orders (
  id bigint generated always as identity primary key,
  order_code text not null unique,
  status_token_hash bytea not null unique check (octet_length(status_token_hash) = 32),
  checkout_key_hash bytea not null unique check (octet_length(checkout_key_hash) = 32),
  checkout_request_hash bytea not null check (octet_length(checkout_request_hash) = 32),
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  phone text not null check (phone ~ '^[0-9]{10,15}$'),
  fulfillment text not null check (fulfillment in ('dine-in', 'takeaway', 'reservation')),
  reservation_name text,
  reservation_date date,
  reservation_time time,
  party_size integer,
  items jsonb not null check (case when jsonb_typeof(items) = 'array' then jsonb_array_length(items) > 0 else false end),
  total_idr integer not null check (total_idr > 0),
  payment_method text not null check (payment_method in ('bca', 'gopay', 'cash')),
  status text not null check (status in (
    'awaiting_availability', 'reservation_unavailable', 'awaiting_payment', 'awaiting_verification',
    'awaiting_cash_payment', 'paid', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'
  )),
  revision bigint not null default 1 check (revision > 0),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (fulfillment = 'reservation' and reservation_name is not null
      and reservation_date is not null and reservation_time is not null
      and party_size is not null and party_size > 0)
    or
    (fulfillment <> 'reservation' and reservation_name is null
      and reservation_date is null and reservation_time is null and party_size is null)
  ),
  check ((status in ('paid', 'accepted', 'preparing', 'ready', 'completed')) = (verified_at is not null))
);

create index orders_status_created_idx on ark_private.orders (status, created_at desc);

create table ark_private.order_events (
  order_id bigint not null references ark_private.orders (id) on delete cascade,
  order_revision bigint not null check (order_revision > 0),
  event_type text not null,
  from_status text,
  to_status text not null,
  staff_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (order_id, order_revision)
);

create table ark_private.payment_proofs (
  order_id bigint primary key references ark_private.orders (id) on delete cascade,
  object_key text not null unique check (object_key ~ '^[a-f0-9]{32}\.(jpg|png|pdf)$'),
  media_type text not null check (media_type in ('image/jpeg', 'image/png', 'application/pdf')),
  created_at timestamptz not null default now()
);

alter table ark_private.staff_members enable row level security;
alter table ark_private.orders enable row level security;
alter table ark_private.order_events enable row level security;
alter table ark_private.payment_proofs enable row level security;
revoke all on all tables in schema ark_private from public, anon, authenticated;
revoke all on all sequences in schema ark_private from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ark-payment-proofs', 'ark-payment-proofs', false, 5242880,
        array['image/jpeg', 'image/png', 'application/pdf']);

commit;
