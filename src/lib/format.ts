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

/** YYYY-MM-DD menjadi dd/mm/yyyy. Contoh: "2026-12-06" menjadi "06/12/2026" */
export function formatTanggal(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value;
}

/** dd/mm/yyyy menjadi YYYY-MM-DD. Kosong bila belum lengkap atau bukan tanggal yang ada (31/02/2026) */
export function parseTanggalTampil(text: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return "";
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  const ada =
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === mo - 1 &&
    dt.getUTCDate() === d;
  return ada ? `${m[3]}-${m[2]}-${m[1]}` : "";
}
