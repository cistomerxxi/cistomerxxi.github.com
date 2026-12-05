const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(value: number | string | null | undefined) {
  return rupiah.format(Number(value ?? 0));
}

/** Tanggal lokal dalam format YYYY-MM-DD */
export function toDateString(d: Date = new Date()) {
  return d.toLocaleDateString("sv-SE");
}

export function formatTanggal(value: string) {
  return new Date(value + "T00:00:00").toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Contoh: TRX-20261205-142530 */
export function generateNomorTransaksi(d: Date = new Date()) {
  const tanggal = toDateString(d).replaceAll("-", "");
  const jam = d.toTimeString().slice(0, 8).replaceAll(":", "");
  return `TRX-${tanggal}-${jam}`;
}
