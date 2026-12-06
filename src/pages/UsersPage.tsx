import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Pencil, Plus, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDialogs } from "@/components/dialogs";
import { ErrorState, ListSkeleton } from "@/components/states";
import { supabase } from "@/lib/supabase";
import { useAuth, type Profile, type Role } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";

type Row = Profile & { created_at: string };
type Patch = Partial<Pick<Profile, "nama" | "role" | "aktif">>;

const selectClass =
  "h-11 rounded-md border bg-transparent px-2 text-base shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:h-9 sm:text-sm";

const schema = z.object({
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9._-]{3,30}$/,
      "3-30 karakter: huruf, angka, titik, garis bawah, atau strip",
    ),
  nama: z.string().trim(),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
  role: z.enum(["staf", "admin"]),
});
type FormValues = z.infer<typeof schema>;

const emptyForm: FormValues = {
  username: "",
  nama: "",
  password: "",
  role: "staf",
};

// Pembuatan akun dan pengaturan ulang kata sandi dikerjakan di server
// (Edge Function "manage-users") karena butuh kunci rahasia Supabase.
async function callManageUsers(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("manage-users", {
    body,
  });
  if (error) {
    let msg = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        const j = (await ctx.json()) as { error?: string };
        if (j?.error) msg = j.error;
      }
    } catch {
      // pakai pesan bawaan
    }
    throw new Error(msg);
  }
  return data;
}

export default function UsersPage() {
  const { isAdmin, session } = useAuth();
  const { confirm, prompt } = useDialogs();
  const qc = useQueryClient();
  const myId = session?.user.id;
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyForm,
  });

  const { data: users, isPending, error, refetch } = useQuery({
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
    onError: (e) => toast.error(friendlyError(e.message)),
  });

  const create = useMutation<unknown, Error, FormValues>({
    mutationFn: (v) =>
      callManageUsers({
        action: "create",
        username: v.username,
        nama: v.nama,
        password: v.password,
        role: v.role,
      }),
    onSuccess: (_d, v) => {
      toast.success(
        `Pengguna dibuat. Login dengan username "${v.username.toLowerCase()}"`,
      );
      qc.invalidateQueries({ queryKey: ["profiles"] });
      reset(emptyForm);
      setShowForm(false);
    },
    onError: (e) => toast.error(friendlyError(e.message)),
  });

  const resetPassword = useMutation<unknown, Error, { id: string; password: string }>(
    {
      mutationFn: (v) => callManageUsers({ action: "reset_password", ...v }),
      onSuccess: () => toast.success("Kata sandi diganti"),
      onError: (e) => toast.error(friendlyError(e.message)),
    },
  );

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

  const busy = update.isPending || resetPassword.isPending;

  const onRename = async (u: Row) => {
    const baru = await prompt({
      title: "Ubah nama",
      label: "Nama",
      defaultValue: u.nama ?? "",
      confirmLabel: "Simpan",
    });
    if (baru && baru !== u.nama) {
      update.mutate({ id: u.id, patch: { nama: baru } });
    }
  };

  const onResetPassword = async (u: Row) => {
    const pw = await prompt({
      title: "Ganti kata sandi",
      message: `Kata sandi baru untuk "${u.nama ?? "pengguna"}". Sampaikan ke orangnya setelah disimpan.`,
      label: "Kata sandi baru",
      minLength: 6,
      confirmLabel: "Ganti",
    });
    if (pw) resetPassword.mutate({ id: u.id, password: pw });
  };

  const onToggleActive = async (u: Row) => {
    const nama = u.nama ?? "pengguna";
    const ok = await confirm(
      u.aktif
        ? {
            title: "Nonaktifkan akun?",
            message: `"${nama}" tidak akan bisa lagi mengakses data sampai diaktifkan kembali.`,
            confirmLabel: "Nonaktifkan",
            destructive: true,
          }
        : {
            title: "Aktifkan kembali akun?",
            message: `"${nama}" akan bisa mengakses data lagi.`,
            confirmLabel: "Aktifkan",
          },
    );
    if (ok) update.mutate({ id: u.id, patch: { aktif: !u.aktif } });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pengguna</h1>
          <p className="text-sm text-muted-foreground">
            Admin bisa mengelola semuanya, staf hanya mencatat dan melihat
            penjualan.
          </p>
        </div>
        {!showForm && (
          <Button onClick={() => setShowForm(true)}>
            <Plus /> Tambah
          </Button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit((v) => create.mutate(v))}
          className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
        >
          <h2 className="font-semibold sm:col-span-2">Pengguna baru</h2>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="username" className="text-sm font-medium">
              Username
            </label>
            <Input
              id="username"
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              {...register("username")}
            />
            {errors.username && (
              <p className="text-sm text-destructive">
                {errors.username.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nama" className="text-sm font-medium">
              Nama (opsional)
            </label>
            <Input id="nama" {...register("nama")} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm font-medium">
              Kata sandi
            </label>
            <Input
              id="password"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              {...register("password")}
            />
            {errors.password && (
              <p className="text-sm text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="role" className="text-sm font-medium">
              Peran
            </label>
            <select id="role" className={selectClass} {...register("role")}>
              <option value="staf">Staf</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Membuat..." : "Buat pengguna"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset(emptyForm);
                setShowForm(false);
              }}
            >
              Batal
            </Button>
          </div>
        </form>
      )}

      {isPending && <ListSkeleton rows={3} />}
      {error && <ErrorState message={error.message} onRetry={() => refetch()} />}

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
                const nama = u.nama ?? "pengguna";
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
                        disabled={saya || busy}
                        aria-label={`Peran ${nama}`}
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
                        u.aktif
                          ? "px-3 py-2 text-green-600"
                          : "px-3 py-2 text-destructive"
                      }
                    >
                      {u.aktif ? "Aktif" : "Nonaktif"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah nama ${nama}`}
                          disabled={busy}
                          onClick={() => onRename(u)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ganti kata sandi ${nama}`}
                          disabled={busy}
                          onClick={() => onResetPassword(u)}
                        >
                          <KeyRound />
                        </Button>
                        {!saya && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={
                              u.aktif ? `Nonaktifkan ${nama}` : `Aktifkan ${nama}`
                            }
                            disabled={busy}
                            onClick={() => onToggleActive(u)}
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
    </div>
  );
}
