import { Navigate, Outlet } from "react-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export default function ProtectedRoute() {
  const { session, profile, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        Memuat...
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;

  if (!profile || !profile.aktif) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-xl font-bold">Akun tidak bisa dipakai</h1>
        <p className="text-sm text-muted-foreground">
          {profile
            ? "Akunmu sedang dinonaktifkan. Hubungi admin toko."
            : "Profil akunmu tidak ditemukan. Hubungi admin toko."}
        </p>
        <Button variant="outline" onClick={signOut}>
          Keluar
        </Button>
      </main>
    );
  }

  return <Outlet />;
}
