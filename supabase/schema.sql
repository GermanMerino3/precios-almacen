-- Esquema de la base de precios. Pegar completo en Supabase > SQL Editor.
create extension if not exists pgcrypto with schema extensions;

create table if not exists products (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) > 0),
  price integer not null check (price >= 0 and price <= 1000000),
  unit text check (unit in ('kg', '2x')),
  section text not null check (section in (
    'estante-1', 'cooler-bebidas', 'estante-2', 'estante-3', 'estante-4',
    'pan-ideal', 'confites', 'congelados', 'helados', 'cooler-caja')),
  tags text not null default '',
  image_url text,
  updated_at timestamptz not null default now()
);

alter table products enable row level security;
grant select on products to anon, authenticated; -- por si el proyecto no expone tablas nuevas solo
drop policy if exists "leer precios" on products;
create policy "leer precios" on products for select to anon, authenticated using (true);

-- El código del local, solo como hash. Sin políticas: nadie lo lee desde afuera.
create table if not exists app_secret (
  id int primary key default 1 check (id = 1),
  pin_hash text not null
);
alter table app_secret enable row level security;
revoke all on app_secret from anon, authenticated;

create or replace function _check_pin(pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from app_secret where pin_hash = crypt(pin, pin_hash)) then
    perform pg_sleep(0.5); -- frena a quien intente adivinar
    raise exception 'codigo_incorrecto' using errcode = '28P01';
  end if;
end $$;

create or replace function save_product(pin text, p jsonb) returns products
language plpgsql security definer set search_path = public, extensions as $$
declare r products;
begin
  perform _check_pin(pin);
  if p->>'id' is null then
    insert into products (name, price, unit, section, tags, image_url)
    values (trim(p->>'name'), (p->>'price')::int, p->>'unit', p->>'section',
            coalesce(p->>'tags', ''), p->>'image_url')
    returning * into r;
  else
    -- Solo cambia las claves que vienen en p (la foto llega sola, por ejemplo).
    update products set
      name      = case when p ? 'name'      then trim(p->>'name')          else name end,
      price     = case when p ? 'price'     then (p->>'price')::int        else price end,
      unit      = case when p ? 'unit'      then p->>'unit'                else unit end,
      section   = case when p ? 'section'   then p->>'section'             else section end,
      tags      = case when p ? 'tags'      then coalesce(p->>'tags', '')  else tags end,
      image_url = case when p ? 'image_url' then p->>'image_url'           else image_url end,
      updated_at = now()
    where id = (p->>'id')::bigint
    returning * into r;
    if not found then
      raise exception 'no_existe' using errcode = 'P0002';
    end if;
  end if;
  return r;
end $$;

create or replace function delete_product(pin text, product_id bigint) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _check_pin(pin);
  delete from products where id = product_id;
end $$;

revoke execute on function _check_pin(text) from public, anon, authenticated;
revoke execute on function save_product(text, jsonb), delete_product(text, bigint) from public;
grant execute on function save_product(text, jsonb), delete_product(text, bigint) to anon, authenticated;

-- Fotos: lectura pública, subida anónima solo JPEG de hasta 300 KB, sin borrar ni reemplazar.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 307200, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "subir fotos" on storage.objects;
create policy "subir fotos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'fotos');
