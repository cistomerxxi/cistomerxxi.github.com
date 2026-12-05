import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";

export default function HomePage() {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["supabase-session"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    },
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold">elte dua</h1>
      <p className="text-muted-foreground">
        Aplikasi pencatatan penjualan dengan impor Excel.
      </p>

      <div className="flex items-center gap-2 text-sm">
        {isPending && (
          <>
            <Loader2 className="animate-spin" /> Menghubungkan ke Supabase...
          </>
        )}
        {error && (
          <>
            <CircleAlert className="text-destructive" /> Gagal terhubung ke Supabase
          </>
        )}
        {!isPending && !error && (
          <>
            <CheckCircle2 className="text-green-600" /> Terhubung ke Supabase
            {data ? " (sudah login)" : " (belum login)"}
          </>
        )}
      </div>

      <Button
        variant="outline"
        onClick={() => {
          refetch();
          toast.success("Memeriksa koneksi...");
        }}
      >
        Periksa koneksi
      </Button>
    </main>
  );
}
