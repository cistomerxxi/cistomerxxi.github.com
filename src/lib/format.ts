const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const angka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

export function formatRupiah(value: number | string | null | undefined) {
  return rupiah.format(Number(value ?? 0));
}

/** Angka dengan pemisah ribuan titik tanpa simbol mata uang. Contoh: 1500000 menjadi "1.500.000" */
export function formatAngka(value: number | string | null | undefined) {
  return angka.format(Number(value) || 0);
}

/** Ambil angkanya saja dari teks isian. Contoh: "1.500.000" menjadi 1500000 (rupiah bulat, maksimal 12 digit) */
export function parseAngka(text: string) {
  const digits = text.replace(/\D/g, "").slice(0, 12);
  return digits === "" ? 0 : Number(digits);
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
