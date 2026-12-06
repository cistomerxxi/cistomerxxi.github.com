-- Menutup jalur tulis langsung: penjualan dan impor hanya lewat fungsi database.

create or replace function public.create_sale(
  p_nomor_transaksi text, p_tanggal date, p_pelanggan text,
  p_metode_bayar text, p_catatan text, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_sale uuid;
  v_cust uuid;
  v_total numeric(14,2);
begin
  -- SECURITY DEFINER melewati RLS, jadi akun wajib dicek di sini
  if not public.is_active() then
    raise exception 'Akun tidak aktif';
  end if;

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

  select coalesce(sum((i->>'qty')::numeric * (i->>'harga_satuan')::numeric), 0)
  into v_total
  from jsonb_array_elements(p_items) i;

  insert into public.sales (nomor_transaksi, tanggal, customer_id, metode_bayar, catatan, total, created_by)
  values (
    p_nomor_transaksi,
    coalesce(p_tanggal, current_date),
    v_cust,
    nullif(p_metode_bayar, ''),
    nullif(p_catatan, ''),
    v_total,
    auth.uid()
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

create or replace function public.import_sales(p_nama_file text, p_rows jsonb)
returns jsonb
language plpgsql
security definer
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
  v_fail integer := 0;
begin
  if not public.is_active() then
    raise exception 'Akun tidak aktif';
  end if;

  insert into public.import_batches (nama_file, diunggah_oleh)
  values (p_nama_file, auth.uid())
  returning id into v_batch;

  for v_nomor in
    select distinct r->>'nomor_transaksi' from jsonb_array_elements(p_rows) r
  loop
    if exists (select 1 from public.sales where nomor_transaksi = v_nomor) then
      v_fail := v_fail + 1;
      insert into public.import_errors (batch_id, nomor_baris, pesan)
      values (v_batch, null, 'Nomor transaksi ' || v_nomor || ' sudah ada, dilewati');
      continue;
    end if;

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

    insert into public.sales (nomor_transaksi, tanggal, customer_id, metode_bayar, import_batch_id, total, created_by)
    values (v_nomor, (v_first->>'tanggal')::date, v_cust, v_first->>'metode_bayar', v_batch, v_total, auth.uid())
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
  set jumlah_sukses = v_ok, jumlah_gagal = v_fail
  where id = v_batch;

  return jsonb_build_object('batch_id', v_batch, 'sukses', v_ok, 'gagal', v_fail);
end;
$function$;

revoke execute on function public.create_sale(text, date, text, text, text, jsonb) from public, anon;
revoke execute on function public.import_sales(text, jsonb) from public, anon;
grant execute on function public.create_sale(text, date, text, text, text, jsonb) to authenticated;
grant execute on function public.import_sales(text, jsonb) to authenticated;

drop policy sales_insert on public.sales;
drop policy sale_items_insert on public.sale_items;
drop policy import_batches_insert on public.import_batches;
drop policy import_errors_insert on public.import_errors;

drop policy import_batches_update on public.import_batches;
create policy import_batches_update_admin on public.import_batches
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
