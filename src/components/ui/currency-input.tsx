import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatAngka, parseAngka } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode" | "ref"
> & {
  value: number;
  onValueChange: (value: number) => void;
};

/**
 * Isian harga dengan petunjuk "Rp" di kiri dan pemisah ribuan titik (1.500.000).
 * Nilainya tetap berupa angka biasa, jadi cocok dipasang lewat Controller react-hook-form.
 */
function CurrencyInput({
  value,
  onValueChange,
  className,
  onFocus,
  ...props
}: Props) {
  const amount = Number(value) || 0;

  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground"
      >
        Rp
      </span>
      <Input
        autoComplete="off"
        placeholder="0"
        {...props}
        type="text"
        inputMode="numeric"
        value={amount > 0 ? formatAngka(amount) : ""}
        onChange={(e) => {
          const el = e.currentTarget;
          // Simpan posisi kursor dalam hitungan digit supaya tidak melompat ke ujung saat format berubah.
          const digitsBeforeCaret = el.value
            .slice(0, el.selectionStart ?? el.value.length)
            .replace(/\D/g, "").length;
          onValueChange(parseAngka(el.value));
          requestAnimationFrame(() => {
            if (document.activeElement !== el) return;
            let pos = 0;
            let seen = 0;
            while (pos < el.value.length && seen < digitsBeforeCaret) {
              if (/\d/.test(el.value[pos])) seen++;
              pos++;
            }
            el.setSelectionRange(pos, pos);
          });
        }}
        onFocus={(e) => {
          onFocus?.(e);
          e.currentTarget.select();
        }}
        className={cn("pl-10 text-right tabular-nums", className)}
      />
    </div>
  );
}

export { CurrencyInput };
