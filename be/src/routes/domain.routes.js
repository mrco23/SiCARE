import { Router } from "express";
import { z } from "zod";
import { getSupabaseAdminClient, isSupabaseConfigured } from "../config/supabase.js";
import { env } from "../config/env.js";
import { allowRoles, authenticate } from "../middleware/auth.js";
import { asyncHandler, HttpError, parseBody, sendData, supabaseError } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { matchesImageMime } from "../lib/imageSignature.js";
import { indonesianPhoneSchema } from "../validators/shared.validator.js";
import { clientBiodataSchema } from "../validators/profile.validator.js";
import { getClientBiodata, hasBiodataInput, saveClientBiodata } from "../services/clientBiodata.service.js";
import { homepageLogoService } from "../services/homepageLogo.service.js";

const router = Router();
const uuid = z.string().uuid();
const profilePatchSchema = z.object({
  full_name: z.string().trim().min(1).max(160).optional(),
  phone_e164: indonesianPhoneSchema.nullable().optional(),
}).strict();
const MAX_PUBLIC_AVAILABILITY_RANGE_MS = 90 * 24 * 60 * 60 * 1000;
const availabilityQuerySchema = z.object({
  counselor_id: uuid.optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
}).strict();
const feedbackQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) }).strict();
const supa = () => {
  if (!isSupabaseConfigured()) {
    throw new HttpError(503, "SUPABASE_NOT_CONFIGURED", "Supabase belum dikonfigurasi pada server.");
  }
  return getSupabaseAdminClient();
};

// The server-side Supabase client bypasses RLS, so active counselor check is enforced here.
/**
 * Riwayat pendidikan publik per konselor (counselor_educations). Bila tabel belum dimigrasi
 * atau gagal dibaca, daftar konselor tetap tampil tanpa pendidikan.
 */
async function loadPublicEducations(counselorIds) {
  const map = new Map();
  if (!counselorIds.length) return map;
  const { data, error } = await supa()
    .from("counselor_educations")
    .select("id,counselor_profile_id,institution,degree,graduation_year")
    .in("counselor_profile_id", counselorIds)
    .order("graduation_year", { ascending: false })
    .order("created_at", { ascending: true });
  if (error) {
    console.warn("[public/counselors] riwayat pendidikan tidak dapat dibaca:", error.code ?? error.message);
    return map;
  }
  for (const row of data ?? []) {
    const list = map.get(row.counselor_profile_id) ?? [];
    list.push({ id: row.id, institution: row.institution, degree: row.degree, graduation_year: row.graduation_year });
    map.set(row.counselor_profile_id, list);
  }
  return map;
}

async function loadPublicCounselors() {
  const { data: activeProfiles, error: profileError } = await supa()
    .from("profiles")
    .select("id,full_name")
    .eq("app_role", "counselor")
    .eq("account_status", "active")
    .order("full_name");
  if (profileError) supabaseError(profileError);

  const active = activeProfiles ?? [];
  if (!active.length) return [];

  const { data: counselorProfiles, error: counselorError } = await supa()
    .from("counselor_profiles")
    .select("profile_id,public_name,headline,bio,specialties,years_experience,photo_path")
    .in("profile_id", active.map((profile) => profile.id));
  if (counselorError) supabaseError(counselorError);

  const counselorMap = new Map((counselorProfiles ?? []).map((cp) => [cp.profile_id, cp]));
  const educationMap = await loadPublicEducations(active.map((profile) => profile.id));

  return active
    .map((profile) => {
      const cp = counselorMap.get(profile.id);
      const publicName = cp?.public_name?.trim() || profile.full_name?.trim() || "";
      return {
        profile_id: profile.id,
        public_name: publicName,
        headline: cp?.headline ?? null,
        bio: cp?.bio ?? null,
        specialties: cp?.specialties ?? [],
        years_experience: cp?.years_experience ?? null,
        photo_path: cp?.photo_path ?? null,
        educations: educationMap.get(profile.id) ?? [],
      };
    })
    .filter((profile) => profile.public_name.trim().length > 0)
    .sort((a, b) => a.public_name.localeCompare(b.public_name));
}

router.get("/public/hero-motivations", asyncHandler(async (_request, response) => {
  const { data, error } = await supa().from("hero_motivations")
    .select("id,content")
    .eq("is_active", true)
    .order("created_at", { ascending: true });
  if (error) supabaseError(error, "Kalimat motivasi publik tidak dapat dibaca.");
  return sendData(response, data ?? []);
}));

router.get("/public/homepage-logo", asyncHandler(async (_request, response) => {
  return sendData(response, await homepageLogoService.getLogo(supa()));
}));

router.get("/public/counselors", asyncHandler(async (_request, response) => {
  return sendData(response, await loadPublicCounselors());
}));

router.get("/public/periods", asyncHandler(async (_request, response) => {
  const { data, error } = await supa().from("academic_periods")
    .select("id,academic_year,semester,starts_on,ends_on")
    .order("starts_on", { ascending: false });
  if (error) supabaseError(error);
  return sendData(response, data ?? []);
}));

