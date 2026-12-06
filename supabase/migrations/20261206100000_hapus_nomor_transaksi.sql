-- Menghapus nomor transaksi dari penjualan.
-- PENTING: terapkan SETELAH versi aplikasi yang tidak memakai nomor transaksi ter-deploy,
-- karena aplikasi lama masih memanggil create_sale dengan nomor dan membaca kolomnya.

drop function public.create_sale(text, date, text, text, text, jsonb);

create function public.create_sale(
  p_tanggal date, p_pelanggan text, p_metode_bayar text,
  p_catatan text, p_items jsonb)
returns uuid
language plpgsql
set search_path to ''
as $function$
declare
  v_sale uuid;
  v_cust uuid;
  v_total numeric(14,2);
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Minimal satu item penjualan diperlukan';
  end if;

  if coalesce(trim(p_pelanggan), '') <> '' then
    select id into v_cust from public.customers
    where lower(nama) = lower(trim(p_pelanggan)) limit 1;
    if v_cust is null then
      insert into public.customers (nama) values (trim(p_pelanggan))
      returning id into v_cust;
    end if;
  end if;

  -- Total dihitung di awal karena staf tidak punya hak UPDATE pada tabel sales
  select coalesce(sum((i->>'qty')::numeric * (i->>'harga_satuan')::numeric), 0)
  into v_total
  from jsonb_array_elements(p_items) i;

  insert into public.sales (tanggal, customer_id, metode_bayar, catatan, total)
  values (
    coalesce(p_tanggal, current_date),
    v_cust,
    nullif(p_metode_bayar, ''),
    nullif(p_catatan, ''),
    v_total
  )
  returning id into v_sale;

  insert into public.sale_items (sale_id, product_id, nama_produk, qty, harga_satuan)
  select
    v_sale,
    nullif(i->>'product_id', '')::uuid,
    i->>'nama_produk',
    (i->>'qty')::numeric,
    (i->>'harga_satuan')::numeric
  from jsonb_array_elements(p_items) i;

  return v_sale;
end;
$function$;

revoke execute on function public.create_sale(date, text, text, text, jsonb) from public, anon;
grant execute on function public.create_sale(date, text, text, text, jsonb) to authenticated;

-- Impor: nomor_transaksi di file Excel hanya dipakai untuk mengelompokkan baris
-- menjadi satu penjualan. Tidak disimpan dan tidak ada lagi pemeriksaan data ganda.
create or replace function public.import_sales(p_nama_file text, p_rows jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  v_batch uuid;
  v_nomor text;
  v_sale uuid;
  v_cust uuid;
  v_first jsonb;
  v_total numeric(14,2);
  v_ok integer := 0;
begin
  insert into public.import_batches (nama_file, diunggah_oleh)
  values (p_nama_file, auth.uid())
  returning id into v_batch;

  for v_nomor in
    select distinct r->>'nomor_transaksi' from jsonb_array_elements(p_rows) r
  loop
    select r into v_first
    from jsonb_array_elements(p_rows) r
    where r->>'nomor_transaksi' = v_nomor
    limit 1;

    select coalesce(sum((r->>'qty')::numeric * (r->>'harga')::numeric), 0)
    into v_total
    from jsonb_array_elements(p_rows) r
    where r->>'nomor_transaksi' = v_nomor;

    v_cust := null;
    if coalesce(v_first->>'pelanggan', '') <> '' then
      select id into v_cust from public.customers
      where lower(nama) = lower(v_first->>'pelanggan') limit 1;
      if v_cust is null then
        insert into public.customers (nama) values (v_first->>'pelanggan')
        returning id into v_cust;
      end if;
    end if;

    insert into public.sales (tanggal, customer_id, metode_bayar, import_batch_id, total)
    values ((v_first->>'tanggal')::date, v_cust, v_first->>'metode_bayar', v_batch, v_total)
    returning id into v_sale;

    insert into public.sale_items (sale_id, product_id, nama_produk, qty, harga_satuan)
    select
      v_sale,
      (select p.id from public.products p
        where (coalesce(r->>'sku', '') <> '' and p.sku = r->>'sku')
           or lower(p.nama) = lower(r->>'produk')
        limit 1),
      r->>'produk',
      (r->>'qty')::numeric,
      (r->>'harga')::numeric
    from jsonb_array_elements(p_rows) r
    where r->>'nomor_transaksi' = v_nomor;

    v_ok := v_ok + 1;
  end loop;

  update public.import_batches
  set jumlah_sukses = v_ok, jumlah_gagal = 0
  where id = v_batch;

  return jsonb_build_object('batch_id', v_batch, 'sukses', v_ok, 'gagal', 0);
end;
$function$;

alter table public.sales drop column nomor_transaksi;
