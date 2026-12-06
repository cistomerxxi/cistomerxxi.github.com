import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDialogs } from "@/components/dialogs";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { formatRupiah, formatTanggal } from "@/lib/format";

type SaleRow = {
  id: string;
  nomor_transaksi: string;
  tanggal: string;
  total: number;
  metode_bayar: string | null;
  customers: { nama: string } | null;
};

export default function SalesPage() {
  const { isAdmin } = useAuth();
  const { confirm } = useDialogs();
  const qc = useQueryClient();
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");

  const { data: sales, isPending, error, refetch } = useQuery({
    queryKey: ["sales", dari, sampai],
    queryFn: async () => {
      let q = supabase
        .from("sales")
        .select("id, nomor_transaksi, tanggal, total, metode_bayar, customers(nama)")
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200);
      if (dari) q = q.gte("tanggal", dari);
      if (sampai) q = q.lte("tanggal", sampai);
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as SaleRow[];
    },
  });

  const remove = useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const { error } = await supabase.from("sales").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Penjualan dihapus");
      qc.invalidateQueries({ queryKey: ["sales"] });
    },
    onError: (e) => toast.error(friendlyError(e.message)),
  });

  const onDelete = async (s: SaleRow) => {
    const ok = await confirm({
      title: "Hapus transaksi?",
      message: `Transaksi ${s.nomor_transaksi} (${formatRupiah(s.total)}) akan dihapus dan tidak bisa dikembalikan.`,
      confirmLabel: "Hapus",
      destructive: true,
    });
    if (ok) remove.mutate(s.id);
  };

  const total = (sales ?? []).reduce((sum, s) => sum + Number(s.total), 0);
  const adaFilter = Boolean(dari || sampai);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Penjualan</h1>
        <Button asChild className="hidden md:inline-flex">
          <Link to="/penjualan/baru">
            <Plus /> Penjualan baru
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="dari" className="text-sm font-medium">
            Dari tanggal
          </label>
          <Input
            id="dari"
            type="date"
            value={dari}
            onChange={(e) => setDari(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sampai" className="text-sm font-medium">
            Sampai tanggal
          </label>
          <Input
            id="sampai"
            type="date"
            value={sampai}
            onChange={(e) => setSampai(e.target.value)}
          />
        </div>
        {adaFilter && (
          <Button
            variant="outline"
            onClick={() => {
              setDari("");
              setSampai("");
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {isPending && <ListSkeleton />}
      {error && <ErrorState message={error.message} onRetry={() => refetch()} />}

      {sales && sales.length === 0 && (
        <EmptyState
          icon={Receipt}
          title={adaFilter ? "Tidak ada penjualan pada rentang ini" : "Belum ada penjualan"}
          description={
            adaFilter
              ? "Coba ubah atau reset tanggalnya."
              : "Catat penjualan pertamamu dengan tombol + di bawah."
          }
          action={
            !adaFilter ? (
              <Button asChild>
                <Link to="/penjualan/baru">
                  <Plus /> Catat penjualan
                </Link>
              </Button>
            ) : undefined
          }
        />
      )}

      {sales && sales.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            {sales.length} transaksi, total{" "}
            <span className="font-medium text-foreground">
              {formatRupiah(total)}
            </span>
            {sales.length === 200 && " (menampilkan 200 terbaru)"}
          </p>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  <th className="px-3 py-2">Tanggal</th>
                  <th className="px-3 py-2">No. transaksi</th>
                  <th className="px-3 py-2">Pelanggan</th>
                  <th className="px-3 py-2">Bayar</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  {isAdmin && <th className="px-3 py-2" />}
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id} className="border-t">
                    <td className="px-3 py-2">{formatTanggal(s.tanggal)}</td>
                    <td className="px-3 py-2">
                      <Link
                        to={`/penjualan/${s.id}`}
                        className="font-medium underline underline-offset-4"
                      >
                        {s.nomor_transaksi}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{s.customers?.nama ?? "-"}</td>
                    <td className="px-3 py-2">{s.metode_bayar ?? "-"}</td>
                    <td className="px-3 py-2 text-right">
                      {formatRupiah(s.total)}
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus ${s.nomor_transaksi}`}
                          onClick={() => onDelete(s)}
                        >
                          <Trash2 />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
