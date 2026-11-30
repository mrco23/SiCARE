export type IntakeAnswerKey = "selfHarm" | "distress" | "abuse" | "substance";
export type IntakeScaleKey = "sleep" | "finance";
export type IntakeEssayKey =
  | "complaint"
  | "history"
  | "reason"
  | "efforts"
  | "goal"
  | "strengths"
  | "weaknesses";

/** Opsi "Masalah yang ingin dibahas" mengikuti Google Form LMI; sejak 2026-11-29 boleh lebih dari satu (plus "Yang lain"). */
export const INTAKE_TOPICS = [
  "Relasi keluarga",
  "Relasi bersama pasangan",
  "Relasi di lingkungan sosial (teman, rekan kerja)",
  "Emosi, mood, kepribadian",
  "Karir, pendidikan, dan pekerjaan",
  "Motivasi",
] as const;

/** Pilihan jawaban per pertanyaan; pertanyaan bunuh diri hanya Ya/Tidak (Google Form LMI). */
export const INTAKE_YESNO_OPTIONS: {
  key: IntakeAnswerKey;
  label: string;
  /** Label ringkas untuk tampilan konselor; pertanyaan lengkap tetap di `label`. */
  shortLabel: string;
  choices: readonly ("Ya" | "Mungkin" | "Tidak")[];
}[] = [
  { key: "selfHarm", label: "Apakah Anda sedang merasa ingin bunuh diri?", shortLabel: "Keinginan bunuh diri", choices: ["Ya", "Tidak"] },
  {
    key: "distress",
    shortLabel: "Kesedihan / depresi berat",
    label:
      "Apakah Anda sedang merasakan kesedihan, kehilangan, atau depresi yang luar biasa?",
    choices: ["Ya", "Mungkin", "Tidak"],
  },
  {
    key: "abuse",
    shortLabel: "Pengalaman pelecehan",
    label:
      "Apakah Anda pernah mengalami pelecehan? (fisik, seksual, dan/atau emosional)",
    choices: ["Ya", "Mungkin", "Tidak"],
  },
  {
    key: "substance",
    shortLabel: "Penggunaan obat-obatan",
    label: "Apakah saat ini Anda sedang menggunakan obat-obatan?",
    choices: ["Ya", "Mungkin", "Tidak"],
  },
];

export const INTAKE_SCALE_OPTIONS: { key: IntakeScaleKey; label: string }[] = [
  { key: "sleep", label: "Kualitas tidur" },
  { key: "finance", label: "Keadaan finansial" },
];

/** Skala kualitas tidur & keadaan finansial: 1–5 (booking.validator.js). */
export const INTAKE_SCALE_MAX = 5;

export const INTAKE_ESSAY_OPTIONS: { key: IntakeEssayKey; label: string; shortLabel: string }[] = [
  {
    key: "complaint",
    shortLabel: "Keluhan yang dirasakan",
    label: "Deskripsikan keluhan yang Anda rasakan",
  },
  {
    key: "history",
    shortLabel: "Riwayat keluhan",
    label: "Deskripsikan riwayat terjadinya keluhan secara jelas dan rinci",
  },
  {
    key: "reason",
    shortLabel: "Alasan memulai konseling",
    label: "Keluhan dan alasan ingin memulai konseling",
  },
  {
    key: "efforts",
    shortLabel: "Upaya yang sudah dilakukan",
    label: "Apa yang sudah dilakukan untuk menangani masalah ini?",
  },
  {
    key: "goal",
    shortLabel: "Solusi yang diharapkan",
    label: "Solusi apa yang diinginkan dari bantuan yang diterima?",
  },
  {
    key: "strengths",
    shortLabel: "Kelebihan diri",
    label: "Apa kelebihan diri Anda?",
  },
  {
    key: "weaknesses",
    shortLabel: "Kekurangan diri",
    label: "Apa kekurangan diri Anda?",
  },
];

