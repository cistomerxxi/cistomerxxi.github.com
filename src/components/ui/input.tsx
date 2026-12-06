import * as React from "react";
import { cn } from "@/lib/utils";

// Gaya minimalis: isian lembut tanpa garis tebal, petunjuk (placeholder) samar, cincin halus saat fokus.
// Di HP: tinggi 44 piksel dan huruf 16 piksel (mencegah layar iPhone membesar sendiri saat mengetik).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-transparent bg-muted/60 px-3.5 py-1 text-base outline-none transition-colors placeholder:text-muted-foreground/50 hover:bg-muted focus-visible:border-ring/40 focus-visible:bg-background focus-visible:ring-4 focus-visible:ring-ring/10 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive/50 sm:h-10 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
