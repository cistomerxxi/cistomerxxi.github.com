import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exportExcel, exportPdf } from "@/lib/export";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  buildReport,
  fetchItems,
  fetchSales,
  presetRange,
  type PresetKey,
} from "@/lib/reports";

const presets: { key: PresetKey; label: string }[] = [
  { key: "hari-ini", label: "Hari ini" },
  { key: "7-hari", label: "7 hari" },
  { key: "bulan-ini", label: "Bulan ini" },
  { key: "bulan-lalu", label: "Bulan lalu" },
];

const LIST_LIMIT = 100;

export default function ReportsPage() {
  const [range, setRange] = useState(() => presetRange("bulan-ini"));
  const [busy, setBusy] = useState<"excel" | "pdf" | null>(null);
  const { dari, sampai } = range;
  const rentangValid = Boolean(dari && sampai && dari <= sampai);

  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ["sales", "laporan", dari, sampai],
    enabled: rentangValid,
    queryFn: async () => {
      const [sales, items] = await Promise.all([
        fetchSales(dari, sampai),
        fetchItems(dari, sampai),
      ]);
      return buildReport(dari, sampai, sales, items);
    },
  });

  const onExport = async (kind: "excel" | "pdf") => {
    if (!data) return;
    setBusy(kind);
    try {
      if (kind === "excel") await exportExcel(data);
      else await exportPdf(data);
    } catch {
      toast.error("Gagal membuat file. Coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Laporan</h1>
        <p className="text-sm text-muted-foreground">
          Pilih periode, lalu unduh sebagai Excel atau PDF.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <Button
              key={p.key}
              size="sm"
              variant="outline"
              onClick={() => setRange(presetRange(p.key))}
            >
              {p.label}
            </Button>
          ))}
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
              onChange={(e) => setRange({ dari: e.target.value, sampai })}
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
              onChange={(e) => setRange({ dari, sampai: e.target.value })}
            />
          </div>
        </div>
        {!rentangValid && (
          <p className="text-sm text-destructive">
            Tanggal awal harus sebelum atau sama dengan tanggal akhir.
          </p>
        )}
      </div>

      {rentangValid && isPending && (
        <p className="text-sm text-muted-foreground">Memuat laporan...</p>
      )}
      {error && <p className="text-sm text-destructive">{error.message}</p>}

      {data && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => onExport("excel")}
              disabled={busy !== null || isFetching || data.jumlah === 0}
            >
              <FileSpreadsheet />
              {busy === "excel" ? "Membuat file..." : "Unduh Excel"}
            </Button>
            <Button
              variant="outline"
              onClick={() => onExport("pdf")}
              disabled={busy !== null || isFetching || data.jumlah === 0}
            >
              <FileText />
              {busy === "pdf" ? "Membuat file..." : "Unduh PDF"}
            </Button>
          </div>

          {data.jumlah === 0 ? (
            <p className="text-sm text-muted-foreground">
              Tidak ada penjualan pada periode ini.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">
                    Total penjualan
                  </p>
                  <p className="text-2xl font-bold">
                    {formatRupiah(data.total)}
                  </p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">Transaksi</p>
                  <p className="text-2xl font-bold">{data.jumlah}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <p className="text-sm text-muted-foreground">
                    Rata-rata per transaksi
                  </p>
                  <p className="text-2xl font-bold">
                    {formatRupiah(data.total / data.jumlah)}
                  </p>
                </div>
              </div>

              <section className="flex flex-col gap-2">
                <h2 className="font-semibold">Per metode bayar</h2>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted text-left">
                      <tr>
                        <th className="px-3 py-2">Metode</th>
                        <th className="px-3 py-2 text-right">Transaksi</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.byPayment.map((p) => (
                        <tr key={p.metode} className="border-t">
                          <td className="px-3 py-2">{p.metode}</td>
                          <td className="px-3 py-2 text-right">{p.jumlah}</td>
                          <td className="px-3 py-2 text-right">
                            {formatRupiah(p.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="font-semibold">Produk terlaris</h2>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted text-left">
                      <tr>
                        <th className="px-3 py-2">Produk</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Omzet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.products.slice(0, 10).map((p) => (
                        <tr key={p.nama} className="border-t">
                          <td className="px-3 py-2">{p.nama}</td>
                          <td className="px-3 py-2 text-right">{p.qty}</td>
                          <td className="px-3 py-2 text-right">
                            {formatRupiah(p.omzet)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="font-semibold">Transaksi</h2>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted text-left">
                      <tr>
                        <th className="px-3 py-2">Tanggal</th>
                        <th className="px-3 py-2">No. transaksi</th>
                        <th className="px-3 py-2">Pelanggan</th>
                        <th className="px-3 py-2">Bayar</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.sales.slice(0, LIST_LIMIT).map((s) => (
                        <tr key={s.id} className="border-t">
                          <td className="px-3 py-2">
                            {formatTanggal(s.tanggal)}
                          </td>
                          <td className="px-3 py-2">{s.nomor_transaksi}</td>
                          <td className="px-3 py-2">
                            {s.customers?.nama ?? "-"}
                          </td>
                          <td className="px-3 py-2">{s.metode_bayar ?? "-"}</td>
                          <td className="px-3 py-2 text-right">
                            {formatRupiah(s.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {data.sales.length > LIST_LIMIT && (
                  <p className="text-xs text-muted-foreground">
                    Menampilkan {LIST_LIMIT} dari {data.sales.length} transaksi.
                    File Excel dan PDF memuat semuanya.
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
