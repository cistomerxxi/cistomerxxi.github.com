import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Plus, Receipt, Search, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Sheet } from "@/components/sheet";
import { useDialogs } from "@/components/dialogs";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/states";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { formatRupiah, formatTanggal, toDateString } from "@/lib/format";

type SaleRow = {
  id: string;
  nomor_transaksi: string;
  tanggal: string;
  total: number;
  metode_bayar: string | null;
  catatan: string | null;
  customers: { nama: string } | null;
};

type SaleItem = { nama_produk: string; qty: number; harga_satuan: number };

const PAGE_SIZE = 30;

const PRESETS = [
  { key: "hari-ini", label: "Hari ini" },
  { key: "7-hari", label: "7 hari" },
  { key: "bulan-ini", label: "Bulan ini" },
  { key: "semua", label: "Semua" },
] as const;

function presetRange(key: string): { dari: string; sampai: string } {
  const now = new Date();
  const hariIni = toDateString(now);
  if (key === "hari-ini") return { dari: hariIni, sampai: hariIni };
  if (key === "7-hari") {
    const awal = new Date(now);
    awal.setDate(awal.getDate() - 6);
    return { dari: toDateString(awal), sampai: hariIni };
  }
  if (key === "bulan-ini") {
    const awal = new Date(now.getFullYear(), now.getMonth(), 1);
    return { dari: toDateString(awal), sampai: hariIni };
  }
  return { dari: "", sampai: "" };
}

