import type { ClientIntake } from "../../../types/counseling";
import {
  INTAKE_ESSAY_OPTIONS,
  INTAKE_SCALE_MAX,
  INTAKE_SCALE_OPTIONS,
  INTAKE_YESNO_OPTIONS,
} from "../../../constants/intakeOptions";

function Answer({ children }: { children: string | null | undefined }) {
  const text = children?.trim();
  if (!text) return <p className="mt-1 text-sm italic text-gray-400">Tidak diisi.</p>;
  return (
    <p className="mt-1 max-w-prose whitespace-pre-line break-words text-sm leading-6 text-gray-800">
      {text}
    </p>
  );
}

/**
 * Jawaban formulir awal yang diisi klien sendiri, ditampilkan apa adanya (pertanyaan lengkap +
 * jawaban) dengan gaya netral. Sengaja tidak memakai tampilan skrining konselor (warna risiko).
 */
export function SubmittedIntakeView({ intake }: { intake: ClientIntake }) {
  const topics = [
    ...intake.topics,
    ...(intake.other?.trim() ? [`Lainnya: ${intake.other.trim()}`] : []),
  ];

  return (
    <div className="space-y-5">
      <section>
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Pertanyaan awal</h4>
        <dl className="mt-2 divide-y divide-gray-100 rounded-xl border border-gray-200">
          {INTAKE_YESNO_OPTIONS.map(({ key, label }) => (
            <div key={key} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <dt className="text-sm text-gray-700">{label}</dt>
              <dd className="shrink-0 text-sm font-semibold text-gray-900">{intake[key]}</dd>
            </div>
          ))}
          {INTAKE_SCALE_OPTIONS.map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-sm text-gray-700">{label}</dt>
              <dd className="shrink-0 text-sm font-semibold text-gray-900">
                {Number.isFinite(Number(intake[key])) ? intake[key] : "—"} dari {INTAKE_SCALE_MAX}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Masalah yang ingin dibahas</h4>
        {topics.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {topics.map((topic) => (
              <li key={topic} className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                {topic}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm italic text-gray-400">Tidak ada topik dipilih.</p>
        )}
      </section>

      <section>
        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Uraian</h4>
        <dl className="mt-2 space-y-4">
          {INTAKE_ESSAY_OPTIONS.map(({ key, label }) => (
            <div key={key}>
              <dt className="text-sm font-semibold text-gray-900">{label}</dt>
              <dd>
                <Answer>{intake[key]}</Answer>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
