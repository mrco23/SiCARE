/*
 * Pilihan untuk form registrasi.
 * Daftar program studi selain Teknik perlu dicek ulang dengan data resmi kampus.
 */

/** Disimpan sebagai teks bebas di backend (maks. 50 karakter); daftar ini hanya pilihan UI. */
export const RELIGIONS = [
  "Islam",
  "Kristen Protestan",
  "Katolik",
  "Hindu",
  "Buddha",
  "Konghucu",
  "Lainnya",
] as const;

export const EDUCATION_LEVELS = [
  "SMA/Sederajat",
  "Diploma",
  "S1",
  "S2/S3",
  "Lainnya",
] as const;
