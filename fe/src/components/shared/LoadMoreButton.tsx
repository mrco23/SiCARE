import { ChevronDown } from "lucide-react";

export interface LoadMoreButtonProps {
  /** Jumlah item yang belum ditampilkan. Tombol disembunyikan jika 0. */
  remaining: number;
  /** Jumlah item yang akan ditambahkan pada klik berikutnya. */
  nextCount: number;
  onClick: () => void;
  /** Kata benda untuk keterangan, mis. "sesi" atau "permintaan". */
  noun?: string;
  className?: string;
}

export default function LoadMoreButton({
  remaining,
  nextCount,
  onClick,
  noun = "data",
  className = "",
}: LoadMoreButtonProps) {
  if (remaining <= 0) return null;
  return (
    <div className={`flex flex-col items-center gap-1.5 pt-4 ${className}`}>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-primary shadow-sm transition hover:border-primary/40 hover:bg-[#f6fcf8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
      >
        Muat lebih banyak
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>
      <p className="text-[11px] text-gray-400" aria-live="polite">
        {remaining} {noun} lagi · {nextCount} akan ditambahkan
      </p>
    </div>
  );
}