export default function SalesPage() {
  const { isAdmin } = useAuth();
  const { confirm } = useDialogs();
  const qc = useQueryClient();

  // Filter disimpan di alamat halaman supaya tidak hilang saat kembali dari halaman lain
  const [params, setParams] = useSearchParams();
  const dari = params.get("dari") ?? "";
  const sampai = params.get("sampai") ?? "";
  const cari = params.get("cari") ?? "";

  const setFilter = (patch: Record<string, string>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );

  const [detail, setDetail] = useState<SaleRow | null>(null);

  const rentangTerbalik = Boolean(dari && sampai && dari > sampai);
  const presetAktif =
    PRESETS.find((p) => {
      const r = presetRange(p.key);
      return r.dari === dari && r.sampai === sampai;
    })?.key ?? "";

  const sales = useInfiniteQuery({
    queryKey: ["sales", "list", dari, sampai],
    enabled: !rentangTerbalik,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = supabase
        .from("sales")
        .select(
          "id, nomor_transaksi, tanggal, total, metode_bayar, catatan, customers(nama)",
          { count: "exact" },
        )
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1);
      if (dari) query = query.gte("tanggal", dari);
      if (sampai) query = query.lte("tanggal", sampai);
      const { data, error, count } = await query;
      if (error) throw error;
      return {
        rows: (data ?? []) as unknown as SaleRow[],
        count: count ?? 0,
      };
    },
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.rows.length, 0);
      return last.rows.length > 0 && loaded < last.count ? loaded : undefined;
    },
  });

  const rows = sales.data?.pages.flatMap((p) => p.rows) ?? [];
  const count = sales.data?.pages[0]?.count ?? 0;

  const kata = cari.trim().toLowerCase();
  const shown = kata
    ? rows.filter(
        (s) =>
          s.nomor_transaksi.toLowerCase().includes(kata) ||
          (s.customers?.nama ?? "").toLowerCase().includes(kata) ||
          (s.metode_bayar ?? "").toLowerCase().includes(kata),
      )
    : rows;
  const total = rows.reduce((sum, s) => sum + Number(s.total), 0);
  const adaFilter = Boolean(dari || sampai || kata);

  const itemsQuery = useQuery({
    queryKey: ["sale-items", detail?.id],
    enabled: Boolean(detail),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sale_items")
        .select("nama_produk, qty, harga_satuan")
        .eq("sale_id", detail!.id);
      if (error) throw error;
      return (data ?? []) as SaleItem[];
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

  const bagikan = async (s: SaleRow, items: SaleItem[]) => {
    const teks = [
      `Struk ${s.nomor_transaksi}`,
      formatTanggal(s.tanggal),
      ...(s.customers?.nama ? [`Pelanggan: ${s.customers.nama}`] : []),
      "",
      ...items.map(
        (i) =>
          `${i.nama_produk}  ${i.qty} x ${formatRupiah(i.harga_satuan)} = ${formatRupiah(Number(i.qty) * Number(i.harga_satuan))}`,
      ),
      "",
      `Total: ${formatRupiah(s.total)}`,
      ...(s.metode_bayar ? [`Bayar: ${s.metode_bayar}`] : []),
    ].join("\n");

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `Struk ${s.nomor_transaksi}`, text: teks });
        return;
      }
      await navigator.clipboard.writeText(teks);
      toast.success("Struk disalin");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("Struk tidak bisa dibagikan");
    }
  };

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

      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Cari transaksi"
            placeholder="Cari nomor, pelanggan, atau metode bayar"
            autoComplete="off"
            className="pl-9"
            value={cari}
            onChange={(e) => setFilter({ cari: e.target.value })}
          />
        </div>

        <ToggleGroup
          type="single"
          aria-label="Rentang cepat"
          value={presetAktif}
          onValueChange={(v) => {
            if (v) setFilter(presetRange(v));
          }}
        >
          {PRESETS.map((p) => (
            <ToggleGroupItem key={p.key} value={p.key}>
              {p.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="dari" className="text-sm font-medium">
              Dari tanggal
            </label>
            <Input
              id="dari"
              type="date"
              value={dari}
              onChange={(e) => setFilter({ dari: e.target.value })}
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
              onChange={(e) => setFilter({ sampai: e.target.value })}
            />
          </div>
        </div>

        {rentangTerbalik && (
          <p className="text-sm text-destructive">
            Tanggal awal harus sebelum atau sama dengan tanggal akhir.
          </p>
        )}

        {adaFilter && (
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFilter({ dari: "", sampai: "", cari: "" })}
            >
              Reset filter
            </Button>
          </div>
        )}
      </div>

      {!rentangTerbalik && sales.isPending && <ListSkeleton />}
      {sales.error && (
        <ErrorState message={sales.error.message} onRetry={() => sales.refetch()} />
      )}

      {sales.data && rows.length === 0 && (
        <EmptyState
          icon={Receipt}
          title={dari || sampai ? "Tidak ada penjualan pada rentang ini" : "Belum ada penjualan"}
          description={
            dari || sampai
              ? "Coba ubah rentang tanggalnya atau pilih Semua."
              : "Catat penjualan pertamamu dengan tombol + di bawah."
          }
          action={
            !(dari || sampai) ? (
              <Button asChild>
                <Link to="/penjualan/baru">
                  <Plus /> Catat penjualan
                </Link>
              </Button>
            ) : undefined
          }
        />
      )}

      {rows.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            {sales.hasNextPage
              ? `${rows.length} dari ${count} transaksi dimuat, total `
              : `${count} transaksi, total `}
            <span className="font-medium text-foreground">
              {formatRupiah(total)}
            </span>
            {kata && ` (${shown.length} cocok dengan "${cari.trim()}")`}
          </p>

          {shown.length === 0 && (
            <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              Tidak ada transaksi yang cocok.
              {sales.hasNextPage && " Muat transaksi lain di bawah untuk mencari lebih jauh."}
            </p>
          )}

          {/* HP: kartu yang bisa diketuk */}
          <ul className="flex flex-col gap-2 md:hidden">
            {shown.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setDetail(s)}
                  className="flex w-full flex-col gap-1 rounded-lg border p-3 text-left hover:bg-accent/50"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-medium">
                      {s.nomor_transaksi}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatRupiah(s.total)}
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatTanggal(s.tanggal)}
                    {s.customers?.nama ? ` · ${s.customers.nama}` : ""}
                    {s.metode_bayar ? ` · ${s.metode_bayar}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Komputer: tabel, baris bisa diklik untuk melihat rincian */}
          {shown.length > 0 && (
            <div className="hidden overflow-x-auto rounded-lg border md:block">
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
                  {shown.map((s) => (
                    <tr
                      key={s.id}
                      className="cursor-pointer border-t hover:bg-accent/50"
                      onClick={() => setDetail(s)}
                    >
                      <td className="px-3 py-2">{formatTanggal(s.tanggal)}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          className="text-left font-medium underline-offset-2 hover:underline"
                        >
                          {s.nomor_transaksi}
                        </button>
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
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(s);
                            }}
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
          )}

          {sales.hasNextPage && (
            <Button
              variant="outline"
              disabled={sales.isFetchingNextPage}
              onClick={() => sales.fetchNextPage()}
            >
              {sales.isFetchingNextPage ? "Memuat..." : "Muat lebih banyak"}
            </Button>
          )}
        </>
      )}

      <Sheet
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.nomor_transaksi ?? ""}
      >
        {detail && (
          <div className="flex flex-col gap-4">
            <div className="text-sm text-muted-foreground">
              <p>
                {formatTanggal(detail.tanggal)}
                {detail.metode_bayar ? ` · ${detail.metode_bayar}` : ""}
              </p>
              {detail.customers?.nama && <p>Pelanggan: {detail.customers.nama}</p>}
              {detail.catatan && <p>Catatan: {detail.catatan}</p>}
            </div>

            <div className="max-h-[40vh] overflow-y-auto">
              {itemsQuery.isPending && (
                <p className="text-sm text-muted-foreground">Memuat item...</p>
              )}
              {itemsQuery.isError && (
                <p className="text-sm text-destructive">
                  Item gagal dimuat. Tutup lalu buka lagi untuk mencoba ulang.
                </p>
              )}
              {itemsQuery.data && itemsQuery.data.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Transaksi ini tidak punya rincian item.
                </p>
              )}
              <ul className="flex flex-col divide-y">
                {itemsQuery.data?.map((i, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate">{i.nama_produk}</p>
                      <p className="text-sm text-muted-foreground">
                        {i.qty} × {formatRupiah(i.harga_satuan)}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium">
                      {formatRupiah(Number(i.qty) * Number(i.harga_satuan))}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between border-t pt-3">
              <span className="font-medium">Total</span>
              <span className="text-xl font-bold">
                {formatRupiah(detail.total)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                disabled={!itemsQuery.data}
                onClick={() => itemsQuery.data && bagikan(detail, itemsQuery.data)}
              >
                <Share2 /> Bagikan struk
              </Button>
              {isAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  onClick={() => {
                    const s = detail;
                    setDetail(null);
                    onDelete(s);
                  }}
                >
                  <Trash2 /> Hapus transaksi
                </Button>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
