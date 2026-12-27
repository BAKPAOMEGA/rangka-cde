-- Rangka CDE: struktur database dan aturan akses untuk Supabase.
-- Jalankan seluruh isi file ini di SQL Editor. Aman dijalankan ulang.

create schema if not exists app;
revoke all on schema app from public, anon;
grant usage on schema app to authenticated;

-- ---------- tabel
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  u text not null unique check (u ~ '^[a-z0-9_.]{3,20}$'),
  name text not null check (char_length(name) between 2 and 40),
  role text not null default 'ars' check (role in ('ars','str','mep','bim','mk')),
  look jsonb,
  ttg text not null default '' check (char_length(ttg) <= 200)
);
create table if not exists public.projects (
  id text primary key check (id ~ '^(p|j[a-z0-9]{1,40})$'),
  owner uuid not null references auth.users on delete cascade,
  invite text not null unique check (invite ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  data jsonb not null default '{}' check (pg_column_size(data) < 8000)
);
create table if not exists public.joins (
  pid text not null references public.projects on delete cascade,
  uid uuid not null references auth.users on delete cascade,
  role text not null check (role in ('ars','str','mep','bim','mk')),
  status text not null check (status in ('anggota','menunggu','ditolak','dikeluarkan')),
  data jsonb not null default '{}',
  primary key (pid, uid)
);
create index if not exists joins_uid on public.joins (uid);
-- semua isi proyek: dokumen, isu, review, jadwal, lean, obrolan, dan seterusnya
create table if not exists public.items (
  pid text not null references public.projects on delete cascade,
  col text not null check (col in ('project','docs','issues','reviews','trans','log','markups','views','ignored','tasks','tl','lean','buku','chat','edit','gab')),
  id text not null check (char_length(id) between 1 and 160),
  data jsonb not null check (pg_column_size(data) < 1000000),
  by uuid references auth.users on delete set null,
  at timestamptz not null default clock_timestamp(),
  primary key (pid, col, id)
);
create index if not exists items_at on public.items (pid, at);

-- ---------- fungsi bantu. Skema app tidak terbuka lewat API
create or replace function app.proyekku() returns setof text
language sql stable security definer set search_path = '' as $$
  select pid from public.joins where uid = (select auth.uid()) and status = 'anggota'
  union select id from public.projects where owner = (select auth.uid())
$$;
create or replace function app.proyek_terlihat() returns setof text
language sql stable security definer set search_path = '' as $$
  select pid from public.joins where uid = (select auth.uid()) and status <> 'dikeluarkan'
  union select id from public.projects where owner = (select auth.uid())
$$;
create or replace function app.pemilik(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id = p and owner = (select auth.uid()))
$$;
-- sama dengan daftar Hak akses bawaan di aplikasi
create or replace function app.izin_bawaan(k text) returns text[]
language sql immutable set search_path = '' as $$
  select case k
    when 'up' then array['ars','str','mep','bim']
    when 'share' then array['ars','str','mep','bim']
    when 'rv1' then array['bim']
    when 'pub' then array['mk']
    when 'isu' then array['ars','str','mep','bim','mk']
    when 'tutup' then array['bim','mk']
    when 'trans' then array['bim','mk']
    when 'jadwal' then array['ars','str','mep','bim','mk']
    when 'lean' then array['ars','str','mep','bim','mk']
    when 'edit' then array['ars','str','mep','bim']
    else array[]::text[] end
$$;
create or replace function app.boleh(p text, variadic kunci text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.joins j cross join unnest(kunci) k
    where j.pid = p and j.uid = (select auth.uid()) and j.status = 'anggota'
      and j.role = any (coalesce(
        (select array(select jsonb_array_elements_text(i.data->'perm'->k))
           from public.items i
          where i.pid = p and i.col = 'project' and i.id = 'p' and jsonb_typeof(i.data->'perm'->k) = 'array'),
        app.izin_bawaan(k))))
$$;

-- ---------- profil dibuat otomatis saat akun didaftarkan
create or replace function app.buat_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r text := new.raw_user_meta_data->>'role';
begin
  insert into public.profiles (id, u, name, role) values (
    new.id, split_part(new.email, '@', 1),
    left(btrim(regexp_replace(coalesce(new.raw_user_meta_data->>'name', ''), '[<>"&]', '', 'g')), 40),
    case when r in ('ars','str','mep','bim','mk') then r else 'ars' end);
  return new;
end $$;
drop trigger if exists buat_profil on auth.users;
create trigger buat_profil after insert on auth.users for each row execute function app.buat_profil();

create or replace function app.kartu(orang uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', name, 'u', u, 'look', look, 'ttg', ttg) from public.profiles where id = orang
$$;

-- ---------- penjaga keanggotaan
create or replace function app.jaga_anggota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare saya uuid := auth.uid();
begin
  -- nama selalu diambil dari profil, jadi tidak bisa memakai nama orang lain
  new.data := jsonb_build_object('day', coalesce(new.data->'day', to_jsonb(now()))) || coalesce(app.kartu(new.uid), '{}'::jsonb);
  if saya is null or tg_op = 'INSERT' then return new; end if;
  if new.pid <> old.pid or new.uid <> old.uid then raise exception 'Keanggotaan tidak bisa dipindah' using errcode = '42501'; end if;
  if app.pemilik(new.pid) then
    if new.uid = saya and new.status <> 'anggota' then raise exception 'Pemilik tidak bisa keluar dari proyeknya' using errcode = '42501'; end if;
    return new;
  end if;
  if new.uid = saya and (
       (new.status = old.status and new.role = old.role)
    or (new.status = 'dikeluarkan' and new.role = old.role)
    or (new.status = 'menunggu' and old.status in ('ditolak','dikeluarkan'))) then return new; end if;
  raise exception 'Hanya pemilik proyek yang bisa mengubah anggota' using errcode = '42501';
end $$;
drop trigger if exists jaga_anggota on public.joins;
create trigger jaga_anggota before insert or update on public.joins for each row execute function app.jaga_anggota();

create or replace function app.sebar_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.joins set data = data where uid = new.id;
  return null;
end $$;
drop trigger if exists sebar_profil on public.profiles;
create trigger sebar_profil after update on public.profiles for each row execute function app.sebar_profil();

-- ---------- penjaga isi proyek, mengikuti Hak akses yang diatur pemilik di menu Anggota
create or replace function app.jaga_isi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lama jsonb; ok boolean := true; hapus boolean := coalesce(new.data->>'_del', '') <> '';
begin
  if auth.uid() is null then return new; end if;
  new.by := auth.uid(); new.at := clock_timestamp();
  if tg_op = 'UPDATE' then
    if new.pid <> old.pid or new.col <> old.col or new.id <> old.id then raise exception 'Kunci tidak bisa diubah' using errcode = '42501'; end if;
    lama := old.data;
  elsif exists (select 1 from public.items i where i.pid = new.pid and i.col = new.col and i.id = new.id) then
    return new; -- upsert: pemeriksaannya di langkah UPDATE
  end if;
  case new.col
    when 'project' then ok := app.pemilik(new.pid);
    when 'tasks', 'tl' then ok := app.boleh(new.pid, 'jadwal');
    when 'edit' then ok := app.boleh(new.pid, 'edit');
    when 'gab' then ok := app.boleh(new.pid, 'edit', 'up');
    when 'docs' then
      ok := app.boleh(new.pid, 'up', 'share', 'rv1', 'pub');
      if new.pid <> 'p' and new.data->>'state' = 'Published' and coalesce(lama->>'state', '') <> 'Published' then ok := app.boleh(new.pid, 'pub'); end if;
    when 'reviews' then ok := lama is null or app.boleh(new.pid, 'rv1', 'pub');
    when 'trans' then ok := lama is not null or new.pid = 'p' or app.boleh(new.pid, 'trans');
    when 'issues' then
      if new.pid <> 'p' and lama is null and not hapus then ok := app.boleh(new.pid, 'isu'); end if;
      if lama is not null and new.data->>'status' = 'Ditutup' and lama->>'status' is distinct from 'Ditutup' then ok := app.boleh(new.pid, 'tutup'); end if;
    when 'lean' then
      if coalesce(new.data->>'k', lama->>'k') in ('j','k') then ok := app.boleh(new.pid, 'lean'); end if;
    else ok := true;
  end case;
  if not ok then raise exception 'Peran Anda tidak punya izin untuk ini' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists jaga_isi on public.items;
create trigger jaga_isi before insert or update on public.items for each row execute function app.jaga_isi();

-- ---------- minta bergabung dengan kode undangan
create or replace function public.minta_gabung(kode text, peran text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.projects; j public.joins; saya uuid := auth.uid();
begin
  if saya is null then raise exception 'Masuk dulu' using errcode = '42501'; end if;
  select * into p from public.projects where invite = upper(kode);
  if not found then return null; end if;
  insert into public.joins (pid, uid, role, status) values (p.id, saya, peran, 'menunggu')
    on conflict (pid, uid) do update set role = excluded.role, status = 'menunggu' where joins.status in ('ditolak','dikeluarkan');
  select * into j from public.joins where pid = p.id and uid = saya;
  return jsonb_build_object('pid', p.id, 'status', j.status);
end $$;

-- ---------- aturan akses (RLS)
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.joins enable row level security;
alter table public.items enable row level security;

revoke all on public.profiles, public.projects, public.joins, public.items from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, role, look, ttg) on public.profiles to authenticated;
grant select, insert, update, delete on public.projects, public.items to authenticated;
grant select, insert, update on public.joins to authenticated;
revoke execute on all functions in schema app from public, anon;
grant execute on function app.proyekku(), app.proyek_terlihat(), app.pemilik(text) to authenticated;
revoke execute on function public.minta_gabung(text, text) from public, anon;
grant execute on function public.minta_gabung(text, text) to authenticated;

drop policy if exists "profil sendiri" on public.profiles;
create policy "profil sendiri" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "ubah profil sendiri" on public.profiles;
create policy "ubah profil sendiri" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "lihat proyek" on public.projects;
create policy "lihat proyek" on public.projects for select to authenticated using (owner = (select auth.uid()) or id in (select app.proyek_terlihat()));
drop policy if exists "buat proyek" on public.projects;
create policy "buat proyek" on public.projects for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "ubah proyek" on public.projects;
create policy "ubah proyek" on public.projects for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "hapus proyek" on public.projects;
create policy "hapus proyek" on public.projects for delete to authenticated using (owner = (select auth.uid()));

drop policy if exists "lihat anggota" on public.joins;
create policy "lihat anggota" on public.joins for select to authenticated using (uid = (select auth.uid()) or pid in (select app.proyekku()));
drop policy if exists "pemilik masuk" on public.joins;
create policy "pemilik masuk" on public.joins for insert to authenticated with check (uid = (select auth.uid()) and status = 'anggota' and app.pemilik(pid));
drop policy if exists "ubah anggota" on public.joins;
create policy "ubah anggota" on public.joins for update to authenticated using (uid = (select auth.uid()) or app.pemilik(pid)) with check (uid = (select auth.uid()) or app.pemilik(pid));

drop policy if exists "baca isi" on public.items;
create policy "baca isi" on public.items for select to authenticated using (pid in (select app.proyekku()));
drop policy if exists "tambah isi" on public.items;
create policy "tambah isi" on public.items for insert to authenticated with check (pid in (select app.proyekku()));
drop policy if exists "ubah isi" on public.items;
create policy "ubah isi" on public.items for update to authenticated using (pid in (select app.proyekku())) with check (pid in (select app.proyekku()));
drop policy if exists "kosongkan isi" on public.items;
create policy "kosongkan isi" on public.items for delete to authenticated using (app.pemilik(pid));

-- ---------- file: IFC, PDF, foto, dan paket model ringan. Satu folder per proyek, tidak publik
insert into storage.buckets (id, name, public, file_size_limit) values ('berkas', 'berkas', false, 52428800) on conflict (id) do nothing;
drop policy if exists "rangka baca berkas" on storage.objects;
create policy "rangka baca berkas" on storage.objects for select to authenticated using (bucket_id = 'berkas' and (storage.foldername(name))[1] in (select app.proyekku()));
drop policy if exists "rangka unggah berkas" on storage.objects;
create policy "rangka unggah berkas" on storage.objects for insert to authenticated with check (bucket_id = 'berkas' and (storage.foldername(name))[1] in (select app.proyekku()));
drop policy if exists "rangka hapus berkas" on storage.objects;
create policy "rangka hapus berkas" on storage.objects for delete to authenticated using (bucket_id = 'berkas' and app.pemilik((storage.foldername(name))[1]));

-- ---------- kabar langsung antar perangkat
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['projects','joins','items'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
