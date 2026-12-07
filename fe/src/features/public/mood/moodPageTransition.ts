import { flushSync } from "react-dom";

/*
 * Transisi halaman Mood Tracker (pembuka ⇄ formulir) dengan View Transitions API.
 * Maskot di kedua halaman memakai `view-transition-name: mood-mascot` (`.mood-mascot-vt` di
 * index.css), sehingga browser menganimasikan maskot berpindah posisi dan ukuran.
 */

/** Batas tunggu file halaman (lazy) dimuat / halaman tujuan muncul di DOM. */
const READY_TIMEOUT_MS = 2000;

export const MOOD_INTRO_PAGE_SELECTOR = "[data-mood-intro-page]";
export const MOOD_CHECK_PAGE_SELECTOR = "[data-mood-check-page]";

/** False bila browser tidak mendukung View Transitions atau pengguna memilih gerak minimal. */
export function canAnimateMoodTransition() {
  if (typeof document === "undefined" || typeof document.startViewTransition !== "function") return false;
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Muat file halaman tujuan lebih dulu, tetapi jangan menunggu lebih dari batas waktu. */
export function preloadWithLimit(load: () => Promise<unknown>) {
  return Promise.race([
    load().then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((resolve) => window.setTimeout(resolve, READY_TIMEOUT_MS)),
  ]);
}

/**
 * Tunggu sampai halaman tujuan benar-benar ada di DOM (bukan fallback Suspense).
 * Memakai setTimeout, bukan requestAnimationFrame: selama callback view transition berjalan,
 * browser menahan rendering sehingga rAF tidak dipanggil dan transisi akan timeout.
 */
function waitForSelector(selector: string) {
  return new Promise<void>((resolve) => {
    const start = performance.now();
    const poll = () => {
      if (document.querySelector(selector) || performance.now() - start > READY_TIMEOUT_MS) {
        resolve();
        return;
      }
      window.setTimeout(poll, 16);
    };
    poll();
  });
}

/** Jalankan navigasi di dalam view transition; snapshot baru diambil setelah halaman tujuan muncul. */
export function runMoodPageTransition(navigate: () => void, readySelector: string) {
  document.startViewTransition(async () => {
    flushSync(navigate);
    await waitForSelector(readySelector);
  });
}
