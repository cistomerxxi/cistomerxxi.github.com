import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDialogs } from "@/components/dialogs";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { formatRupiah, formatTanggal } from "@/lib/format";

type Customer = {
  id: string;
  nama: string;
  kontak: string | null;
  jumlah_transaksi: number;
  total_belanja: number;
  terakhir_beli: string | null;
};

const schema = z.object({
  nama: z.string().trim().min(1, "Nama wajib diisi"),
  kontak: z.string().trim(),
});
type FormValues = z.infer<typeof schema>;

const emptyForm: FormValues = { nama: "", kontak: "" };

export default function CustomersPage() {
  const { isAdmin } = useAuth();
  const { confirm } = useDialogs();
  const qc = useQueryClient();
  const [cari, setCari] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyForm,
  });

  const { data: customers, isPending, error, refetch } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_stats")
        .select("id, nama, kontak, jumlah_transaksi, total_belanja, terakhir_beli")
        .order("nama")
        .limit(1000);
      if (error) throw error;
      return data as Customer[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["customers"] });
    qc.invalidateQueries({ queryKey: ["sales"] });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    reset(emptyForm);
  };

  const save = useMutation<void, Error, FormValues>({
    mutationFn: async (v) => {
      const payload = { nama: v.nama, kontak: v.kontak || null };
      const { error } = editing
        ? await supabase.from("customers").update(payload).eq("id", editing.id)
        : await supabase.from("customers").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(editing ? "Pelanggan diperbarui" : "Pelanggan ditambahkan");
      refresh();
      closeForm();
    },
    onError: (e) => toast.error(friendlyError(e.message)),
  });

  const remove = useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const { error } = await supabase.from("customers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pelanggan dihapus");
      refresh();
    },
    onError: (e) => toast.error(friendlyError(e.message)),
  });

  const openNew = () => {
    setEditing(null);
    reset(emptyForm);
    setShowForm(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    reset({ nama: c.nama, kontak: c.kontak ?? "" });
    setShowForm(true);
  };

  const onDelete = async (c: Customer) => {
    const ok = await confirm({
      title: "Hapus pelanggan?",
      message: `"${c.nama}" akan dihapus. Transaksinya tetap tersimpan, hanya tanpa nama pelanggan.`,
      confirmLabel: "Hapus",
      destructive: true,
    });
    if (ok) remove.mutate(c.id);
  };

  const q = cari.trim().toLowerCase();
  const tampil = (customers ?? []).filter(
    (c) =>
      !q ||
      c.nama.toLowerCase().includes(q) ||
      (c.kontak ?? "").toLowerCase().includes(q),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pelanggan</h1>
          <p className="text-sm text-muted-foreground">
            Pelanggan tercatat otomatis saat kamu mengisi nama di penjualan.
          </p>
        </div>
        {!showForm && (
          <Button onClick={openNew}>
            <Plus /> Tambah
          </Button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit((v) => save.mutate(v))}
          className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
        >
          <h2 className="font-semibold sm:col-span-2">
            {editing ? "Ubah pelanggan" : "Pelanggan baru"}
          </h2>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nama" className="text-sm font-medium">
              Nama
            </label>
            <Input id="nama" autoFocus {...register("nama")} />
            {errors.nama && (
              <p className="text-sm text-destructive">{errors.nama.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="kontak" className="text-sm font-medium">
              Kontak (opsional)
            </label>
            <Input
              id="kontak"
              placeholder="No. HP atau alamat"
              {...register("kontak")}
            />
          </div>

          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Menyimpan..." : "Simpan"}
            </Button>
            <Button type="button" variant="outline" onClick={closeForm}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <Input
        type="search"
        placeholder="Cari nama atau kontak..."
        value={cari}
        onChange={(e) => setCari(e.target.value)}
        aria-label="Cari pelanggan"
      />

      {isPending && <ListSkeleton />}
      {error && <ErrorState message={error.message} onRetry={() => refetch()} />}

      {customers && customers.length === 0 && (
        <EmptyState
          icon={Users}
          title="Belum ada pelanggan"
          description="Pelanggan akan muncul di sini setelah kamu mengisi nama pelanggan saat mencatat penjualan, atau tambahkan sendiri."
        />
      )}

      {customers && customers.length > 0 && tampil.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Tidak ada pelanggan yang cocok dengan "{cari}".
        </p>
      )}

      {tampil.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="px-3 py-2">Nama</th>
                <th className="px-3 py-2">Kontak</th>
                <th className="px-3 py-2 text-right">Transaksi</th>
                <th className="px-3 py-2 text-right">Total belanja</th>
                <th className="px-3 py-2">Terakhir beli</th>
                {isAdmin && <th className="px-3 py-2" />}
              </tr>
            </thead>
            <tbody>
              {tampil.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="px-3 py-2">{c.nama}</td>
                  <td className="px-3 py-2">{c.kontak ?? "-"}</td>
                  <td className="px-3 py-2 text-right">{c.jumlah_transaksi}</td>
                  <td className="px-3 py-2 text-right">
                    {formatRupiah(c.total_belanja)}
                  </td>
                  <td className="px-3 py-2">
                    {c.terakhir_beli ? formatTanggal(c.terakhir_beli) : "-"}
                  </td>
                  {isAdmin && (
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah ${c.nama}`}
                          onClick={() => openEdit(c)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus ${c.nama}`}
                          onClick={() => onDelete(c)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isAdmin && (
        <p className="text-xs text-muted-foreground">
          Hanya admin yang dapat mengubah atau menghapus pelanggan.
        </p>
      )}
    </div>
  );
}