router.get("/public/availability", asyncHandler(async (request, response) => {
  const parsed = availabilityQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Filter jadwal tidak valid.", parsed.error.issues);
  }

  const now = Date.now();
  const from = parsed.data.from ?? new Date(now).toISOString();
  const fromMs = Date.parse(from);
  const toMs = parsed.data.to ? Date.parse(parsed.data.to) : fromMs + MAX_PUBLIC_AVAILABILITY_RANGE_MS;
  if (toMs < fromMs) {
    throw new HttpError(400, "INVALID_DATE_RANGE", "Tanggal akhir harus sama dengan atau setelah tanggal mulai.");
  }
  if (toMs - fromMs > MAX_PUBLIC_AVAILABILITY_RANGE_MS) {
    throw new HttpError(400, "DATE_RANGE_TOO_LARGE", "Rentang pencarian jadwal maksimal 90 hari.");
  }

  const counselors = await loadPublicCounselors();
  const publicIds = counselors.map((profile) => profile.profile_id);
  if (!publicIds.length) return sendData(response, []);
  if (parsed.data.counselor_id && !publicIds.includes(parsed.data.counselor_id)) return sendData(response, []);

  const counselorIds = parsed.data.counselor_id ? [parsed.data.counselor_id] : publicIds;
  const { data, error } = await supa().rpc("sicare_public_availability", {
    p_counselor_ids: counselorIds,
    p_from: from,
    p_to: new Date(toMs).toISOString(),
    p_limit: parsed.data.limit,
  });
  if (error) supabaseError(error, "Jadwal publik tidak dapat dibaca.");
  return sendData(response, data ?? []);
}));

router.get("/public/feedback", asyncHandler(async (request, response) => {
  const parsed = feedbackQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new HttpError(400, "VALIDATION_ERROR", "Filter feedback tidak valid.", parsed.error.issues);
  }
  const counselors = await loadPublicCounselors();
  const publicIds = counselors.map((profile) => profile.profile_id);
  if (!publicIds.length) return sendData(response, []);

  const { data, error } = await supa().from("feedback")
    .select("id,rating,comment,counselor_id,created_at")
    .eq("moderation_status", "shown")
    .in("counselor_id", publicIds)
    .order("created_at", { ascending: false })
    .limit(parsed.data.limit);
  if (error) supabaseError(error, "Feedback publik tidak dapat dibaca.");
  return sendData(response, data ?? []);
}));

router.get("/profile", authenticate, (request, response) => sendData(response, request.auth.profile));

router.patch("/profile", authenticate, asyncHandler(async (request, response) => {
  const input = parseBody(profilePatchSchema, request.body);
  if (Object.keys(input).length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", "Minimal satu field profil harus dikirim.");
  }
  const { data, error } = await supa().from("profiles")
    .update(input)
    .eq("id", request.auth.user.id)
    .select("id,identity_code,full_name,app_role,member_category,account_status,phone_e164,created_at,updated_at")
    .single();
  if (error) supabaseError(error, "Profil tidak dapat diperbarui.");
  await writeAudit({
    actorUserId: request.auth.user.id,
    action: "profile.update",
    entityType: "profile",
    entityId: request.auth.user.id,
    metadata: { field: Object.keys(input).join(",") },
  });
  return sendData(response, data);
}));

// Biodata klien untuk prefill informed consent. Hanya akun klien; nilai biodata tidak
// masuk ke metadata audit (hanya nama field).
router.get("/profile/biodata", authenticate, allowRoles("client"), asyncHandler(async (request, response) => {
  const biodata = await getClientBiodata(supa(), request.auth.profile);
  return sendData(response, biodata);
}));

router.patch("/profile/biodata", authenticate, allowRoles("client"), asyncHandler(async (request, response) => {
  const input = parseBody(clientBiodataSchema, request.body);
  if (!hasBiodataInput(input)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Minimal satu field biodata harus dikirim.");
  }
  const client = supa();
  const written = await saveClientBiodata(client, request.auth.user.id, input);
  await writeAudit({
    actorUserId: request.auth.user.id,
    action: "profile.biodata_update",
    entityType: "profile",
    entityId: request.auth.user.id,
    metadata: { field: written.join(",") },
  });
  const profile = input.gender !== undefined
    ? { ...request.auth.profile, gender: input.gender }
    : request.auth.profile;
  return sendData(response, await getClientBiodata(client, profile));
}));

const ALLOWED_PHOTO_MIMES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const photoUploadSchema = z.object({
  image_data: z.string().min(1, "Data foto tidak boleh kosong."),
}).strict();

