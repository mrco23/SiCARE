import { z } from "zod";
import { HttpError, parseBody, sendData } from "../lib/http.js";
import { env } from "../config/env.js";
import { writeAudit } from "../lib/audit.js";
import {
  identitySchema,
  signPayloadSchema,
} from "../validators/consent.validator.js";
import {
  assertBookingReadinessAccess,
  assertMyConsentAccess,
  claimGuestInvitation,
  ensureBookingParticipants,
  getBookingConsentStatus,
  getConsentById,
  getGroupConsentSummary,
  getGuestConsent,
  getGuestSignedDocumentDownloadUrl,
  getSignedDocumentDownloadUrl,
  initializeConsentForParticipant,
  resendConsentInvitation,
  removeGroupParticipant,
  signGuestInformedConsent,
  signInformedConsent,
  updateDraftConsentIdentity,
  updateGuestDraftIdentity,
  validateGuestCapabilityState,
  verifyGuestCapabilityToken,
} from "../services/consent.service.js";
import { biodataToConsentIdentity, loadDetailsForPrefill } from "../services/clientBiodata.service.js";
import { getSupabaseAdminClient } from "../config/supabase.js";

const uuidSchema = z.string().uuid();

/**
 * Validates a path ID. An invalid ID is a client error (400 INVALID_ID, same code as the admin
 * routes), not a ZodError that the error handler would turn into a 500 (QA-05).
 *
 * @param {unknown} value
 * @param {string} label shown in the message, e.g. "booking"
 * @returns {string}
 */
function parseIdParam(value, label) {
  const result = uuidSchema.safeParse(value);
  if (!result.success) throw new HttpError(400, "INVALID_ID", `ID ${label} tidak valid.`);
  return result.data;
}
const claimSchema = z.object({
  token: z.string().trim().min(10).max(128),
});

/**
 * Fills empty identity fields of the signer's own participant record from their
 * account profile and biodata (client_profile) so the consent form starts
 * pre-filled. Response-only: nothing is written until the client reviews the data and signs.
 * Values already entered on the participant record always win.
 */
export function prefillParticipantFromProfile(participant, profile, details = null) {
  if (!participant || !profile) return participant;
  const blank = (value) => value === null || value === undefined || String(value).trim() === "";
  const fallback = {
    full_name: profile.full_name,
    nim: profile.identity_code,
    phone_e164: profile.phone_e164,
    ...biodataToConsentIdentity(profile, details),
  };
  const next = { ...participant };
  for (const [field, value] of Object.entries(fallback)) {
    if (blank(next[field]) && !blank(value)) next[field] = value;
  }
  return next;
}

function parseSignatureBase64(dataOrBase64) {
  let base64 = dataOrBase64;
  if (base64.includes(",")) {
    base64 = base64.split(",")[1];
  }
  return Buffer.from(base64, "base64");
}

/**
 * Kontrak respons GET /consents/booking/:bookingId/readiness (snake_case, sesuai
 * BookingConsentReadinessDto di fe/src/types/api.ts). Sebelumnya objek camelCase dari service
 * dikirim apa adanya, sehingga frontend membaca is_fully_consented = undefined dan tombol
 * "Mulai Sesi" konselor selalu terkunci walau consent sudah lengkap.
 */
export function toReadinessDto(bookingId, status) {
  return {
    booking_id: bookingId,
    service_type: status.serviceType ?? null,
    active_template_version: status.activeTemplateVersion ?? null,
    total_participants: status.totalParticipants ?? 0,
    signed_participants: status.signedParticipants ?? 0,
    pending_participants: status.pendingParticipants ?? 0,
    template_compliant: Boolean(status.templateCompliant),
    is_fully_consented: Boolean(status.isFullyConsented),
    participants: status.participants ?? [],
  };
}

