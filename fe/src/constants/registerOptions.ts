/*
 * Pilihan untuk form registrasi.
 */

/**
 * Fakultas dan program studi Unika De La Salle Manado (data dari pengguna, 2026-11-30).
 * Disimpan sebagai teks bebas di backend (`faculty`, `study_program`, maks. 100 karakter).
 */
export const FACULTY_PROGRAMS = {
  "Fakultas Teknik": ["Teknik Informatika", "Teknik Industri", "Teknik Sipil", "Teknik Elektro"],
  "Fakultas Hukum": ["Ilmu Hukum"],
  "Fakultas Ekonomi dan Bisnis": ["Manajemen", "Akuntansi"],
  "Fakultas Pariwisata": ["Hospitality dan Pariwisata"],
  "Fakultas Pertanian": ["Agribisnis"],
  "Fakultas Keperawatan": ["Fisioterapi", "Ilmu Keperawatan", "Profesi Ners"],
  "Fakultas Ilmu Pendidikan": ["Pendidikan Guru Sekolah Dasar"],
  "Fakultas Kedokteran": ["Kedokteran", "Pendidikan Profesi Dokter"],
} as const satisfies Record<string, readonly string[]>;

export const FACULTIES = Object.keys(FACULTY_PROGRAMS) as (keyof typeof FACULTY_PROGRAMS)[];

/** Program studi milik fakultas tertentu; kosong bila fakultas belum dipilih atau tidak dikenal. */
export function getStudyPrograms(faculty: string): readonly string[] {
  return Object.prototype.hasOwnProperty.call(FACULTY_PROGRAMS, faculty)
    ? FACULTY_PROGRAMS[faculty as keyof typeof FACULTY_PROGRAMS]
    : [];
}

/**
 * Opsi dropdown ditambah nilai tersimpan yang tidak ada di daftar (data lama dari input teks bebas),
 * agar nilai itu tetap tampil dan tidak hilang diam-diam saat form disimpan.
 */
export function withCurrentOption(options: readonly string[], current: string): readonly string[] {
  return current && !options.includes(current) ? [current, ...options] : options;
}

/** Program studi yang dipertahankan saat fakultas diganti: tetap bila milik fakultas baru, selain itu dikosongkan. */
export function keepStudyProgram(faculty: string, studyProgram: string): string {
  return getStudyPrograms(faculty).includes(studyProgram) ? studyProgram : "";
}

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
