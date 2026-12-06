import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/dialogs";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import {
  downloadErrorReport,
  downloadTemplate,
  parseSalesWorkbook,
  type ParseResult,
} from "@/lib/excel";

type ImportResult = {
  batch_id: string;
  sukses: number;
  gagal: number;
  errors: { nomor_baris: number | null; pesan: string }[];
};

type Batch = {
  id: string;
  nama_file: string;
  jumlah_sukses: number;
  jumlah_gagal: number;
  status: "selesai" | "dibatalkan";
  created_at: string;
  profiles: { nama: string | null } | null;
};

const PREVIEW_LIMIT = 100;

const statusClass = {
  valid: "text-green-600",
  error: "text-destructive",
  skipped: "text-amber-600",
} as const;

const statusLabel = {
  valid: "OK",
  error: "Error",
  skipped: "Dilewati",
} as const;

export default function ImportPage() {
  const { isAdmin } = useAuth();
  const { confirm } = useDialogs();
  const qc = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [parsing, setParsing] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const valid = parsed?.rows.filter((r) => r.status === "valid") ?? [];
  const bad = parsed?.rows.filter((r) => r.status !== "valid") ?? [];
  const nTransaksi = new Set(valid.map((r) => r.data!.nomor_transaksi)).size;
  const nilai = valid.reduce((s, r) => s + r.data!.qty * r.data!.harga, 0);

  const { data: batches } = useQuery({
    queryKey: ["import-batches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("import_batches")
        .select(
          "id, nama_file, jumlah_sukses, jumlah_gagal, status, created_at, profiles(nama)",
        )
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as unknown as Batch[];
    },
  });

  const run = useMutation<ImportResult, Error, void>({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("import_sales", {
        p_nama_file: fileName,
        p_rows: valid.map((r) => r.data),
      });
      if (error) throw error;
      const res = data as { batch_id: string; sukses: number; gagal: number };
      let errors: ImportResult["errors"] = [];
      if (res.gagal > 0) {
        const { data: e } = await supabase
          .from("import_errors")
          .select("nomor_baris, pesan")
          .eq("batch_id", res.batch_id);
        errors = (e ?? []) as ImportResult["errors"];
      }
      return { ...res, errors };
    },
    onSuccess: (res) => {
      setResult(res);
      setParsed(null);
      setFileName("");
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["import-batches"] });
      toast.success(`${res.sukses} transaksi berhasil diimpor`);
    },
    onError: (e) => toast.error(`Impor gagal: ${friendlyError(e.message)}`),
  });

  const cancel = useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const { error } = await supabase.rpc("cancel_import", { p_batch: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Impor dibatalkan, penjualan dari impor ini dihapus");
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["import-batches"] });
    },
    onError: (e) => toast.error(friendlyError(e.message)),
  });

  const onCancelBatch = async (b: Batch) => {
    const ok = await confirm({
      title: "Batalkan impor?",
      message: `Semua penjualan dari impor "${b.nama_file}" (${b.jumlah_sukses} transaksi) akan dihapus.`,
      confirmLabel: "Batalkan impor",
      destructive: true,
    });
    if (ok) cancel.mutate(b.id);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setResult(null);
    setParsed(null);
    setFileName(f.name);
    setParsing(true);
    try {
      setParsed(await parseSalesWorkbook(f));
    } catch {
      toast.error("File tidak bisa dibaca. Pastikan formatnya .xlsx");
      setFileName("");
    } finally {
      setParsing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const reset = () => {
    setParsed(null);
    setFileName("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Impor Excel</h1>
        <p className="text-sm text-muted-foreground">
          Unggah data penjualan dari file .xlsx. Data diperiksa dulu sebelum
          disimpan.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => downloadTemplate()}>
          <Download /> Unduh template
        </Button>
        <Button
          onClick={() => inputRef.current?.click()}
          disabled={parsing || run.isPending}
        >
          <FileSpreadsheet /> {parsing ? "Membaca file..." : "Pilih file Excel"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={onFile}
        />
      </div>

      {parsed?.headerError && (
        <p className="rounded-lg border border-destructive p-3 text-sm text-destructive">
          {parsed.headerError}
        </p>
      )}

      {parsed && !parsed.headerError && (
        <section className="flex flex-col gap-4 rounded-lg border p-4">
          <h2 className="font-semibold">Pratinjau: {fileName}</h2>

          {parsed.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Tidak ada baris data di file ini.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md bg-muted p-3">
                  <p className="text-xs text-muted-foreground">Total baris</p>
                  <p className="text-lg font-bold">{parsed.rows.length}</p>
                </div>
                <div className="rounded-md bg-muted p-3">
                  <p className="text-xs text-muted-foreground">Baris valid</p>
                  <p className="text-lg font-bold text-green-600">
                    {valid.length}
                  </p>
                </div>
                <div className="rounded-md bg-muted p-3">
                  <p className="text-xs text-muted-foreground">
                    Bermasalah / dilewati
                  </p>
                  <p className="text-lg font-bold text-destructive">
                    {bad.length}
                  </p>
                </div>
                <div className="rounded-md bg-muted p-3">
                  <p className="text-xs text-muted-foreground">
                    {nTransaksi} transaksi
                  </p>
                  <p className="text-lg font-bold">{formatRupiah(nilai)}</p>
                </div>
              </div>

              <div className="max-h-96 overflow-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-left">
                    <tr>
                      <th className="px-3 py-2">Baris</th>
                      <th className="px-3 py-2">No. transaksi</th>
                      <th className="px-3 py-2">Tanggal</th>
                      <th className="px-3 py-2">Produk</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Harga</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, PREVIEW_LIMIT).map((r) => (
                      <tr key={r.baris} className="border-t align-top">
                        <td className="px-3 py-2">{r.baris}</td>
                        <td className="px-3 py-2">{r.nomor || "-"}</td>
                        <td className="px-3 py-2">{r.tanggal || "-"}</td>
                        <td className="px-3 py-2">{r.produk || "-"}</td>
                        <td className="px-3 py-2 text-right">{r.qty || "-"}</td>
                        <td className="px-3 py-2 text-right">
                          {r.harga || "-"}
                        </td>
                        <td className={`px-3 py-2 ${statusClass[r.status]}`}>
                          <span className="font-medium">
                            {statusLabel[r.status]}
                          </span>
                          {r.errors.length > 0 && (
                            <span className="block text-xs">
                              {r.errors.join("; ")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsed.rows.length > PREVIEW_LIMIT && (
                <p className="text-xs text-muted-foreground">
                  Menampilkan {PREVIEW_LIMIT} baris pertama dari{" "}
                  {parsed.rows.length}. Semua baris valid tetap ikut diimpor.
                </p>
              )}
            </>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => run.mutate()}
              disabled={valid.length === 0 || run.isPending}
            >
              {run.isPending
                ? "Mengimpor..."
                : `Impor ${nTransaksi} transaksi`}
            </Button>
            {bad.length > 0 && (
              <Button
                variant="outline"
                onClick={() =>
                  downloadErrorReport(
                    bad.map((r) => ({
                      baris: r.baris,
                      nomor: r.nomor,
                      pesan: r.errors.join("; "),
                    })),
                  )
                }
              >
                <Download /> Unduh daftar masalah
              </Button>
            )}
            <Button variant="ghost" onClick={reset} disabled={run.isPending}>
              Batal
            </Button>
          </div>
          {bad.length > 0 && valid.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Hanya transaksi yang seluruh barisnya valid yang akan diimpor. Baris
              bermasalah dilewati.
            </p>
          )}
        </section>
      )}

      {result && (
        <section className="flex flex-col gap-2 rounded-lg border p-4">
          <h2 className="font-semibold">Hasil impor</h2>
          <p className="text-sm">
            <span className="font-medium text-green-600">
              {result.sukses} transaksi berhasil
            </span>
            {result.gagal > 0 && (
              <>
                ,{" "}
                <span className="font-medium text-destructive">
                  {result.gagal} dilewati
                </span>
              </>
            )}
            .
          </p>
          {result.errors.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-muted-foreground">
              {result.errors.map((e, i) => (
                <li key={i}>{e.pesan}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Riwayat impor</h2>
        {batches && batches.length === 0 && (
          <p className="text-sm text-muted-foreground">Belum ada impor.</p>
        )}
        {batches && batches.length > 0 && (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  <th className="px-3 py-2">Waktu</th>
                  <th className="px-3 py-2">File</th>
                  <th className="px-3 py-2">Oleh</th>
                  <th className="px-3 py-2 text-right">Berhasil</th>
                  <th className="px-3 py-2 text-right">Dilewati</th>
                  <th className="px-3 py-2">Status</th>
                  {isAdmin && <th className="px-3 py-2" />}
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className="border-t">
                    <td className="px-3 py-2">
                      {new Date(b.created_at).toLocaleString("id-ID")}
                    </td>
                    <td className="px-3 py-2">{b.nama_file}</td>
                    <td className="px-3 py-2">{b.profiles?.nama ?? "-"}</td>
                    <td className="px-3 py-2 text-right">{b.jumlah_sukses}</td>
                    <td className="px-3 py-2 text-right">{b.jumlah_gagal}</td>
                    <td className="px-3 py-2">
                      {b.status === "dibatalkan" ? "Dibatalkan" : "Selesai"}
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2 text-right">
                        {b.status === "selesai" && b.jumlah_sukses > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={cancel.isPending}
                            onClick={() => onCancelBatch(b)}
                          >
                            <Undo2 /> Batalkan
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
