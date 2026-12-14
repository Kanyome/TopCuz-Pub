-- Product photos shared by the POS and management inventory catalogue.
alter table public.menu_items add column if not exists image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-photos', 'menu-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "TopCuz staff can view menu photos" on storage.objects;
create policy "TopCuz staff can view menu photos"
on storage.objects for select to authenticated
using (bucket_id = 'menu-photos' and exists (
  select 1 from public.staff_profiles p
  where p.user_id = auth.uid() and p.is_active
));

drop policy if exists "TopCuz managers can upload menu photos" on storage.objects;
create policy "TopCuz managers can upload menu photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'menu-photos' and exists (
  select 1 from public.staff_profiles p
  join public.staff_roles r on r.user_id = p.user_id
  where p.user_id = auth.uid() and p.is_active and r.role in ('manager','owner')
));

drop policy if exists "TopCuz managers can update menu photos" on storage.objects;
create policy "TopCuz managers can update menu photos"
on storage.objects for update to authenticated
using (bucket_id = 'menu-photos' and exists (
  select 1 from public.staff_profiles p
  join public.staff_roles r on r.user_id = p.user_id
  where p.user_id = auth.uid() and p.is_active and r.role in ('manager','owner')
))
with check (bucket_id = 'menu-photos' and exists (
  select 1 from public.staff_profiles p
  join public.staff_roles r on r.user_id = p.user_id
  where p.user_id = auth.uid() and p.is_active and r.role in ('manager','owner')
));

drop policy if exists "TopCuz managers can delete menu photos" on storage.objects;
create policy "TopCuz managers can delete menu photos"
on storage.objects for delete to authenticated
using (bucket_id = 'menu-photos' and exists (
  select 1 from public.staff_profiles p
  join public.staff_roles r on r.user_id = p.user_id
  where p.user_id = auth.uid() and p.is_active and r.role in ('manager','owner')
));
