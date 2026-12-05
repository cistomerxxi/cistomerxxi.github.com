import { Link, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import {
  formatRupiah,
  generateNomorTransaksi,
  toDateString,
} from "@/lib/format";

type Product = { id: string; nama: string; harga: number };

const itemSchema = z.object({
  product_id: z.string(),
  nama_produk: z.string().trim().min(1, "Nama produk wajib diisi"),
  qty: z
    .number({ invalid_type_error: "Qty harus berupa angka" })
    .positive("Qty harus lebih dari 0"),
  harga_satuan: z
    .number({ invalid_type_error: "Harga harus berupa angka" })
    .min(0, "Harga tidak boleh negatif"),
});

const schema = z.object({
  nomor_transaksi: z.string().trim().min(1, "Nomor transaksi wajib diisi"),
  tanggal: z.string().min(1, "Tanggal wajib diisi"),
  pelanggan: z.string().trim(),
  metode_bayar: z.string(),
  catatan: z.string().trim(),
  items: z.array(itemSchema).min(1, "Minimal satu item"),
});
type FormValues = z.infer<typeof schema>;

const emptyItem = { product_id: "", nama_produk: "", qty: 1, harga_satuan: 0 };

const selectClass =
  "h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function NewSalePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      nomor_transaksi: generateNomorTransaksi(),
      tanggal: toDateString(),
      pelanggan: "",
      metode_bayar: "Tunai",
      catatan: "",
      items: [emptyItem],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  const total = (items ?? []).reduce(
    (sum, i) => sum + (Number(i?.qty) || 0) * (Number(i?.harga_satuan) || 0),
    0,
  );

  const { data: products } = useQuery({
    queryKey: ["products", "aktif"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, nama, harga")
        .eq("aktif", true)
        .order("nama");
      if (error) throw error;
      return data as Product[];
    },
  });

  const save = useMutation<string, Error, FormValues>({
    mutationFn: async (v) => {
      const { data, error } = await supabase.rpc("create_sale", {
        p_nomor_transaksi: v.nomor_transaksi,
        p_tanggal: v.tanggal,
        p_pelanggan: v.pelanggan,
        p_metode_bayar: v.metode_bayar,
        p_catatan: v.catatan,
        p_items: v.items.map((i) => ({
          product_id: i.product_id,
          nama_produk: i.nama_produk,
          qty: i.qty,
          harga_satuan: i.harga_satuan,
        })),
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      toast.success("Penjualan tersimpan");
      qc.invalidateQueries({ queryKey: ["sales"] });
      navigate("/penjualan");
    },
    onError: (e) =>
      toast.error(
        e.message.includes("sales_nomor_transaksi_key")
          ? "Nomor transaksi sudah dipakai"
          : e.message,
      ),
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Penjualan baru</h1>

      <form
        onSubmit={handleSubmit((v) => save.mutate(v))}
        className="flex flex-col gap-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nomor" className="text-sm font-medium">
              Nomor transaksi
            </label>
            <Input id="nomor" {...register("nomor_transaksi")} />
            {errors.nomor_transaksi && (
              <p className="text-sm text-destructive">
                {errors.nomor_transaksi.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tanggal" className="text-sm font-medium">
              Tanggal
            </label>
            <Input id="tanggal" type="date" {...register("tanggal")} />
            {errors.tanggal && (
              <p className="text-sm text-destructive">
                {errors.tanggal.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pelanggan" className="text-sm font-medium">
              Pelanggan (opsional)
            </label>
            <Input id="pelanggan" {...register("pelanggan")} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="metode" className="text-sm font-medium">
              Metode bayar
            </label>
            <select id="metode" className={selectClass} {...register("metode_bayar")}>
              <option>Tunai</option>
              <option>Transfer</option>
              <option>QRIS</option>
              <option>Lainnya</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="catatan" className="text-sm font-medium">
              Catatan (opsional)
            </label>
            <Input id="catatan" {...register("catatan")} />
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Item</h2>

          {fields.map((field, index) => {
            const itemErrors = errors.items?.[index];
            return (
              <div
                key={field.id}
                className="grid gap-3 rounded-lg border p-3 sm:grid-cols-12"
              >
                <div className="flex flex-col gap-1.5 sm:col-span-3">
                  <label className="text-xs text-muted-foreground">
                    Pilih produk
                  </label>
                  <select
                    className={selectClass}
                    {...register(`items.${index}.product_id`, {
                      onChange: (e) => {
                        const p = products?.find((x) => x.id === e.target.value);
                        if (p) {
                          setValue(`items.${index}.nama_produk`, p.nama, {
                            shouldValidate: true,
                          });
                          setValue(`items.${index}.harga_satuan`, p.harga);
                        }
                      },
                    })}
                  >
                    <option value="">Produk lain (ketik manual)</option>
                    {products?.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-3">
                  <label className="text-xs text-muted-foreground">
                    Nama produk
                  </label>
                  <Input {...register(`items.${index}.nama_produk`)} />
                  {itemErrors?.nama_produk && (
                    <p className="text-sm text-destructive">
                      {itemErrors.nama_produk.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label className="text-xs text-muted-foreground">Qty</label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    {...register(`items.${index}.qty`, { valueAsNumber: true })}
                  />
                  {itemErrors?.qty && (
                    <p className="text-sm text-destructive">
                      {itemErrors.qty.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-3">
                  <label className="text-xs text-muted-foreground">
                    Harga satuan
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    {...register(`items.${index}.harga_satuan`, {
                      valueAsNumber: true,
                    })}
                  />
                  {itemErrors?.harga_satuan && (
                    <p className="text-sm text-destructive">
                      {itemErrors.harga_satuan.message}
                    </p>
                  )}
                </div>

                <div className="flex items-end justify-end sm:col-span-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Hapus item"
                    disabled={fields.length === 1}
                    onClick={() => remove(index)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            );
          })}

          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => append(emptyItem)}
            >
              <Plus /> Tambah item
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-muted p-4">
          <span className="font-medium">Total</span>
          <span className="text-xl font-bold">{formatRupiah(total)}</span>
        </div>

        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Menyimpan..." : "Simpan penjualan"}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link to="/penjualan">Batal</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
