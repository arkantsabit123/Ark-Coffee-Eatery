begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ark-payment-proofs',
  'ark-payment-proofs',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'application/pdf']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

commit;
