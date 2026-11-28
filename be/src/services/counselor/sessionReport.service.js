// @ts-check
import { getSupabaseAdminClient, isSupabaseConfigured } from "../../config/supabase.js";
import { HttpError, supabaseError } from "../../lib/http.js";
import { writeAudit } from "../../lib/audit.js";

const supa = () => {
  if (!isSupabaseConfigured())
    throw new HttpError(
      503,
      "SUPABASE_NOT_CONFIGURED",
      "Supabase belum dikonfigurasi pada server.",
    );
  return getSupabaseAdminClient();
};

/** Hanya konselor yang menangani sesi, dan hanya sesi yang sudah selesai. */
async function loadOwnCompletedSession(counselorId, sessionId) {
  const { data, error } = await supa()
    .from("counseling_sessions")
    .select("id,booking_id,counselor_id,starts_at,ends_at,status,room,completed_at")
    .eq("id", sessionId)
    .maybeSingle();

  if (error) supabaseError(error, "Sesi konseling tidak dapat dibaca.");
  if (!data || data.counselor_id !== counselorId) {
    throw new HttpError(404, "SESSION_NOT_FOUND", "Sesi konseling tidak ditemukan.");
  }
  if (data.status !== "completed") {
    throw new HttpError(409, "SESSION_NOT_COMPLETED", "Sesi konseling belum selesai.");
  }
  return data;
}

function notesLockedError() {
  return new HttpError(409, "SESSION_NOTES_LOCKED", "Catatan sesi sudah tersimpan dan tidak dapat diubah.");
}

export const counselorSessionReportService = {
  /**
   * Catatan sesi yang sudah tersimpan dikunci (keputusan pengguna 2026-11-28): konselor hanya
   * dapat mengisi catatan satu kali untuk sesi selesai yang belum punya catatan (mis. sesi lama
   * sebelum catatan wajib). Catatan yang diisi saat menyelesaikan sesi tidak dapat diubah lagi.
   */
  async saveNotes(counselorId, sessionId, input) {
    await loadOwnCompletedSession(counselorId, sessionId);
    const client = supa();

    const { data: existing, error: existingError } = await client
      .from("session_notes")
      .select("session_id")
      .eq("session_id", sessionId)
      .maybeSingle();
    if (existingError) supabaseError(existingError, "Catatan sesi tidak dapat dibaca.");
    if (existing) throw notesLockedError();

    // insert (bukan upsert) agar penyimpanan bersamaan tidak saling menimpa.
    const { data, error } = await client
      .from("session_notes")
      .insert({
        session_id: sessionId,
        counselor_id: counselorId,
        counselor_note: input.counselor_note,
        client_note: input.client_note,
        follow_up: input.follow_up,
      })
      .select("session_id,counselor_note,client_note,follow_up")
      .single();

    if (error?.code === "23505") throw notesLockedError();
    if (error) supabaseError(error, "Catatan sesi tidak dapat disimpan.");

    await writeAudit({
      actorUserId: counselorId,
      action: "counselor.session_notes.update",
      entityType: "session",
      entityId: sessionId,
      metadata: { role: "counselor" },
    });

    return data;
  },

  /** Data laporan satu sesi. `counselor_note` sengaja tidak pernah dipilih. */
  async getReport(counselorId, sessionId, participantId) {
    const session = await loadOwnCompletedSession(counselorId, sessionId);
    const client = supa();

    const { data: booking, error: bookingError } = await client
      .from("bookings")
      .select("id,service_type,booking_participants(id,display_name,is_primary,is_representative)")
      .eq("id", session.booking_id)
      .maybeSingle();

    if (bookingError) supabaseError(bookingError, "Data permintaan konseling tidak dapat dibaca.");
    if (!booking) throw new HttpError(404, "BOOKING_NOT_FOUND", "Permintaan konseling tidak ditemukan.");

    const participants = booking.booking_participants ?? [];
    const participant = participantId
      ? participants.find((p) => p.id === participantId)
      : (participants.find((p) => p.is_primary || p.is_representative) ?? participants[0]);
    if (!participant && participantId) {
      throw new HttpError(404, "PARTICIPANT_NOT_FOUND", "Peserta tidak ditemukan pada sesi ini.");
    }
    // Booking lama baru memiliki baris peserta setelah alur consent dibuka.
    if (!participant) {
      throw new HttpError(
        409,
        "CONSENT_NOT_SIGNED",
        "Informed consent peserta ini belum ditandatangani, sehingga laporan belum dapat dicetak.",
      );
    }

    const { data: consent, error: consentError } = await client
      .from("informed_consents")
      .select("id,status,identity_snapshot,signed_at")
      .eq("booking_id", booking.id)
      .eq("booking_participant_id", participant.id)
      .eq("status", "signed")
      .order("signed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (consentError) supabaseError(consentError, "Informed consent tidak dapat dibaca.");
    if (!consent) {
      throw new HttpError(
        409,
        "CONSENT_NOT_SIGNED",
        "Informed consent peserta ini belum ditandatangani, sehingga laporan belum dapat dicetak.",
      );
    }

    const { data: notes, error: notesError } = await client
      .from("session_notes")
      .select("client_note,follow_up")
      .eq("session_id", sessionId)
      .maybeSingle();

    if (notesError) supabaseError(notesError, "Catatan sesi tidak dapat dibaca.");

    const { data: counselor, error: counselorError } = await client
      .from("profiles")
      .select("full_name,sipp_silp_number")
      .eq("id", counselorId)
      .maybeSingle();

    if (counselorError) supabaseError(counselorError, "Data konselor tidak dapat dibaca.");

    const identity = /** @type {Record<string, any>} */ (consent.identity_snapshot ?? {});
    return {
      session: {
        id: session.id,
        starts_at: session.starts_at,
        ends_at: session.ends_at,
        completed_at: session.completed_at,
        room: session.room,
        service_type: booking.service_type,
      },
      participants: participants.map((p) => ({ id: p.id, display_name: p.display_name })),
      participant_id: participant.id,
      client: {
        full_name: identity.full_name ?? participant.display_name,
        faculty: identity.faculty ?? null,
        study_program: identity.study_program ?? null,
        nim: identity.nim ?? null,
        birthplace: identity.birthplace ?? null,
        date_of_birth: identity.date_of_birth ?? null,
        gender: identity.gender ?? null,
        religion: identity.religion ?? null,
        education: identity.education ?? null,
        address: identity.address ?? null,
        phone_e164: identity.phone_e164 ?? null,
      },
      notes: {
        client_note: notes?.client_note ?? null,
        follow_up: notes?.follow_up ?? null,
      },
      counselor: {
        full_name: counselor?.full_name ?? null,
        sipp_silp_number: counselor?.sipp_silp_number ?? null,
      },
    };
  },
};
