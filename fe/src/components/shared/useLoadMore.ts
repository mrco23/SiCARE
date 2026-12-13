import { useCallback, useMemo, useState } from "react";

/**
 * Membatasi jumlah item yang dirender di sisi klien dan menambahkan `pageSize`
 * item setiap kali `loadMore` dipanggil. Batas kembali ke `pageSize` saat
 * `resetKey` berubah (mis. tab, filter, atau kata kunci pencarian berganti).
 */
export function useLoadMore<T>(items: readonly T[], pageSize: number, resetKey?: string) {
  const [limit, setLimit] = useState(pageSize);
  const [prevKey, setPrevKey] = useState(resetKey);

  if (prevKey !== resetKey) {
    setPrevKey(resetKey);
    setLimit(pageSize);
  }

  const visible = useMemo(() => items.slice(0, limit), [items, limit]);
  const remaining = Math.max(0, items.length - visible.length);
  const loadMore = useCallback(() => setLimit((value) => value + pageSize), [pageSize]);

  return {
    visible,
    remaining,
    nextCount: Math.min(pageSize, remaining),
    total: items.length,
    loadMore,
  };
}
