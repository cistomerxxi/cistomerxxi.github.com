import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { formatRupiah, toDateString } from "@/lib/format";

export default function HomePage() {
  const { profile } = useAuth();
  const hariIni = toDateString();
  const awalBulan = hariIni.slice(0, 8) + "01";

  const { data, isPending, error } = useQuery({
    queryKey: ["sales", "ringkasan", awalBulan],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales")
        .select("tanggal, total")
        .gte("tanggal", awalBulan);
      if (error) throw error;
      const rows = data as { tanggal: string; total: number }[];
      const hari = rows.filter((r) => r.tanggal === hariIni);
      const sum = (xs: typeof rows) =>
        xs.reduce((s, r) => s + Number(r.total), 0);
      return {
        totalHari: sum(hari),
        jumlahHari: hari.length,
        totalBulan: sum(rows),
        jumlahBulan: rows.length,
      };
    },
  });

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

      {isPending && <p className="text-sm text-muted-foreground">Memuat...</p>}
      {error && <p className="text-sm text-destructive">{error.message}</p>}

      {data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Hari ini</p>
            <p className="text-2xl font-bold">{formatRupiah(data.totalHari)}</p>
            <p className="text-sm text-muted-foreground">
              {data.jumlahHari} transaksi
            </p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Bulan ini</p>
            <p className="text-2xl font-bold">{formatRupiah(data.totalBulan)}</p>
            <p className="text-sm text-muted-foreground">
              {data.jumlahBulan} transaksi
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
