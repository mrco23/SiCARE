import { lazy, type ComponentType } from "react";

/**
 * File halaman (code splitting) berganti nama setiap build. Tab yang masih memuat versi lama
 * setelah deploy baru — terutama saat service worker PWA versi baru sudah menghapus cache
 * lama — akan gagal mengunduh file halaman berikutnya dan sebelumnya berakhir layar putih.
 *
 * `lazyPage` memuat ulang halaman sekali agar browser mengambil index.html terbaru. Penanda
 * waktu di sessionStorage hanya mencegah loop reload (bukan data sensitif); bila reload baru
 * saja dilakukan atau penyimpanan tidak tersedia, error diteruskan ke PageErrorBoundary.
 */
const RELOAD_KEY = "sicare:chunk-reload-at";
const RELOAD_GUARD_MS = 15_000;

function reloadOnceForNewVersion(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < RELOAD_GUARD_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export function lazyPage<T extends ComponentType>(factory: () => Promise<{ default: T }>) {
  return lazy(() =>
    factory().catch((error: unknown) => {
      // Biarkan Suspense tetap menampilkan indikator muat sampai reload berjalan.
      if (reloadOnceForNewVersion()) return new Promise<{ default: T }>(() => {});
      throw error;
    }),
  );
}
