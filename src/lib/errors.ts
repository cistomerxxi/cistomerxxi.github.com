/** Mengubah pesan error teknis (umumnya bahasa Inggris) menjadi kalimat yang mudah dipahami. */
export function friendlyError(message: string | undefined | null): string {
  const m = (message ?? "").toLowerCase();
  if (!m) return "Terjadi kesalahan. Coba lagi.";
  if (m.includes("failed to fetch") || m.includes("networkerror") || m.includes("load failed")) {
    return "Tidak bisa terhubung ke server. Periksa koneksi internetmu.";
  }
  if (m.includes("jwt expired") || m.includes("invalid jwt") || m.includes("sesi tidak valid")) {
    return "Sesi login habis. Silakan keluar lalu login lagi.";
  }
  if (m.includes("row-level security") || m.includes("permission denied")) {
    return "Kamu tidak punya izin untuk melakukan ini.";
  }
  if (m.includes("duplicate key")) {
    return "Data dengan nilai yang sama sudah ada.";
  }
  if (m.includes("violates foreign key")) {
    return "Data ini masih dipakai oleh data lain.";
  }
  return message ?? "Terjadi kesalahan. Coba lagi.";
}