export const consentController = {
  async getMyConsent(req, res) {
    const bookingId = parseIdParam(req.params.bookingId, "booking");
    const authUser = req.auth.user;

    // Access first, then initialize: a caller with no link to the booking must not cause any write.
    await assertMyConsentAccess({ bookingId, authUser });
    const participants = await ensureBookingParticipants({
      bookingId,
      actorUserId: authUser.id,
      actorType: "user",
    });
    const myParticipant = participants.find((p) => p.user_id === authUser.id);

    if (!myParticipant) {
      throw new HttpError(404, "PARTICIPANT_NOT_FOUND", "Anda tidak terdaftar sebagai peserta dalam sesi konseling ini.");
    }

    const { consent } = await initializeConsentForParticipant({
      bookingId,
      participantId: myParticipant.id,
    });

    const fullConsent = await getConsentById({
      consentId: consent.id,
      authUser,
      authRole: req.auth.profile.app_role,
    });

    // Prefill only the signer's own record, from the signer's own account. In a group
    // booking each registered member is pre-filled from their own biodata, never the requester's.
    if (fullConsent?.status !== "signed" && fullConsent?.booking_participants?.user_id === authUser.id) {
      const details = await loadDetailsForPrefill(getSupabaseAdminClient(), authUser.id);
      fullConsent.booking_participants = prefillParticipantFromProfile(
        fullConsent.booking_participants,
        req.auth.profile,
        details,
      );
    }

    return sendData(res, fullConsent);
  },

  async getReadiness(req, res) {
    const bookingId = parseIdParam(req.params.bookingId, "booking");
    await assertBookingReadinessAccess({
      bookingId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
    });
    const status = await getBookingConsentStatus({ bookingId });
    return sendData(res, toReadinessDto(bookingId, status));
  },

  async getConsent(req, res) {
    const consentId = parseIdParam(req.params.id, "persetujuan");
    const consent = await getConsentById({
      consentId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
    });

    return sendData(res, consent);
  },

  async updateDraftIdentity(req, res) {
    const consentId = parseIdParam(req.params.id, "persetujuan");
    const body = parseBody(identitySchema, req.body);

    const updated = await updateDraftConsentIdentity({
      consentId,
      authUser: req.auth.user,
      identityData: body,
    });

    return sendData(res, updated);
  },

  async signConsent(req, res) {
    const consentId = parseIdParam(req.params.id, "persetujuan");
    const body = parseBody(signPayloadSchema, req.body);
    const signatureBuffer = parseSignatureBase64(body.signature_base64);

    const result = await signInformedConsent({
      consentId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
      signatureBuffer,
      agreementAccepted: body.agreement_accepted,
      identityData: body.identity || {},
      idempotencyKey: body.idempotency_key,
    });

    return sendData(res, result, 200);
  },

  async getDocumentUrl(req, res) {
    const consentId = parseIdParam(req.params.id, "persetujuan");
    const expiresIn = req.query.expires_in ? parseInt(req.query.expires_in, 10) : 60;

    const doc = await getSignedDocumentDownloadUrl({
      consentId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
      expiresInSeconds: Math.min(Math.max(expiresIn, 30), 300),
    });

    return sendData(res, doc);
  },

  async getGroupSummary(req, res) {
    const bookingId = parseIdParam(req.params.bookingId, "booking");
    const summary = await getGroupConsentSummary({
      bookingId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
    });
    return sendData(res, summary);
  },

  async removeParticipant(req, res) {
    const bookingId = parseIdParam(req.params.bookingId, "booking");
    const participantId = parseIdParam(req.params.participantId, "peserta");
    const result = await removeGroupParticipant({
      bookingId,
      participantId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
    });
    await writeAudit({
      actorUserId: req.auth.user.id,
      action: "booking.participant.remove",
      entityType: "booking",
      entityId: bookingId,
      // Tanpa nama/nomor anggota (AGENTS.md sec. 3).
      metadata: { role: req.auth.profile.app_role, active_participants: result.active_participants },
    });
    return sendData(res, result);
  },

  async resendInvitation(req, res) {
    const bookingId = parseIdParam(req.params.bookingId, "booking");
    const participantId = parseIdParam(req.params.participantId, "peserta");

    const result = await resendConsentInvitation({
      bookingId,
      participantId,
      authUser: req.auth.user,
      authRole: req.auth.profile.app_role,
    });

    return sendData(res, result);
  },

  async authenticateGuestMiddleware(req, res, next) {
    res.setHeader("Referrer-Policy", "no-referrer");

    let token = null;
    if (req.headers.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)sicare_guest_token=([^;]*)/);
      if (match) token = decodeURIComponent(match[1]);
    }
    if (!token && req.headers["x-guest-capability-token"]) {
      token = req.headers["x-guest-capability-token"];
    }
    if (!token && req.headers["x-guest-token"]) {
      token = req.headers["x-guest-token"];
    }
    if (!token && req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.slice(7);
    }

    const verified = verifyGuestCapabilityToken(token);
    if (!verified) {
      throw new HttpError(
        401,
        "GUEST_SESSION_EXPIRED",
        "Sesi akses tamu tidak valid atau telah kedaluwarsa. Silakan buka kembali tautan undangan WhatsApp Anda."
      );
    }

    let requiredOp = "read";
    if (req.path.endsWith("/sign")) requiredOp = "sign";
    else if (req.path.endsWith("/identity")) requiredOp = "identity";
    else if (req.path.endsWith("/document")) requiredOp = "document";

    try {
      await validateGuestCapabilityState({
        guestCapability: verified,
        requiredOperation: requiredOp,
      });
    } catch (err) {
      const status = err.status || 403;
      const code = err.code || "GUEST_ACCESS_DENIED";
      throw new HttpError(status, code, err.message);
    }

    req.guest = verified;
    next();
  },

  async claimGuestInvitation(req, res) {
    res.setHeader("Referrer-Policy", "no-referrer");
    const body = parseBody(claimSchema, req.body);
    const claimerUserId = req.auth?.user?.id || null;
    const claimerProfile = req.auth?.profile || null;
    const claimerDetails = claimerUserId && claimerProfile
      ? await loadDetailsForPrefill(getSupabaseAdminClient(), claimerUserId)
      : null;

    const result = await claimGuestInvitation({
      rawToken: body.token,
      claimerUserId,
      claimerProfile,
      claimerIdentity: claimerUserId && claimerProfile
        ? biodataToConsentIdentity(claimerProfile, claimerDetails)
        : null,
    });

    res.cookie("sicare_guest_token", result.guestToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 4 * 3600 * 1000,
    });

    return sendData(res, {
      success: true,
      guest_token: result.guestToken,
      consent_id: result.consentId,
      participant_id: result.participantId,
      booking_id: result.bookingId,
      linked_user_id: result.linkedUserId,
      consent: result.consent,
      participant: result.participant,
    });
  },

  async getGuestConsent(req, res) {
    const result = await getGuestConsent({ guestCapability: req.guest });
    return sendData(res, result);
  },

  async updateGuestDraftIdentity(req, res) {
    const body = parseBody(identitySchema, req.body);
    const updated = await updateGuestDraftIdentity({
      guestCapability: req.guest,
      identityData: body,
    });
    return sendData(res, updated);
  },

  async signGuestConsent(req, res) {
    const body = parseBody(signPayloadSchema, req.body);
    const signatureBuffer = parseSignatureBase64(body.signature_base64);

    const result = await signGuestInformedConsent({
      guestCapability: req.guest,
      signatureBuffer,
      agreementAccepted: body.agreement_accepted,
      identityData: body.identity || {},
    });

    return sendData(res, result, 200);
  },

  async getGuestDocumentUrl(req, res) {
    const expiresIn = req.query.expires_in ? parseInt(req.query.expires_in, 10) : 60;
    const doc = await getGuestSignedDocumentDownloadUrl({
      guestCapability: req.guest,
      expiresInSeconds: Math.min(Math.max(expiresIn, 30), 300),
    });
    return sendData(res, doc);
  },
};

