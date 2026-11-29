import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { ClientIntake, IntakeAnswer } from "../../types/counseling";
import type { IntakeEssayKey } from "../../constants/intakeOptions";
import {
  INTAKE_ESSAY_OPTIONS,
  INTAKE_SCALE_MAX,
  INTAKE_SCALE_OPTIONS,
  INTAKE_YESNO_OPTIONS,
} from "../../constants/intakeOptions";

/** Warna baris skrining sesuai jawaban: "Ya" paling menonjol. */
const ANSWER_STYLE: Record<IntakeAnswer, { row: string; pill: string }> = {
  Ya: { row: "bg-red-50", pill: "bg-red-600 text-white" },
  Mungkin: { row: "bg-amber-50", pill: "bg-amber-500 text-white" },
  Tidak: { row: "bg-gray-50", pill: "bg-gray-200 text-gray-700" },
};

/** Warna bar skala 1–5: rendah = perlu perhatian. */
const scaleBarColor = (value: number) =>
  value <= 2 ? "bg-red-400" : value === 3 ? "bg-amber-400" : "bg-emerald-500";

/** Kelebihan & kekurangan ditampilkan berdampingan sebagai satu bagian. */
const PAIRED: IntakeEssayKey[] = ["strengths", "weaknesses"];

function EssayText({ value }: { value?: string | null }) {
  const text = value?.trim();
  if (!text) return <p className="text-sm italic text-gray-400">Tidak diisi.</p>;
  return (
    <p className="max-w-prose whitespace-pre-line break-words text-[15px] leading-7 text-gray-700">
      {text}
    </p>
  );
}

function EssaySection({
  title,
  question,
  open,
  onToggle,
  collapsible,
  children,
}: {
  title: string;
  question?: string;
  open: boolean;
  onToggle: () => void;
  collapsible: boolean;
  children: ReactNode;
}) {
  if (!collapsible) {
    return (
      <div className="p-4">
        <p className="text-sm font-semibold text-gray-900" title={question}>{title}</p>
        <div className="mt-2 border-l-4 border-primary/20 pl-3">{children}</div>
      </div>
    );
  }
  return (
    <div className="p-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 text-left"
        title={question}
      >
        <span className="text-sm font-semibold text-gray-900">{title}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <div className="mt-2 border-l-4 border-primary/20 pl-3">{children}</div>}
    </div>
  );
}

/**
 * Jawaban formulir awal klien. Susunan: ringkasan sekilas (skrining risiko, skala, topik),
 * lalu jawaban uraian. `collapsible` melipat jawaban uraian (keluhan terbuka lebih dulu) agar
 * halaman detail sesi tidak terlalu panjang.
 *
 * `intake` is `undefined` when the requester isn't the counselor who owns this booking
 * (backend omits the field), and `null` when the client submitted no form — both show the
 * same "not available" message.
 */
export function ClientIntakeView({
  intake,
  emptyText = "Jawaban form belum tersedia.",
  collapsible = false,
}: {
  intake: ClientIntake | null | undefined;
  emptyText?: string;
  collapsible?: boolean;
}) {
  const [openKeys, setOpenKeys] = useState<Set<string>>(() => new Set(["complaint"]));

  if (!intake) {
    return <p className="text-sm italic text-gray-400">{emptyText}</p>;
  }

  const essayItems = INTAKE_ESSAY_OPTIONS.filter((o) => !PAIRED.includes(o.key));
  const pairedItems = INTAKE_ESSAY_OPTIONS.filter((o) => PAIRED.includes(o.key));
  const sectionKeys = [...essayItems.map((o) => o.key as string), "self"];
  const allOpen = sectionKeys.every((k) => openKeys.has(k));
  const isOpen = (key: string) => !collapsible || openKeys.has(key);
  const toggle = (key: string) =>
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-4">
      {/* Ringkasan sekilas */}
      <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Skrining risiko</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {INTAKE_YESNO_OPTIONS.map(({ key, label, shortLabel }) => {
              const answer = intake[key];
              const style = ANSWER_STYLE[answer];
              return (
                <li
                  key={key}
                  title={label}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-gray-800 ${style.row}`}
                >
                  <span className="min-w-0">{shortLabel}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${style.pill}`}>
                    {answer}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
            Kondisi (skala 1–{INTAKE_SCALE_MAX})
          </p>
          <div className="mt-3 space-y-3">
            {INTAKE_SCALE_OPTIONS.map(({ key, label }) => {
              const value = Number(intake[key]);
              const pct = Math.max(0, Math.min(100, (value / INTAKE_SCALE_MAX) * 100));
              return (
                <div key={key}>
                  <div className="flex justify-between text-sm text-gray-700">
                    <span>{label}</span>
                    <b className="text-gray-900">
                      {Number.isFinite(value) ? value : "—"}/{INTAKE_SCALE_MAX}
                    </b>
                  </div>
                  <div
                    className="mt-1 h-2 rounded-full bg-gray-100"
                    role="meter"
                    aria-label={label}
                    aria-valuemin={1}
                    aria-valuemax={INTAKE_SCALE_MAX}
                    aria-valuenow={Number.isFinite(value) ? value : undefined}
                  >
                    <div className={`h-2 rounded-full ${scaleBarColor(value)}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-gray-500">Topik</p>
          {intake.topics.length === 0 && !intake.other?.trim() ? (
            <p className="mt-1.5 text-sm italic text-gray-400">Tidak ada topik dipilih.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {/* Topik ditampilkan apa adanya agar jawaban lama (opsi sebelum 2026-11-24) tetap terlihat. */}
              {intake.topics.map((t) => (
                <li key={t} className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                  {t}
                </li>
              ))}
              {intake.other?.trim() && (
                <li className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                  Lainnya: {intake.other}
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* Jawaban uraian */}
      <div>
        {collapsible && (
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setOpenKeys(allOpen ? new Set() : new Set(sectionKeys))}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {allOpen ? "Tutup semua jawaban" : "Buka semua jawaban"}
            </button>
          </div>
        )}
        <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
          {essayItems.map(({ key, label, shortLabel }) => (
            <EssaySection
              key={key}
              title={shortLabel}
              question={label}
              open={isOpen(key)}
              onToggle={() => toggle(key)}
              collapsible={collapsible}
            >
              <EssayText value={intake[key]} />
            </EssaySection>
          ))}
          <EssaySection
            title="Kelebihan & kekurangan diri"
            open={isOpen("self")}
            onToggle={() => toggle("self")}
            collapsible={collapsible}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {pairedItems.map(({ key, shortLabel }) => (
                <div
                  key={key}
                  className={`rounded-xl p-3 ${key === "strengths" ? "bg-emerald-50/60" : "bg-gray-50"}`}
                >
                  <p
                    className={`text-[11px] font-bold uppercase tracking-wide ${
                      key === "strengths" ? "text-emerald-700" : "text-gray-500"
                    }`}
                  >
                    {shortLabel}
                  </p>
                  <div className="mt-1">
                    <EssayText value={intake[key]} />
                  </div>
                </div>
              ))}
            </div>
          </EssaySection>
        </div>
      </div>
    </div>
  );
}
