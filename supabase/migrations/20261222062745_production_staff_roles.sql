begin;

-- Existing staging members become managers so the previously verified dashboard
-- keeps its operational access without silently granting account-owner powers.
alter table ark_private.staff_members add column role text;
update ark_private.staff_members set role = 'manager' where role is null;
alter table ark_private.staff_members
  alter column role set default 'operator',
  alter column role set not null,
  add constraint staff_members_role_check
    check (role in ('owner', 'manager', 'cashier', 'operator'));

-- Preserve the actor's authorization level at the time of a staff action. A
-- later role change must not rewrite the meaning of historical audit evidence.
alter table ark_private.order_events add column staff_role text;
alter table ark_private.order_events add constraint order_events_staff_role_check
  check (staff_role is null or staff_role in ('owner', 'manager', 'cashier', 'operator'));
create index order_events_staff_user_idx
  on ark_private.order_events (staff_user_id, created_at desc)
  where staff_user_id is not null;

-- Production uses a separate login that inherits only this role. The role has
-- no LOGIN attribute and no access through Supabase's anon/authenticated roles.
create role ark_production_app nologin;
grant usage on schema ark_private to ark_production_app;
grant select on ark_private.staff_members to ark_production_app;
grant select, insert, update on ark_private.orders to ark_production_app;
grant select, insert on ark_private.order_events to ark_production_app;
grant select, insert, delete on ark_private.payment_proofs to ark_production_app;
grant usage on sequence ark_private.orders_id_seq to ark_production_app;

create policy production_reads_staff on ark_private.staff_members
  for select to ark_production_app using (true);
create policy production_handles_orders on ark_private.orders
  for all to ark_production_app using (true) with check (true);
create policy production_handles_events on ark_private.order_events
  for all to ark_production_app using (true) with check (true);
create policy production_handles_proof on ark_private.payment_proofs
  for all to ark_production_app using (true) with check (true);

commit;
