import * as React from "react";
import { cn } from "@/lib/utils";

// Di HP: tinggi 44 piksel dan huruf 16 piksel (mencegah layar iPhone membesar sendiri saat mengetik).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "h-11 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
