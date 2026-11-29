import { validateIndonesianPhone } from "../../../lib/accountRules";

/**
 * Data kontak yang disimpan di public.profiles. Biodata (alamat, pendidikan, dll.)
 * berada di clientBiodata.ts dan disimpan lewat endpoint /profile/biodata.
 */
export interface ClientProfile {
  phone: string;
}

export type ClientProfileErrors = Partial<Record<"phone", string>>;

export function normalizePhoneToE164(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "").trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("0")) {
    return `+62${cleaned.slice(1)}`;
  }
  if (cleaned.startsWith("62")) {
    return `+${cleaned}`;
  }
  return cleaned;
}

/** Pure profile validation; profile and password drafts remain component-local. */
export function validateClientProfile(profile: ClientProfile): ClientProfileErrors {
  const errors: ClientProfileErrors = {};
  const phoneError = validateIndonesianPhone(profile.phone, { required: true });
  if (phoneError) errors.phone = phoneError;
  return errors;
}
