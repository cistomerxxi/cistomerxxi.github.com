import type { CellValue, Workbook } from "exceljs";
import { z } from "zod";

export const MAX_ROWS = 5000;

export type ImportRow = {
  baris: number;
  tanggal: string;
  nomor_transaksi: string;
  produk: string;
  sku: string;
  qty: number;
  harga: number;
  pelanggan: string;
  metode_bayar: string;
};

export type RowStatus = "valid" | "error" | "skipped";

export type ParsedRow = {
  baris: number;
  nomor: string;
  tanggal: string;
  produk: string;
  qty: string;
  harga: string;
  status: RowStatus;
  errors: string[];
  data: ImportRow | null;
};

export type ParseResult = { rows: ParsedRow[]; headerError: string | null };

type FieldKey =
  | "tanggal"
  | "nomor_transaksi"
  | "produk"
  | "sku"
  | "qty"
  | "harga"
  | "pelanggan"
  | "metode_bayar";

const ALL: FieldKey[] = [
  "tanggal",
  "nomor_transaksi",
  "produk",
  "sku",
  "qty",
  "harga",
  "pelanggan",
  "metode_bayar",
];

const REQUIRED: { key: FieldKey; label: string }[] = [
  { key: "tanggal", label: "Tanggal" },
  { key: "nomor_transaksi", label: "No Transaksi" },
  { key: "produk", label: "Produk" },
  { key: "qty", label: "Qty" },
  { key: "harga", label: "Harga" },
];

// Nama kolom dinormalkan: huruf kecil, hanya a-z ("No. Transaksi" -> "notransaksi")
const ALIASES: Record<FieldKey, string[]> = {
  tanggal: ["tanggal", "tgl"],
  nomor_transaksi: ["notransaksi", "nomortransaksi", "nomor", "notrx"],
  produk: ["produk", "namaproduk", "barang"],
  sku: ["sku", "kode", "kodeproduk"],
  qty: ["qty", "jumlah", "kuantitas"],
  harga: ["harga", "hargasatuan"],
  pelanggan: ["pelanggan", "customer", "namapelanggan"],
  metode_bayar: ["metodebayar", "metode", "pembayaran"],
};

const rowSchema = z.object({
  tanggal: z
    .string()
    .min(1, "Tanggal tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY)"),
  nomor_transaksi: z.string().trim().min(1, "No Transaksi wajib diisi"),
  produk: z.string().trim().min(1, "Produk wajib diisi"),
  sku: z.string().trim(),
  qty: z
    .number({
      required_error: "Qty wajib diisi",
      invalid_type_error:
        "Qty harus berupa angka tanpa pemisah ribuan (1500; desimal: 2,5)",
    })
    .positive("Qty harus lebih dari 0"),
  harga: z
    .number({
      required_error: "Harga wajib diisi",
      invalid_type_error:
        "Harga harus berupa angka (15000 atau 15.000; desimal: 2,5)",
    })
    .min(0, "Harga tidak boleh negatif"),
  pelanggan: z.string().trim(),
  metode_bayar: z.string().trim(),
});

type Primitive = string | number | Date | null;

async function loadExcelJS() {
  const mod = await import("exceljs");
  return ((mod as unknown as { default?: typeof mod }).default ??
    mod) as typeof mod;
}

function prim(v: CellValue): Primitive {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return String(v);
  const o = v as unknown as Record<string, unknown>;
  if ("result" in o) return prim(o.result as CellValue);
  if (Array.isArray(o.richText)) {
    return (o.richText as { text: string }[]).map((t) => t.text).join("");
  }
  if (typeof o.text === "string") return o.text;
  return null;
}

