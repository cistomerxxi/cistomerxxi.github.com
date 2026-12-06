-- Produk kini memiliki merek (brand). Kunci unik: nama + brand (tanpa membedakan huruf besar/kecil),
-- supaya impor ulang file yang sama memperbarui harga, bukan menggandakan produk.
-- Sudah diterapkan ke database lewat Supabase (versi 20261206164752).
alter table public.products add column if not exists brand text;

create unique index if not exists products_nama_brand_key
  on public.products (lower(nama), lower(coalesce(brand, '')));

-- Impor daftar produk dari Excel (kolom: Name, Brand, Sales Price). Langsung disimpan:
-- produk baru ditambahkan, produk yang sudah ada (nama + brand sama) diperbarui harganya.
create or replace function public.import_products(p_rows jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  v_baru integer;
  v_diperbarui integer;
begin
  if not (select public.is_admin()) then
    raise exception 'Hanya admin yang boleh mengimpor produk';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Tidak ada baris produk untuk diimpor';
  end if;

  with src as (
    -- Bila nama + brand yang sama muncul dua kali di file, baris paling bawah yang dipakai
    select distinct on (lower(nama), lower(brand)) nama, brand, harga
    from (
      select
        trim(r->>'nama') as nama,
        coalesce(trim(r->>'brand'), '') as brand,
        (r->>'harga')::numeric as harga,
        ord
      from jsonb_array_elements(p_rows) with ordinality as t(r, ord)
    ) s
    where nama <> ''
    order by lower(nama), lower(brand), ord desc
  ), up as (
    insert into public.products (nama, brand, harga)
    select nama, nullif(brand, ''), harga from src
    on conflict (lower(nama), lower(coalesce(brand, '')))
    do update set harga = excluded.harga
    returning (xmax = 0) as inserted
  )
  select count(*) filter (where inserted), count(*) filter (where not inserted)
  into v_baru, v_diperbarui
  from up;

  return jsonb_build_object('baru', v_baru, 'diperbarui', v_diperbarui);
end;
$$;

revoke execute on function public.import_products(jsonb) from public, anon;
grant execute on function public.import_products(jsonb) to authenticated;
