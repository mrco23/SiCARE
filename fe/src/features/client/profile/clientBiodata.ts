import type { ClientBiodataDto, ClientBiodataPatchApi } from "../../../types/api";

/**
 * Biodata akun klien untuk mengisi otomatis informed consent.
 * Batas panjang mengikuti validasi backend (be/src/validators/profile.validator.js),
 * yang juga sama dengan validasi identitas consent.
 */
export interface ClientBiodataForm {
  gender: "" | "male" | "female";
  birthplace: string;
  date_of_birth: string;
  religion: string;
  address: string;
  faculty: string;
  study_program: string;
  education: string;
}

export type ClientBiodataErrors = Partial<Record<keyof ClientBiodataForm, string>>;

export const EMPTY_CLIENT_BIODATA: ClientBiodataForm = {
  gender: "",
  birthplace: "",
  date_of_birth: "",
  religion: "",
  address: "",
  faculty: "",
  study_program: "",
  education: "",
};

export const BIODATA_MAX_ADDRESS = 300;

const TEXT_LIMITS: Record<Exclude<keyof ClientBiodataForm, "gender" | "date_of_birth">, { label: string; min: number; max: number }> = {
  birthplace: { label: "Tempat lahir", min: 2, max: 100 },
  religion: { label: "Agama", min: 1, max: 50 },
  address: { label: "Alamat", min: 1, max: BIODATA_MAX_ADDRESS },
  faculty: { label: "Fakultas", min: 2, max: 100 },
  study_program: { label: "Program studi", min: 2, max: 100 },
  education: { label: "Pendidikan terakhir", min: 1, max: 100 },
};

export const GENDER_OPTIONS = [
  { value: "male", label: "Laki-laki" },
  { value: "female", label: "Perempuan" },
] as const;

export function genderLabel(value: ClientBiodataForm["gender"] | null | undefined): string {
  return GENDER_OPTIONS.find((option) => option.value === value)?.label ?? "";
}

/** Tanggal hari ini (zona waktu perangkat) dalam format YYYY-MM-DD untuk atribut max. */
export function todayIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Semua field opsional; hanya nilai yang diisi yang divalidasi. */
export function validateClientBiodata(form: ClientBiodataForm): ClientBiodataErrors {
  const errors: ClientBiodataErrors = {};
  for (const [key, rule] of Object.entries(TEXT_LIMITS) as [keyof typeof TEXT_LIMITS, (typeof TEXT_LIMITS)[keyof typeof TEXT_LIMITS]][]) {
    const value = form[key].trim();
    if (!value) continue;
    if (value.length < rule.min) errors[key] = `${rule.label} minimal ${rule.min} karakter.`;
    else if (value.length > rule.max) errors[key] = `${rule.label} maksimal ${rule.max} karakter.`;
  }
  const dob = form.date_of_birth.trim();
  if (dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) errors.date_of_birth = "Tanggal lahir tidak valid.";
    else if (dob < "1900-01-01") errors.date_of_birth = "Tanggal lahir tidak valid.";
    else if (dob > todayIsoDate()) errors.date_of_birth = "Tanggal lahir tidak boleh di masa depan.";
  }
  return errors;
}

export function hasAnyBiodata(form: ClientBiodataForm): boolean {
  return Object.values(form).some((value) => value.trim() !== "");
}

/** Payload API: nilai dirapikan, kosong menjadi null (menghapus nilai tersimpan). */
export function toClientBiodataPayload(form: ClientBiodataForm): ClientBiodataPatchApi {
  const text = (value: string) => value.trim() || null;
  return {
    gender: form.gender || null,
    birthplace: text(form.birthplace),
    date_of_birth: text(form.date_of_birth),
    religion: text(form.religion),
    address: text(form.address),
    faculty: text(form.faculty),
    study_program: text(form.study_program),
    education: text(form.education),
  };
}

export function fromClientBiodataDto(dto: ClientBiodataDto | null | undefined): ClientBiodataForm {
  if (!dto) return { ...EMPTY_CLIENT_BIODATA };
  return {
    gender: dto.gender ?? "",
    birthplace: dto.birthplace ?? "",
    date_of_birth: dto.date_of_birth ? String(dto.date_of_birth).slice(0, 10) : "",
    religion: dto.religion ?? "",
    address: dto.address ?? "",
    faculty: dto.faculty ?? "",
    study_program: dto.study_program ?? "",
    education: dto.education ?? "",
  };
}
