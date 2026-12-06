import * as React from "react";
import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatTanggal, parseTanggalTampil } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = Omit<
  React.ComponentProps<"input">,
  | "value"
  | "defaultValue"
  | "onChange"
  | "type"
  | "inputMode"
  | "ref"
  | "placeholder"
> & {
  /** Tanggal dalam bentuk YYYY-MM-DD, atau "" bila kosong atau belum lengkap */
  value: string;
  onValueChange: (iso: string) => void;
};

/** Hanya angka; garis miring disisipkan otomatis: 06122026 menjadi 06/12/2026 */
function mask(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/**
 * Isian tanggal dd/mm/yyyy yang bisa diketik, dengan tombol kalender.
 * Nilainya tetap YYYY-MM-DD (kosong bila belum lengkap atau bukan tanggal yang ada),
 * jadi cocok dipasang lewat Controller react-hook-form.
 */
function DateInput({ value, onValueChange, className, ...props }: Props) {
  const [text, setText] = React.useState(() => formatTanggal(value));
  const pickerRef = React.useRef<HTMLInputElement>(null);

  // Ikuti nilai dari luar (misalnya dari kalender atau tombol reset), tanpa mengganggu ketikan setengah jadi.
  React.useEffect(() => {
    setText((prev) =>
      parseTanggalTampil(prev) === value ? prev : formatTanggal(value),
    );
  }, [value]);

  const openPicker = () => {
    const el = pickerRef.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };

  return (
    <div className="relative">
      <Input
        autoComplete="off"
        {...props}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        value={text}
        onChange={(e) => {
          const next = mask(e.target.value);
          setText(next);
          onValueChange(parseTanggalTampil(next));
        }}
        className={cn("pr-11 tabular-nums", className)}
      />
      <button
        type="button"
        aria-label="Pilih tanggal dari kalender"
        disabled={props.disabled}
        onClick={openPicker}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
      >
        <CalendarDays className="size-4" />
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="pointer-events-none absolute bottom-0 right-0 size-0 opacity-0"
      />
    </div>
  );
}

export { DateInput };
