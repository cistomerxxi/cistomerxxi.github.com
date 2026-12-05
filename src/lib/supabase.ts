import { createClient } from "@supabase/supabase-js";

// URL dan publishable key Supabase memang aman berada di kode klien: akses data
// dibatasi oleh aturan RLS di database. Nilai dari .env (jika ada) diutamakan.
const url =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://dsjncdzdhxaagrsxeqqe.supabase.co";
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_8dBcNCH3WRbYogR8AJVWKg_9E50MQU4";

export const supabase = createClient(url, key);
