import { useState } from "react";
import { AlertCircle, Loader2, X, XCircle } from "lucide-react";
import { ApiError } from "../../lib/api";
import { sicareApi } from "../../lib/sicareApi";
import type { SessionDetailDto } from "../../types/api";

export type CancelSessionTarget = {
  sessionId: string;
  /** Nama klien atau kelompok, untuk subjudul dan pesan sukses. */
  clientLabel: string;
  /** Mis. "Sabtu, 28 November 2026 · 13.00 – 14.00 WITA". */
  scheduleLabel: string;
  /** true: sesi sedang berlangsung, jadi aksi ini "Hentikan Sesi". */
  ongoing: boolean;
};

/**
 * Modal pembatalan sesi oleh konselor, dipakai bersama halaman Aktivitas dan Jadwal agar
 * teks, validasi alasan, dan penanganan error sama. Sukses hanya diumumkan lewat
 * `onCancelled` setelah server mengonfirmasi (PATCH /sessions/:id/status).
 */
export function CancelSessionModal({
  target,
  onClose,
  onCancelled,
}: {
  target: CancelSessionTarget;
  onClose: () => void;
  onCancelled: (result: SessionDetailDto) => void | Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { ongoing } = target;

  const close = () => {
    if (!submitting) onClose();
  };

  const confirm = async () => {
    if (submitting) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Tuliskan alasan pembatalan (minimal 3 karakter) agar klien mengetahuinya.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await sicareApi.transitionSession(target.sessionId, {
        status: "cancelled",
        reason: trimmed,
      });
      await onCancelled(result);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Gagal membatalkan sesi konseling.");
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c2619]/45 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-session-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="cancel-session-title" className="text-lg font-bold text-gray-900">
              {ongoing ? "Hentikan Sesi Konseling?" : "Batalkan Sesi Konseling?"}
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              {target.clientLabel} · {target.scheduleLabel}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={close}
            aria-label="Tutup"
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm text-gray-600">
          {ongoing
            ? "Sesi dan permintaan konseling terkait akan dihentikan dan ketersediaan Anda dibuka kembali. Klien menerima notifikasi beserta alasan di bawah, dan pengingat yang belum terkirim dibatalkan."
            : "Sesi dan permintaan konseling terkait akan dibatalkan dan ketersediaan Anda dibuka kembali. Klien menerima notifikasi beserta alasan di bawah, dan pengingat yang belum terkirim dibatalkan."}
        </p>
        {!ongoing && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            Klien <b>tidak</b> ditawari jadwal pengganti dengan Anda. Gunakan <b>Jadwal Ulang</b>{" "}
            di halaman Aktivitas bila Anda hanya berhalangan pada jam ini.
          </div>
        )}

        <label className="mt-4 block text-sm font-semibold text-gray-900">
          Alasan pembatalan <span className="text-red-600">*</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            rows={3}
            disabled={submitting}
            placeholder={
              ongoing
                ? "Contoh: Klien tidak hadir sampai 15 menit setelah jadwal dimulai."
                : "Contoh: Kasus ini kami rujuk ke psikolog klinis untuk penanganan lanjutan."
            }
            className="mt-2 w-full rounded-xl border border-gray-300 p-3 text-sm font-normal outline-none focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/15"
          />
          <span className="mt-1 block text-xs font-normal text-gray-500">
            Alasan ini dikirim ke klien. Jangan tuliskan isi konseling.
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={close}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Kembali
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void confirm()}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
            {ongoing ? "Ya, Hentikan Sesi" : "Ya, Batalkan Sesi"}
          </button>
        </div>
      </div>
    </div>
  );
}
