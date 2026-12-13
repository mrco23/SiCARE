import { useMemo, useState } from "react";

/**
 * Paging bernomor di sisi klien. Halaman kembali ke 1 saat `resetKey` berubah
 * (mis. tab, filter, atau pencarian berganti) dan dijepit ke halaman terakhir
 * bila jumlah data menyusut (mis. setelah item dihapus).
 */
export function usePagination<T>(items: readonly T[], pageSize: number, resetKey?: string) {
  const [page, setPage] = useState(1);
  const [prevKey, setPrevKey] = useState(resetKey);

  if (prevKey !== resetKey) {
    setPrevKey(resetKey);
    setPage(1);
  }

  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * pageSize;

  const visible = useMemo(
    () => items.slice(start, start + pageSize),
    [items, start, pageSize],
  );

  return {
    visible,
    page: current,
    pageCount,
    pageSize,
    total,
    /** Nomor urut (1-based) item pertama di halaman ini; 0 bila kosong. */
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + pageSize, total),
    setPage: (next: number) => setPage(Math.min(Math.max(1, next), pageCount)),
  };
}
