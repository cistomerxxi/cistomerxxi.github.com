import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useAuth, type Profile, type Role } from "@/lib/auth";

type Row = Profile & { created_at: string };
type Patch = Partial<Pick<Profile, "nama" | "role" | "aktif">>;

const selectClass =
  "h-9 rounded-md border bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

export default function UsersPage() {
  const { isAdmin, session } = useAuth();
  const qc = useQueryClient();
  const myId = session?.user.id;

  const { data: users, isPending, error } = useQuery({
    queryKey: ["profiles"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, nama, role, aktif, created_at")
        .order("created_at");
      if (error) throw error;
      return data as Row[];
    },
  });

  const update = useMutation<void, Error, { id: string; patch: Patch }>({
    mutationFn: async ({ id, patch }) => {
      const { error } = await supabase.from("profiles").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Perubahan disimpan");
      qc.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (!isAdmin) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Pengguna</h1>
        <p className="text-sm text-muted-foreground">
          Halaman ini hanya untuk admin.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Pengguna</h1>
        <p className="text-sm text-muted-foreground">
          Atur peran dan status akun. Admin bisa mengelola semuanya, staf hanya
          mencatat dan melihat penjualan.
        </p>
      </div>

      {isPending && <p className="text-sm text-muted-foreground">Memuat...</p>}
      {error && <p className="text-sm text-destructive">{error.message}</p>}

      {users && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="px-3 py-2">Nama</th>
                <th className="px-3 py-2">Peran</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const saya = u.id === myId;
                return (
                  <tr key={u.id} className="border-t">
                    <td className="px-3 py-2">
                      {u.nama ?? "-"}
                      {saya && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          (Anda)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <select
                        className={selectClass}
                        value={u.role}
                        disabled={saya || update.isPending}
                        aria-label={`Peran ${u.nama ?? "pengguna"}`}
                        onChange={(e) =>
                          update.mutate({
                            id: u.id,
                            patch: { role: e.target.value as Role },
                          })
                        }
                      >
                        <option value="staf">Staf</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td
                      className={
                        u.aktif ? "px-3 py-2 text-green-600" : "px-3 py-2 text-destructive"
                      }
                    >
                      {u.aktif ? "Aktif" : "Nonaktif"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah nama ${u.nama ?? "pengguna"}`}
                          disabled={update.isPending}
                          onClick={() => {
                            const nama = window.prompt("Nama baru", u.nama ?? "");
                            if (nama && nama.trim() && nama.trim() !== u.nama) {
                              update.mutate({
                                id: u.id,
                                patch: { nama: nama.trim() },
                              });
                            }
                          }}
                        >
                          <Pencil />
                        </Button>
                        {!saya && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={
                              u.aktif
                                ? `Nonaktifkan ${u.nama ?? "pengguna"}`
                                : `Aktifkan ${u.nama ?? "pengguna"}`
                            }
                            disabled={update.isPending}
                            onClick={() => {
                              const pesan = u.aktif
                                ? `Nonaktifkan akun "${u.nama}"? Dia tidak bisa lagi mengakses data.`
                                : `Aktifkan kembali akun "${u.nama}"?`;
                              if (window.confirm(pesan)) {
                                update.mutate({
                                  id: u.id,
                                  patch: { aktif: !u.aktif },
                                });
                              }
                            }}
                          >
                            {u.aktif ? <UserX /> : <UserCheck />}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="rounded-lg border p-4 text-sm">
        <h2 className="mb-2 font-semibold">Menambah pengguna baru</h2>
        <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>
            Buka dashboard Supabase, pilih project elte2, lalu Authentication →
            Users → Add user → Create new user.
          </li>
          <li>
            Isi email dengan <b>username@elte2.local</b> (contoh:
            budi@elte2.local) dan kata sandi, aktifkan Auto Confirm User.
          </li>
          <li>
            Orang itu login memakai username-nya. Akunnya muncul di daftar ini
            sebagai staf, lalu kamu bisa mengubah perannya.
          </li>
        </ol>
        <p className="mt-3 text-muted-foreground">
          Lupa kata sandi? Atur ulang lewat dashboard Supabase: Authentication →
          Users → pilih pengguna.
        </p>
      </section>
    </div>
  );
}
