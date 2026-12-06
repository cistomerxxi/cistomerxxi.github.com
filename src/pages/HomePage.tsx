import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { formatRupiah, formatTanggal, toDateString } from "@/lib/format";
import {
  addDays,
  dailyTotals,
  fetchItems,
  fetchSales,
  sumTotal,
  topProducts,
  type DayPoint,
} from "@/lib/reports";
import { cn } from "@/lib/utils";

const compact = new Intl.NumberFormat("id-ID", { notation: "compact" });

export default function HomePage() {
  const { profile } = useAuth();
  const [hari, setHari] = useState<7 | 30>(7);

  const today = toDateString();
  const awalBulan = today.slice(0, 8) + "01";
  const awal7 = addDays(today, -6);
  const awalGrafik = addDays(today, -(hari - 1));
  // Satu pengambilan data cukup untuk kartu ringkasan dan grafik
  const awalData = [awalBulan, addDays(today, -29)].sort()[0];

  const salesQ = useQuery({
    queryKey: ["sales", "dashboard", awalData, today],
    queryFn: () => fetchSales(awalData, today),
  });

  const itemsQ = useQuery({
    queryKey: ["sales", "dashboard-items", awalGrafik, today],
    queryFn: () => fetchItems(awalGrafik, today),
  });

  const sales = salesQ.data ?? [];
  const kartu = [
    { label: "Hari ini", rows: sales.filter((s) => s.tanggal === today) },
    { label: "7 hari terakhir", rows: sales.filter((s) => s.tanggal >= awal7) },
    { label: "Bulan ini", rows: sales.filter((s) => s.tanggal >= awalBulan) },
  ];

  const chart = dailyTotals(
    sales.filter((s) => s.tanggal >= awalGrafik),
    awalGrafik,
    today,
  );
  const produk = topProducts(itemsQ.data ?? []).slice(0, 5);
  const maxOmzet = produk[0]?.omzet ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Halo{profile?.nama ? `, ${profile.nama}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan penjualan toko.
          </p>
        </div>
        <Button asChild>
          <Link to="/penjualan/baru">
            <Plus /> Penjualan baru
          </Link>
        </Button>
      </div>

      {salesQ.isPending && (
        <p className="text-sm text-muted-foreground">Memuat...</p>
      )}
      {salesQ.error && (
        <p className="text-sm text-destructive">{salesQ.error.message}</p>
      )}

      {salesQ.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {kartu.map((k) => (
              <div key={k.label} className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">{k.label}</p>
                <p className="text-2xl font-bold">
                  {formatRupiah(sumTotal(k.rows))}
                </p>
                <p className="text-sm text-muted-foreground">
                  {k.rows.length} transaksi
                </p>
              </div>
            ))}
          </div>

          <section className="rounded-lg border p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold">Tren penjualan harian</h2>
              <div className="flex gap-1">
                {([7, 30] as const).map((n) => (
                  <Button
                    key={n}
                    size="sm"
                    variant={hari === n ? "default" : "outline"}
                    onClick={() => setHari(n)}
                  >
                    {n} hari
                  </Button>
                ))}
              </div>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    interval="preserveStartEnd"
                    fontSize={12}
                  />
                  <YAxis
                    tickFormatter={(v) => compact.format(Number(v))}
                    width={48}
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <Tooltip
                    formatter={(v) => formatRupiah(Number(v))}
                    labelFormatter={(_, p) => {
                      const t = (p?.[0]?.payload as DayPoint | undefined)
                        ?.tanggal;
                      return t ? formatTanggal(t) : "";
                    }}
                  />
                  <Bar
                    dataKey="total"
                    name="Penjualan"
                    fill="#0f172a"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-lg border p-4">
            <h2 className="mb-3 font-semibold">
              Produk terlaris ({hari} hari terakhir)
            </h2>
            {itemsQ.isPending && (
              <p className="text-sm text-muted-foreground">Memuat...</p>
            )}
            {itemsQ.data && produk.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Belum ada penjualan pada periode ini.
              </p>
            )}
            <ol className="flex flex-col gap-3">
              {produk.map((p, i) => (
                <li key={p.nama} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      {i + 1}. {p.nama}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {p.qty} terjual · {formatRupiah(p.omzet)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className={cn("h-2 rounded-full bg-primary")}
                      style={{
                        width: `${maxOmzet ? (p.omzet / maxOmzet) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
