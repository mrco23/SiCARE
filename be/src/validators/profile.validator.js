import { z } from "zod";

/** Teks kosong atau spasi saja dianggap "tidak diisi" (null) agar dapat menghapus nilai lama. */
const blankToNull = (value) => (typeof value === "string" && value.trim() === "" ? null : value);

const optionalText = (min, max, label) =>
  z.preprocess(
    blankToNull,
    z.string().trim()
      .min(min, `${label} minimal ${min} karakter.`)
      .max(max, `${label} maksimal ${max} karakter.`)
      .nullable()
      .optional(),
  );

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealIsoDate(value) {
  if (!ISO_DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const dateOfBirthSchema = z.preprocess(
  blankToNull,
  z.string().trim()
    .refine(isRealIsoDate, "Tanggal lahir harus berformat YYYY-MM-DD.")
    .refine((value) => value >= "1900-01-01", "Tanggal lahir tidak valid.")
    .refine((value) => value <= new Date().toISOString().slice(0, 10), "Tanggal lahir tidak boleh di masa depan.")
    .nullable()
    .optional(),
);

/**
 * Biodata akun klien yang dipakai untuk mengisi otomatis informed consent.
 * Batas panjang mengikuti identitySchema consent agar data yang tersimpan langsung lolos
 * validasi saat penandatanganan. Semua field opsional; null menghapus nilai tersimpan.
 * gender memakai nilai profiles.gender (male/female), bukan label consent.
 */
export const clientBiodataSchema = z.object({
  gender: z.preprocess(blankToNull, z.enum(["male", "female"]).nullable().optional()),
  birthplace: optionalText(2, 100, "Tempat lahir"),
  date_of_birth: dateOfBirthSchema,
  religion: optionalText(1, 50, "Agama"),
  address: optionalText(1, 300, "Alamat"),
  faculty: optionalText(2, 100, "Fakultas"),
  study_program: optionalText(2, 100, "Program studi"),
  education: optionalText(1, 100, "Pendidikan terakhir"),
}).strict();

/** Field yang disimpan di public.client_profile_details (gender ada di public.profiles). */
export const CLIENT_DETAIL_FIELDS = [
  "birthplace",
  "date_of_birth",
  "religion",
  "address",
  "faculty",
  "study_program",
  "education",
];
