import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, FileSignature, Loader2, X } from "lucide-react";
import { consentApi } from "../../features/consent/api/consentApi";
import type { GroupConsentSummaryDto } from "../../types/api";
import { Skeleton } from "../shared/Skeleton";

/**
 * Melihat informed consent yang sudah ditandatangani untuk satu permintaan konseling (hanya baca).
 * Dokumen diambil lewat tautan unduh bertanda tangan dari backend (berlaku singkat), bukan template kosong.
 */
export function SignedConsentViewerModal({
  bookingId,
  title,
  subtitle,
  onClose,
}: {
  bookingId: string;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}) {
  const [summary, setSummary] = useState<GroupConsentSummaryDto | null>(null);
  const [loadError, setLoadError] = useState("");
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [docFor, setDocFor] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState<string | null>(null);
  const [docError, setDocError] = useState("");
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    consentApi
      .getGroupConsentSummary(bookingId)
      .then((data) => active && setSummary(data))
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Status informed consent tidak dapat dimuat.");
      });
    return () => {
      active = false;
    };
  }, [bookingId]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const openDocument = async (consentId: string, name: string) => {
    setDocLoading(consentId);
    setDocError("");
    try {
      const result = await consentApi.getSignedDocumentUrl(consentId, 300);
      setDocUrl(result.downloadUrl);
      setDocFor(name);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Dokumen tidak dapat dibuka.");
    } finally {
      setDocLoading(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0c2619]/45 p-4 backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="signed-consent-title"
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-5">
          <div className="min-w-0">
            <h2 id="signed-consent-title" className="text-lg font-bold text-gray-900">
              {title ?? "Informed Consent"}
            </h2>
            {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Tutup informed consent"
            className="rounded-lg p-2 hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {loadError ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>
          ) : !summary ? (
            <div role="status" aria-live="polite">
              <span className="sr-only">Memuat status informed consent...</span>
              <Skeleton className="h-4 w-56" />
              <div className="mt-3 divide-y divide-gray-100 rounded-xl border border-gray-200">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-32" />
                    </div>
                    <Skeleton className="h-8 w-32 rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-600">
                {summary.signed_count} dari {summary.total_participants} peserta sudah menandatangani.
              </p>
              <ul className="mt-3 divide-y divide-gray-100 rounded-xl border border-gray-200">
                {summary.participants.map((participant) => {
                  const signed = participant.consent_status === "signed" && participant.consent_id;
                  return (
                    <li
                      key={participant.participant_id}
                      className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900">{participant.display_name}</p>
                        {signed ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Sudah menandatangani
                          </p>
                        ) : (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <Clock className="h-3.5 w-3.5" /> Belum menandatangani
                          </p>
                        )}
                      </div>
                      {signed && (
                        <button
                          type="button"
                          disabled={docLoading === participant.consent_id}
                          onClick={() => void openDocument(participant.consent_id as string, participant.display_name)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft disabled:opacity-50"
                        >
                          {docLoading === participant.consent_id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <FileSignature className="h-4 w-4" />
                          )}
                          Lihat dokumen
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {summary.participants.length === 0 && (
                <p className="mt-3 text-sm italic text-gray-500">Belum ada data informed consent untuk sesi ini.</p>
              )}
              {docError && (
                <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{docError}</p>
              )}
              {docUrl && (
                <div className="mt-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-900">Dokumen bertanda tangan · {docFor}</p>
                    <a
                      href={docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                    >
                      <ExternalLink className="h-4 w-4" /> Buka di tab baru
                    </a>
                  </div>
                  <object
                    data={`${docUrl}#toolbar=0&navpanes=0`}
                    type="application/pdf"
                    className="h-[55vh] w-full rounded-xl border border-gray-200"
                    aria-label={`Dokumen informed consent ${docFor ?? ""}`}
                  >
                    <p className="p-6 text-center text-sm text-gray-600">
                      Browser tidak dapat menampilkan PDF. Gunakan tautan "Buka di tab baru".
                    </p>
                  </object>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