function parseImageDataUrl(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/is.exec(dataUrl.trim());
  if (!match) {
    throw new HttpError(400, "INVALID_PHOTO_FORMAT", "Format foto harus JPG, PNG, atau WebP.");
  }
  const mimeType = match[1].toLowerCase();
  const base64Data = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Data, "base64");
  if (buffer.length > MAX_PHOTO_BYTES) {
    throw new HttpError(400, "PHOTO_TOO_LARGE", "Ukuran foto maksimal 2 MB.");
  }
  // The data URL MIME comes from the client; the bytes must match it before anything is stored (QA-14).
  if (!matchesImageMime(buffer, mimeType)) {
    throw new HttpError(400, "INVALID_PHOTO_FORMAT", "Isi file tidak sesuai dengan format JPG, PNG, atau WebP.");
  }
  const ext = ALLOWED_PHOTO_MIMES.get(mimeType) || "jpg";
  return { mimeType, buffer, ext };
}

router.post("/profile/photo", authenticate, asyncHandler(async (request, response) => {
  const userRole = request.auth.profile.app_role;
  if (userRole === "admin") {
    throw new HttpError(403, "FORBIDDEN", "Foto profil administrator SiCARE menggunakan logo resmi dan tidak dapat diubah.");
  }

  const input = parseBody(photoUploadSchema, request.body);
  const { mimeType, buffer, ext } = parseImageDataUrl(input.image_data);
  const userId = request.auth.user.id;
  const admin = supa();

  // Find previous photo path to clean up after upload
  let oldPath = null;
  if (userRole === "counselor") {
    const { data: cp } = await admin
      .from("counselor_profiles")
      .select("photo_path")
      .eq("profile_id", userId)
      .maybeSingle();
    oldPath = cp?.photo_path || null;
  }
  if (!oldPath) {
    oldPath = request.auth.user.user_metadata?.avatar_url || null;
  }

  const filename = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error: uploadError } = await admin.storage
    .from("avatars")
    .upload(filename, buffer, { contentType: mimeType, upsert: true });

  if (uploadError) {
    throw new HttpError(500, "STORAGE_UPLOAD_FAILED", "Gagal mengunggah foto profil ke penyimpanan.");
  }

  // Remove old photo object if it belonged to this user in avatars bucket
  if (oldPath && typeof oldPath === "string") {
    const cleanOld = oldPath.replace(/^avatars\//, "").replace(/^\/+/, "");
    if (cleanOld.startsWith(`${userId}/`) && cleanOld !== filename) {
      await admin.storage.from("avatars").remove([cleanOld]).catch(() => null);
    }
  }

  // Persist storage path in counselor_profiles if counselor
  if (userRole === "counselor") {
    const { error: cpError } = await admin.from("counselor_profiles").upsert({
      profile_id: userId,
      photo_path: filename,
      updated_at: new Date().toISOString(),
    }, { onConflict: "profile_id" });
    if (cpError) {
      console.error("Failed to update counselor_profiles photo_path", cpError);
    }
  }

  // Update Supabase Auth user_metadata for all roles
  const currentUserMeta = request.auth.user.user_metadata || {};
  await admin.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...currentUserMeta,
      avatar_url: filename,
    },
  }).catch((err) => {
    console.error("Failed to update user_metadata avatar_url", err);
  });

  await writeAudit({
    actorUserId: userId,
    action: "profile.photo_upload",
    entityType: "profile",
    entityId: userId,
    metadata: { filename },
  });

  const baseUrl = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  const photoUrl = `${baseUrl}/storage/v1/object/public/avatars/${filename}`;

  return sendData(response, {
    storage_path: filename,
    photo_url: photoUrl,
  });
}));

router.delete("/profile/photo", authenticate, asyncHandler(async (request, response) => {
  const userRole = request.auth.profile.app_role;
  if (userRole === "admin") {
    throw new HttpError(403, "FORBIDDEN", "Foto profil administrator SiCARE tidak dapat diubah.");
  }

  const userId = request.auth.user.id;
  const admin = supa();

  let oldPath = null;
  if (userRole === "counselor") {
    const { data: cp } = await admin
      .from("counselor_profiles")
      .select("photo_path")
      .eq("profile_id", userId)
      .maybeSingle();
    oldPath = cp?.photo_path || null;
  }
  if (!oldPath) {
    oldPath = request.auth.user.user_metadata?.avatar_url || null;
  }

  if (oldPath && typeof oldPath === "string") {
    const cleanOld = oldPath.replace(/^avatars\//, "").replace(/^\/+/, "");
    if (cleanOld.startsWith(`${userId}/`)) {
      await admin.storage.from("avatars").remove([cleanOld]).catch(() => null);
    }
  }

  if (userRole === "counselor") {
    await admin.from("counselor_profiles").update({
      photo_path: null,
      updated_at: new Date().toISOString(),
    }).eq("profile_id", userId);
  }

  const currentUserMeta = request.auth.user.user_metadata || {};
  await admin.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...currentUserMeta,
      avatar_url: null,
    },
  }).catch((err) => {
    console.error("Failed to clear user_metadata avatar_url", err);
  });

  await writeAudit({
    actorUserId: userId,
    action: "profile.photo_delete",
    entityType: "profile",
    entityId: userId,
    metadata: { deleted_path: oldPath },
  });

  return sendData(response, {
    success: true,
    message: "Foto profil berhasil dihapus.",
  });
}));

export default router;
