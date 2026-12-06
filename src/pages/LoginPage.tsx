import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";

// Supabase mewajibkan email. Untuk login dengan username, username diubah menjadi
// email internal "username@elte2.local" (tidak ada email yang dikirim ke alamat ini).
const EMAIL_DOMAIN = "elte2.local";

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Username wajib diisi")
    .refine(
      (v) => v.includes("@") || /^[a-zA-Z0-9._-]+$/.test(v),
      "Username hanya boleh huruf, angka, titik, garis bawah, dan strip",
    ),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});
type FormValues = z.infer<typeof schema>;

function toEmail(username: string) {
  const u = username.trim();
  return u.includes("@") ? u : `${u.toLowerCase()}@${EMAIL_DOMAIN}`;
}

export default function LoginPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (!loading && session) return <Navigate to="/" replace />;

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: toEmail(values.username),
      password: values.password,
    });
    setSubmitting(false);
    if (error) {
      toast.error("Gagal masuk: username atau kata sandi salah");
      return;
    }
    navigate("/", { replace: true });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold">elte dua</h1>
        <p className="text-sm text-muted-foreground">
          Masuk untuk mencatat penjualan
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="username" className="text-sm font-medium">
            Username
          </label>
          <Input
            id="username"
            autoComplete="username"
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
          <label htmlFor="password" className="text-sm font-medium">
            Kata sandi
          </label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            {...register("password")}
          />
          {errors.password && (
            <p className="text-sm text-destructive">
              {errors.password.message}
            </p>
          )}
        </div>

        <Button type="submit" disabled={submitting}>
          {submitting ? "Memproses..." : "Masuk"}
        </Button>
      </form>
    </main>
  );
}