function normalizeHeader(v: Primitive) {
  return String(v ?? "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

function isRealDate(y: number, m: number, d: number) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Mengembalikan YYYY-MM-DD, atau "" bila tidak valid */
function parseTanggal(v: Primitive): string {
  if (v === null) return "";
  if (v instanceof Date) {
    return isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10);
  }
  if (typeof v === "number") return "";
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return isRealDate(y, mo, d)
      ? `${m[1]}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      : "";
  }
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (m) {
    const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return isRealDate(y, mo, d)
      ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      : "";
  }
  return "";
}

function toText(v: Primitive): string {
  if (v === null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

/**
 * Angka dari sel. Sel angka dipakai apa adanya. Sel teks dibaca dengan format
 * Indonesia: titik = pemisah ribuan, koma = desimal (maksimal 2 angka).
 * Titik ribuan hanya diterima bila allowThousands (untuk harga), karena pada
 * qty "1.500" bisa berarti 1,5 atau 1500. Teks lain menghasilkan NaN (ditolak).
 */
export function toNumber(
  v: Primitive,
  allowThousands = false,
): number | undefined {
  if (v === null) return undefined;
  if (typeof v === "number") return v;
  if (v instanceof Date) return NaN;
  const s = v.trim();
  if (s === "") return undefined;
  if (/^\d+(,\d{1,2})?$/.test(s)) return Number(s.replace(",", "."));
  if (allowThousands && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    return Number(s.replaceAll(".", ""));
  }
  return NaN;
}

export async function parseSalesWorkbook(file: File): Promise<ParseResult> {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());

  const ws = wb.worksheets[0];
  if (!ws) return { rows: [], headerError: "File tidak memiliki sheet." };

  const colIndex: Partial<Record<FieldKey, number>> = {};
  ws.getRow(1).eachCell((cell, col) => {
    const name = normalizeHeader(prim(cell.value));
    for (const key of ALL) {
      if (!colIndex[key] && ALIASES[key].includes(name)) colIndex[key] = col;
    }
  });

  const missing = REQUIRED.filter((r) => !colIndex[r.key]).map((r) => r.label);
  if (missing.length > 0) {
    return {
      rows: [],
      headerError: `Kolom wajib tidak ditemukan di baris pertama: ${missing.join(", ")}. Gunakan template yang disediakan.`,
    };
  }
  if (ws.rowCount - 1 > MAX_ROWS) {
    return {
      rows: [],
      headerError: `Maksimal ${MAX_ROWS} baris per impor. Pecah file menjadi beberapa bagian.`,
    };
  }

  const rows: ParsedRow[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const raw = {} as Record<FieldKey, Primitive>;
    for (const k of ALL) {
      const idx = colIndex[k];
      raw[k] = idx ? prim(row.getCell(idx).value) : null;
    }
    if (ALL.every((k) => raw[k] === null || raw[k] === "")) continue;

    const tanggal = parseTanggal(raw.tanggal);
    const candidate = {
      tanggal,
      nomor_transaksi: toText(raw.nomor_transaksi),
      produk: toText(raw.produk),
      sku: toText(raw.sku),
      qty: toNumber(raw.qty),
      harga: toNumber(raw.harga, true),
      pelanggan: toText(raw.pelanggan),
      metode_bayar: toText(raw.metode_bayar),
    };
    const res = rowSchema.safeParse(candidate);

    rows.push({
      baris: r,
      nomor: candidate.nomor_transaksi,
      tanggal: tanggal || toText(raw.tanggal),
      produk: candidate.produk,
      qty: toText(raw.qty),
      harga: toText(raw.harga),
      status: res.success ? "valid" : "error",
      errors: res.success ? [] : res.error.issues.map((i) => i.message),
      data: res.success ? { baris: r, ...res.data } : null,
    });
  }

  // Pemeriksaan per transaksi: tanggal harus sama, dan satu baris bermasalah
  // membuat seluruh transaksi dilewati agar tidak tersimpan setengah-setengah.
  const byNomor = new Map<string, ParsedRow[]>();
  for (const r of rows) {
    if (!r.nomor) continue;
    const g = byNomor.get(r.nomor);
    if (g) g.push(r);
    else byNomor.set(r.nomor, [r]);
  }
  for (const group of byNomor.values()) {
    const first = group.find((g) => g.data);
    if (first?.data) {
      for (const g of group) {
        if (g.data && g.data.tanggal !== first.data.tanggal) {
          g.status = "error";
          g.errors.push("Tanggal berbeda dengan baris lain pada transaksi yang sama");
          g.data = null;
        }
      }
    }
    if (group.some((g) => g.status === "error")) {
      for (const g of group) {
        if (g.status === "valid") {
          g.status = "skipped";
          g.errors.push("Dilewati: ada baris lain pada transaksi ini yang bermasalah");
        }
      }
    }
  }

  return { rows, headerError: null };
}

async function saveWorkbook(wb: Workbook, filename: string) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer as unknown as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadTemplate() {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Penjualan");

  ws.columns = [
    { header: "Tanggal", key: "tanggal", width: 14 },
    { header: "No Transaksi", key: "nomor", width: 20 },
    { header: "Produk", key: "produk", width: 28 },
    { header: "SKU", key: "sku", width: 14 },
    { header: "Qty", key: "qty", width: 8 },
    { header: "Harga", key: "harga", width: 14 },
    { header: "Pelanggan", key: "pelanggan", width: 22 },
    { header: "Metode Bayar", key: "metode", width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.getColumn("tanggal").numFmt = "yyyy-mm-dd";

  const now = new Date();
  const tgl = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
  );
  ws.addRow({
    tanggal: tgl,
    nomor: "CONTOH-001",
    produk: "Contoh produk A",
    sku: "A-001",
    qty: 2,
    harga: 15000,
    pelanggan: "Budi",
    metode: "Tunai",
  });
  ws.addRow({
    tanggal: tgl,
    nomor: "CONTOH-001",
    produk: "Contoh produk B",
    sku: "",
    qty: 1,
    harga: 8000,
    pelanggan: "Budi",
    metode: "Tunai",
  });
  ws.addRow({
    tanggal: tgl,
    nomor: "CONTOH-002",
    produk: "Contoh produk A",
    sku: "A-001",
    qty: 3,
    harga: 15000,
    pelanggan: "",
    metode: "QRIS",
  });

  const help = wb.addWorksheet("Petunjuk");
  help.columns = [{ width: 100 }];
  [
    "PETUNJUK PENGISIAN",
    "1. Hapus tiga baris contoh (CONTOH-001 dan CONTOH-002) sebelum mengunggah.",
    "2. Satu baris = satu item. Satu transaksi dengan beberapa item memakai No Transaksi yang sama di setiap barisnya. Kolom ini hanya untuk mengelompokkan baris saat impor dan tidak disimpan.",
    "3. Kolom wajib: Tanggal, No Transaksi, Produk, Qty, Harga. Kolom SKU, Pelanggan, dan Metode Bayar boleh kosong.",
    "4. Format tanggal: YYYY-MM-DD (2026-12-05) atau DD/MM/YYYY (05/12/2026), atau sel tanggal biasa di Excel.",
    "5. Semua baris dalam satu transaksi harus bertanggal sama.",
    "6. Qty lebih dari 0, tanpa pemisah ribuan. Harga tanpa simbol Rp (15000 atau 15.000). Desimal memakai koma (2,5).",
    "7. Produk dicocokkan dengan master produk lewat SKU atau nama. Bila tidak cocok, nama tetap disimpan apa adanya.",
    "8. Impor tidak memeriksa data ganda: mengunggah file yang sama dua kali menyimpan datanya dua kali. Impor yang salah bisa dibatalkan di Riwayat impor.",
    "9. Maksimal 5000 baris per file.",
  ].forEach((t, i) => {
    const row = help.addRow([t]);
    if (i === 0) row.font = { bold: true };
  });

  await saveWorkbook(wb, "template-impor-penjualan.xlsx");
}

export async function downloadErrorReport(
  items: { baris: number | null; nomor: string; pesan: string }[],
) {
  const ExcelJS = await loadExcelJS();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Masalah");
  ws.columns = [
    { header: "Baris", key: "baris", width: 8 },
    { header: "No Transaksi", key: "nomor", width: 22 },
    { header: "Masalah", key: "pesan", width: 80 },
  ];
  ws.getRow(1).font = { bold: true };
  items.forEach((i) => ws.addRow(i));
  await saveWorkbook(wb, "laporan-masalah-impor.xlsx");
}
