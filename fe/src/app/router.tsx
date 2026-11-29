import { Suspense, type ComponentType, type LazyExoticComponent } from "react";
import { lazyPage } from "../lib/lazyPage";
import { PageErrorBoundary } from "../components/shared/PageErrorBoundary";
import { Navigate, Routes, Route } from "react-router-dom";
import { AuthLoadingScreen, GuestOnlyRoute, ProtectedRoute } from "../features/auth/RouteGuards";

/* Auth */
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
const AuthConfirmedPage = lazyPage(() => import("../pages/auth/AuthConfirmedPage"));
const ResetPasswordPage = lazyPage(() => import("../pages/auth/ResetPasswordPage"));

/* Layouts */
const KonselorLayout = lazyPage(() => import("../layouts/KonselorLayout"));
const AdminLayout = lazyPage(() => import("../layouts/AdminLayout"));
const KlienLayout = lazyPage(() => import("../layouts/KlienLayout"));
const KepalaLMILayout = lazyPage(() => import("../layouts/KepalaLMILayout"));

/* Client */
const KlienBerandaPage = lazyPage(() => import("../pages/client/KlienBerandaPage"));
const KlienPesananPage = lazyPage(() => import("../pages/client/KlienPesananPage"));
const KlienAktivitasPage = lazyPage(() => import("../pages/client/KlienAktivitasPage"));
const KlienKonselorPage = lazyPage(() => import("../pages/client/KlienKonselorPage"));
const KlienRiwayatPage = lazyPage(() => import("../pages/client/KlienRiwayatPage"));
const KlienPengaturanPage = lazyPage(() => import("../pages/client/KlienPengaturanPage"));

/* Admin */
const AdminBerandaPage = lazyPage(() => import("../pages/admin/AdminBerandaPage"));
const AdminActivityPage = lazyPage(() => import("../pages/admin/AdminAktivitasPage"));
const AdminFeedbackPage = lazyPage(() => import("../pages/admin/AdminFeedbackPage"));
const AdminPeriodePage = lazyPage(() => import("../pages/admin/AdminPeriodePage"));
const AdminKonselingPage = lazyPage(() => import("../pages/admin/AdminKonselingPage"));
const AdminLaporanPage = lazyPage(() => import("../pages/admin/AdminLaporanPage.tsx"));
const AdminAkunPage = lazyPage(() => import("../pages/admin/AdminAkunPage"));
const AdminPengaturanPage = lazyPage(() => import("../pages/admin/AdminPengaturanPage.tsx"));

/* Public */
import HomePage from "../pages/public/HomePage";
import PublicLayout from "../layouts/PublicLayout";
const AboutPage = lazyPage(() => import("../pages/public/AboutPage"));
const MoodTrackerPage = lazyPage(() => import("../pages/public/MoodTrackerPage"));
const MoodCheckPage = lazyPage(() => import("../pages/public/MoodCheckPage"));
const FeedbackPage = lazyPage(() => import("../pages/public/FeedbackPage"));
const CounselorPage = lazyPage(() => import("../pages/public/CounselorPage"));
const PanduanPage = lazyPage(() => import("../pages/public/PanduanPage"));

/* Counselor */
const KonselorBerandaPage = lazyPage(() => import("../pages/counselor/KonselorBerandaPage"));
const KonselorJadwalPage = lazyPage(() => import("../pages/counselor/KonselorJadwalPage"));
const KonselorRiwayatPage = lazyPage(() => import("../pages/counselor/KonselorRiwayatPage"));
const KonselorPermintaanPage = lazyPage(() => import("../pages/counselor/KonselorPermintaanPage.tsx"));
const KonselorAktivitasPage = lazyPage(() => import("../pages/counselor/KonselorAktivitasPage"));
const KonselorPengaturanPage = lazyPage(() => import("../pages/counselor/KonselorPengaturanPage.tsx"));
const KonselorFeedbackPage = lazyPage(() => import("../pages/counselor/KonselorFeedbackPage.tsx"));

/* Head LMI */
const KepalaLMIBerandaPage = lazyPage(() => import("../pages/headlmi/KepalaLMIBerandaPage.tsx"));
const KepalaLMILaporanPage = lazyPage(() => import("../pages/headlmi/KepalaLMILaporanPage.tsx"));
const KepalaLMIPengaturanPage = lazyPage(() => import("../pages/headlmi/KepalaLMIPengaturanPage.tsx"));
const KepalaLMIFeedbackPage = lazyPage(() => import("../pages/headlmi/KepalaLMIFeedbackPage.tsx"));

