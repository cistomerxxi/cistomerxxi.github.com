import { NavLink, Outlet } from "react-router";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const links = [
  { to: "/", label: "Beranda", end: true, adminOnly: false },
  { to: "/penjualan", label: "Penjualan", end: false, adminOnly: false },
  { to: "/impor", label: "Impor Excel", end: false, adminOnly: false },
  { to: "/laporan", label: "Laporan", end: false, adminOnly: false },
  { to: "/produk", label: "Produk", end: false, adminOnly: false },
  { to: "/pelanggan", label: "Pelanggan", end: false, adminOnly: false },
  { to: "/pengguna", label: "Pengguna", end: false, adminOnly: true },
];

export default function AppLayout() {
  const { profile, isAdmin, signOut } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="font-bold">elte dua</span>
            <nav className="flex flex-wrap gap-1">
              {links
                .filter((l) => !l.adminOnly || isAdmin)
                .map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      cn(
                        "rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-accent",
                        isActive && "bg-accent font-medium",
                      )
                    }
                  >
                    {l.label}
                  </NavLink>
                ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {profile?.nama ?? "Pengguna"}
              {profile ? ` (${profile.role})` : ""}
            </span>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut /> Keluar
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
