import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  page: number;
  pageCount: number;
  total: number;
  from: number;
  to: number;
  onPageChange: (page: number) => void;
  /** Kata benda untuk keterangan, mis. "akun" atau "sesi". */
  noun?: string;
  className?: string;
}

/** Nomor halaman yang ditampilkan, dengan "…" untuk rentang yang dilompati. */
function pageItems(page: number, pageCount: number): (number | "gap")[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => pages.add(n));
  if (page >= pageCount - 2) [pageCount - 3, pageCount - 2, pageCount - 1].forEach((n) => pages.add(n));
  const sorted = [...pages].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

const NAV_BTN =
  "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-slate-600 transition hover:border-brand-accent/50 hover:bg-[#f6fcf8] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-white";

export default function Pagination({
  page,
  pageCount,
  total,
  from,
  to,
  onPageChange,
  noun = "data",
  className = "",
}: PaginationProps) {
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label="Navigasi halaman"
      className={`flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row ${className}`}
    >
      <p className="text-xs text-slate-500">
        Menampilkan {from}–{to} dari {total} {noun}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className={NAV_BTN}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pageItems(page, pageCount).map((item, i) =>
          item === "gap" ? (
            <span key={`gap-${i}`} className="px-1 text-xs text-slate-400" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Halaman ${item}`}
              aria-current={item === page ? "page" : undefined}
              className={
                item === page
                  ? "inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-primary px-2 text-xs font-semibold text-white"
                  : `${NAV_BTN} text-xs font-semibold`
              }
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Halaman berikutnya"
          className={NAV_BTN}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
