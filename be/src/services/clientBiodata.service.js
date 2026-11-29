import { HttpError } from "../lib/http.js";
import { CLIENT_DETAIL_FIELDS } from "../validators/profile.validator.js";

/**
 * Biodata akun klien (public.client_profile_details + public.profiles.gender).
 * Dipakai untuk mengisi otomatis formulir informed consent milik akun itu sendiri.
 * Nilai biodata tidak pernah ditulis ke log atau metadata audit; hanya nama field.
 */

export const PROFILE_GENDER_TO_CONSENT = Object.freeze({ male: "Laki-laki", female: "Perempuan" });

const DETAIL_COLUMNS = [...CLIENT_DETAIL_FIELDS, "updated_at"].join(",");
const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205"]);

function isMissingTable(error) {
  return MISSING_TABLE_CODES.has(String(error?.code ?? ""));
}

function biodataStorageError(error, fallbackMessage) {
  if (isMissingTable(error)) {
    return new HttpError(
      503,
      "BIODATA_NOT_AVAILABLE",
      "Penyimpanan biodata belum tersedia di server. Hubungi admin LMI.",
    );
  }
  return new HttpError(503, "BIODATA_STORAGE_FAILED", fallbackMessage);
}

/** True bila input memuat minimal satu field biodata yang dikirim (termasuk null untuk menghapus). */
export function hasBiodataInput(input) {
  if (!input) return false;
  return ["gender", ...CLIENT_DETAIL_FIELDS].some((field) => input[field] !== undefined);
}

/** Bentuk respons API: semua field selalu ada, null bila belum diisi. */
export function toBiodataDto(profile, details) {
  const dto = { gender: profile?.gender ?? null };
  for (const field of CLIENT_DETAIL_FIELDS) dto[field] = details?.[field] ?? null;
  dto.updated_at = details?.updated_at ?? null;
  return dto;
}

export async function loadClientDetails(supa, profileId) {
  const { data, error } = await supa
    .from("client_profile_details")
    .select(DETAIL_COLUMNS)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) throw biodataStorageError(error, "Biodata tidak dapat dibaca.");
  return data ?? null;
}

export async function getClientBiodata(supa, profile) {
  const details = await loadClientDetails(supa, profile.id);
  return toBiodataDto(profile, details);
}

/**
 * Menyimpan biodata (partial update). Field undefined tidak diubah, null menghapus nilai.
 * Urutan: detail lalu gender. Bila salah satu gagal, error dikembalikan dan klien perlu
 * memuat ulang biodata untuk melihat kondisi tersimpan yang sebenarnya.
 * @returns {Promise<string[]>} nama field yang ditulis (untuk audit, tanpa nilai)
 */
export async function saveClientBiodata(supa, profileId, input) {
  const detailPatch = {};
  for (const field of CLIENT_DETAIL_FIELDS) {
    if (input[field] !== undefined) detailPatch[field] = input[field];
  }
  const written = [];

  if (Object.keys(detailPatch).length > 0) {
    const { error } = await supa
      .from("client_profile_details")
      .upsert({ profile_id: profileId, ...detailPatch }, { onConflict: "profile_id" });
    if (error) throw biodataStorageError(error, "Biodata tidak dapat disimpan.");
    written.push(...Object.keys(detailPatch));
  }

  if (input.gender !== undefined) {
    const { error } = await supa.from("profiles").update({ gender: input.gender }).eq("id", profileId);
    if (error) throw new HttpError(503, "BIODATA_STORAGE_FAILED", "Jenis kelamin tidak dapat disimpan.");
    written.push("gender");
  }

  return written;
}

/**
 * Field identitas consent yang dapat diisi dari biodata akun. Response-only: nilai baru
 * benar-benar tersimpan di consent setelah klien meninjau dan menandatangani.
 */
export function biodataToConsentIdentity(profile, details) {
  const identity = {
    gender: PROFILE_GENDER_TO_CONSENT[profile?.gender] ?? null,
  };
  for (const field of CLIENT_DETAIL_FIELDS) identity[field] = details?.[field] ?? null;
  return identity;
}

/**
 * Memuat biodata untuk prefill consent. Prefill hanya kemudahan, jadi kegagalan baca
 * (mis. migrasi belum diterapkan) tidak menggagalkan alur consent; hanya kode error dicatat.
 */
export async function loadDetailsForPrefill(supa, profileId) {
  try {
    return await loadClientDetails(supa, profileId);
  } catch (error) {
    console.error("Biodata prefill skipped", { code: error?.code ?? "UNKNOWN" });
    return null;
  }
}
