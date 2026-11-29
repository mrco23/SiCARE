import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";

export type SessionMenuItem = {
  label: string;
  onSelect: () => void;
  icon?: LucideIcon;
  tone?: "default" | "warning" | "danger";
  /** Penjelasan singkat di bawah label (mis. kapan aksi berisiko boleh dipakai). */
  hint?: string;
  /** Garis pemisah sebelum item ini (memisahkan aksi berisiko). */
  separated?: boolean;
};

const TONE: Record<NonNullable<SessionMenuItem["tone"]>, string> = {
  default: "text-gray-800 hover:bg-gray-50",
  warning: "text-amber-800 hover:bg-amber-50",
  danger: "text-red-600 hover:bg-red-50",
};

/** Menu "⋯" untuk aksi sesi yang jarang dipakai (layar sedang ke atas). */
export function SessionActionMenu({
  items,
  label = "Aksi lain",
  size = "md",
}: {
  items: SessionMenuItem[];
  label?: string;
  size?: "md" | "lg";
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="relative" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 transition hover:bg-gray-50 ${
          size === "lg" ? "h-10 w-10" : "h-9 w-9"
        }`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-64 rounded-2xl border border-gray-200 bg-white p-1.5 text-sm shadow-xl"
        >
          {items.map((item) => (
            <div key={item.label}>
              {item.separated && <hr className="my-1 border-gray-100" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left font-semibold ${TONE[item.tone ?? "default"]}`}
              >
                {item.icon && <item.icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />}
                <span className="min-w-0">
                  {item.label}
                  {item.hint && (
                    <span className="mt-0.5 block text-[11px] font-normal leading-snug text-gray-500">
                      {item.hint}
                    </span>
                  )}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
