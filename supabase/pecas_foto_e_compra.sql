-- Peças: foto ao lado e ligação da compra ("+") com o gasto do financeiro. Aplicado em 23/12/2026.
alter table public.pecas add column if not exists foto text;
alter table public.financeiro add column if not exists peca_id bigint references public.pecas(id) on delete set null;
create index if not exists financeiro_peca_idx on public.financeiro(peca_id) where peca_id is not null;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pecas-fotos', 'pecas-fotos', false, 1048576, array['image/jpeg']) on conflict (id) do nothing;
create or replace function public.pecas_fotos_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects where bucket_id = 'pecas-fotos' and owner_id = auth.uid()::text) < 1000 $$;
revoke all on function public.pecas_fotos_ok() from public, anon;
grant execute on function public.pecas_fotos_ok() to authenticated;
create policy "fotos pecas: dono le" on storage.objects for select to authenticated using (bucket_id = 'pecas-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos pecas: dono envia" on storage.objects for insert to authenticated with check (bucket_id = 'pecas-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text and public.pecas_fotos_ok());
create policy "fotos pecas: dono troca" on storage.objects for update to authenticated using (bucket_id = 'pecas-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos pecas: dono apaga" on storage.objects for delete to authenticated using (bucket_id = 'pecas-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
