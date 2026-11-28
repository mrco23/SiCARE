import { Component, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";

interface PageErrorBoundaryState {
  hasError: boolean;
}

/**
 * Penangkap error per halaman: bila halaman gagal dimuat (mis. file versi lama sudah tidak ada
 * setelah deploy) atau gagal dirender, tampilkan pesan dengan tombol muat ulang alih-alih
 * layar putih. Navbar/layout di luar boundary tetap tampil. Tidak mencatat detail error
 * agar data pribadi tidak terbawa ke log (AGENTS.md Bagian 3).
 */
export class PageErrorBoundary extends Component<{ children: ReactNode }, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PageErrorBoundaryState {
    return { hasError: true };
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 py-12" role="alert">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <RefreshCw className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="mt-4 font-[Montserrat] text-lg font-bold text-gray-900">
            Halaman belum dapat ditampilkan
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-gray-600">
            Kemungkinan ada versi baru SiCARE atau koneksi sedang terputus. Muat ulang untuk
            membuka halaman ini.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={2.2} />
            Muat ulang
          </button>
        </div>
      </div>
    );
  }
}

export default PageErrorBoundary;
