begin;

-- A separate login is provisioned out of band and granted only this role.
create role ark_staging_app nologin;
grant usage on schema ark_private to ark_staging_app;
grant select on ark_private.staff_members to ark_staging_app;
grant select, insert, update on ark_private.orders to ark_staging_app;
grant select, insert on ark_private.order_events to ark_staging_app;
grant select, insert, delete on ark_private.payment_proofs to ark_staging_app;
grant usage on sequence ark_private.orders_id_seq to ark_staging_app;

create policy app_reads_staff on ark_private.staff_members
  for select to ark_staging_app using (true);
create policy app_handles_orders on ark_private.orders
  for all to ark_staging_app using (true) with check (true);
create policy app_handles_events on ark_private.order_events
  for all to ark_staging_app using (true) with check (true);
create policy app_handles_proof on ark_private.payment_proofs
  for all to ark_staging_app using (true) with check (true);

commit;