/* Guest Informed Consent Portal */
const GuestConsentPage = lazyPage(() => import("../pages/guest/GuestConsentPage.tsx"));

/**
 * Halaman dimuat saat dibuka (code splitting); tata letak tetap tampil selama halaman dimuat.
 * Sengaja tanpa spinner: sesudah layar "Memeriksa sesi" halaman sudah punya skeleton sendiri,
 * jadi area ini hanya ruang kosong agar tidak ada animasi loading berlapis.
 */
function PageFallback() {
  return (
    <div className="min-h-[40vh]" role="status" aria-live="polite">
      <span className="sr-only">Memuat halaman...</span>
    </div>
  );
}

function page(Component: LazyExoticComponent<ComponentType>) {
  return (
    <PageErrorBoundary>
      <Suspense fallback={<PageFallback />}>
        <Component />
      </Suspense>
    </PageErrorBoundary>
  );
}

function roleLayout(Layout: LazyExoticComponent<ComponentType>) {
  return (
    <PageErrorBoundary>
      <Suspense fallback={<AuthLoadingScreen />}>
        <Layout />
      </Suspense>
    </PageErrorBoundary>
  );
}

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="tentang-kami" element={page(AboutPage)} />
        <Route path="panduan" element={page(PanduanPage)} />
        <Route path="profil-konselor" element={page(CounselorPage)} />
        <Route path="mood-tracker" element={page(MoodTrackerPage)} />
        <Route path="mood-tracker/cek" element={page(MoodCheckPage)} />
        <Route path="feedback" element={page(FeedbackPage)} />
      </Route>

      <Route path="/login" element={<GuestOnlyRoute><Login /></GuestOnlyRoute>} />
      <Route path="/register" element={<GuestOnlyRoute><Register /></GuestOnlyRoute>} />
      <Route path="/auth/confirmed" element={page(AuthConfirmedPage)} />
      <Route path="/auth/reset-password" element={page(ResetPasswordPage)} />
      <Route path="/consent/invite" element={page(GuestConsentPage)} />

      <Route path="/klien" element={<ProtectedRoute allowedRoles={["client"]}>{roleLayout(KlienLayout)}</ProtectedRoute>}>
        <Route index element={page(KlienBerandaPage)} />
        <Route path="permintaan" element={page(KlienPesananPage)} />
        {/* Alamat lama tetap diarahkan ke halaman baru (tautan/bookmark lama). */}
        <Route path="pesanan" element={<Navigate to="/klien/permintaan" replace />} />
        <Route path="aktivitas" element={page(KlienAktivitasPage)} />
        <Route path="konselor" element={page(KlienKonselorPage)} />
        <Route path="riwayat" element={page(KlienRiwayatPage)} />
        <Route path="pengaturan" element={page(KlienPengaturanPage)} />
      </Route>

      <Route path="/konselor" element={<ProtectedRoute allowedRoles={["counselor"]}>{roleLayout(KonselorLayout)}</ProtectedRoute>}>
        <Route index element={page(KonselorBerandaPage)} />
        <Route path="aktivitas" element={page(KonselorAktivitasPage)} />
        <Route path="permintaan" element={page(KonselorPermintaanPage)} />
        <Route path="riwayat" element={page(KonselorRiwayatPage)} />
        <Route path="jadwal" element={page(KonselorJadwalPage)} />
        <Route path="feedback" element={page(KonselorFeedbackPage)} />
        <Route path="pengaturan" element={page(KonselorPengaturanPage)} />
      </Route>

      <Route path="/admin" element={<ProtectedRoute allowedRoles={["admin"]}>{roleLayout(AdminLayout)}</ProtectedRoute>}>
        <Route index element={page(AdminBerandaPage)} />
        <Route path="aktivitas" element={page(AdminActivityPage)} />
        <Route path="akun" element={page(AdminAkunPage)} />
        <Route path="konseling" element={page(AdminKonselingPage)} />
        <Route path="feedback" element={page(AdminFeedbackPage)} />
        <Route path="laporan" element={page(AdminLaporanPage)} />
        <Route path="periode" element={page(AdminPeriodePage)} />
        <Route path="pengaturan" element={page(AdminPengaturanPage)} />
      </Route>

      <Route path="/kepala-lmi" element={<ProtectedRoute allowedRoles={["head_lmi"]}>{roleLayout(KepalaLMILayout)}</ProtectedRoute>}>
        <Route index element={page(KepalaLMIBerandaPage)} />
        <Route path="laporan" element={page(KepalaLMILaporanPage)} />
        <Route path="feedback" element={page(KepalaLMIFeedbackPage)} />
        <Route path="pengaturan" element={page(KepalaLMIPengaturanPage)} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
