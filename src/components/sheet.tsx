import { useEffect, useRef, type ReactNode } from "react";

/** Lembar yang naik dari bawah layar di HP, dan jadi kotak di tengah layar di komputer. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="mx-0 mb-0 mt-auto w-full max-w-none rounded-t-2xl border bg-background p-0 text-foreground shadow-lg backdrop:bg-black/50 md:m-auto md:max-w-lg md:rounded-2xl"
    >
      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted" />
        <h2 className="mb-2 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
