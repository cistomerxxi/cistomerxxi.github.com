import { useState } from "react";
import { Pencil, Search } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/format";

export type PickerProduct = { id: string; nama: string; harga: number };

/**
 * Daftar produk dengan kotak cari. Produk yang diketuk langsung masuk ke penjualan,
 * lembar tetap terbuka supaya beberapa produk bisa ditambah berturut-turut.
 */
export function ProductPicker({
  open,
  onClose,
  products,
  isPending,
  isError,
  counts,
  onPick,
  onManual,
}: {
  open: boolean;
  onClose: () => void;
  products: PickerProduct[] | undefined;
  isPending: boolean;
  isError: boolean;
  /** Jumlah per id produk yang sudah ada di penjualan */
  counts: Map<string, number>;
  onPick: (p: PickerProduct) => void;
  onManual: () => void;
}) {
  const [q, setQ] = useState("");

  const close = () => {
    setQ("");
    onClose();
  };

  const keyword = q.trim().toLowerCase();
  const shown = (products ?? []).filter((p) =>
    p.nama.toLowerCase().includes(keyword),
  );

  return (
    <Sheet open={open} onClose={close} title="Pilih produk">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Cari produk"
            placeholder="Cari produk"
            autoComplete="off"
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="max-h-[50vh] overflow-y-auto">
          {isPending && (
            <p className="p-3 text-sm text-muted-foreground">Memuat produk...</p>
          )}
          {isError && (
            <p className="p-3 text-sm text-destructive">
              Produk gagal dimuat. Tutup lalu buka lagi untuk mencoba ulang.
            </p>
          )}
          {products && shown.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">
              {products.length === 0
                ? "Belum ada produk aktif."
                : "Produk tidak ditemukan."}
            </p>
          )}
          <ul className="flex flex-col">
            {shown.map((p) => {
              const n = counts.get(p.id) ?? 0;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onPick(p)}
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left hover:bg-accent"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-base">{p.nama}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatRupiah(p.harga)}
                      </span>
                    </span>
                    {n > 0 && (
                      <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                        ×{n}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-col gap-2 border-t pt-3">
          <Button type="button" variant="outline" onClick={() => { setQ(""); onManual(); }}>
            <Pencil /> Produk lain (ketik manual)
          </Button>
          <Button type="button" onClick={close}>
            Selesai
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
