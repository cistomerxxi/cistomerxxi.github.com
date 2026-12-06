import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode" | "ref"
> & {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
};

const toText = (v: number) => (Number.isFinite(v) ? String(v) : "");

const parseQty = (t: string) => {
  const s = t.trim().replace(",", ".");
  return s === "" ? NaN : Number(s);
};

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Jumlah dengan tombol kurang/tambah yang besar dan mudah diketuk, tetap bisa diketik
 * (termasuk desimal seperti 0,5). Isian kosong atau tidak valid dilaporkan sebagai NaN
 * supaya validasi zod menampilkan pesannya.
 */
function QuantityStepper({
  value,
  onValueChange,
  min = 1,
  className,
  onFocus,
  ...props
}: Props) {
  const [text, setText] = React.useState(() => toText(value));

  // Ikuti nilai dari luar (misalnya produk yang sama diketuk lagi di daftar produk).
  React.useEffect(() => {
    setText((prev) => {
      const parsed = parseQty(prev);
      const same =
        parsed === value || (Number.isNaN(parsed) && Number.isNaN(value));
      return same ? prev : toText(value);
    });
  }, [value]);

  const current = Number.isFinite(value) ? value : 0;

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Kurangi jumlah"
        disabled={!(current > min)}
        onClick={() => onValueChange(round(Math.max(min, current - 1)))}
      >
        <Minus />
      </Button>
      <Input
        autoComplete="off"
        {...props}
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.,]/g, "");
          setText(raw);
          onValueChange(parseQty(raw));
        }}
        onFocus={(e) => {
          onFocus?.(e);
          e.currentTarget.select();
        }}
        className="min-w-0 px-1 text-center tabular-nums"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Tambah jumlah"
        onClick={() => onValueChange(round(current + 1))}
      >
        <Plus />
      </Button>
    </div>
  );
}

export { QuantityStepper };
