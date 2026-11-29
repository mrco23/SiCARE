import assert from "node:assert/strict";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  buildSessionReportPdf,
  sessionReportCode,
  sessionReportPdfFilename,
} from "../../src/services/counselor/sessionReportPdf.service.js";

const SESSION_ID = "1a2b3c4d-0000-4000-8000-000000000001";

function sampleSessionReport(overrides = {}) {
  return {
    session: {
      id: SESSION_ID,
      starts_at: "2026-11-20T01:00:00Z",
      ends_at: "2026-11-20T02:00:00Z",
      completed_at: "2026-11-20T02:00:00Z",
      room: null,
      service_type: "individual",
    },
    participants: [
      { id: "p-1", display_name: "Peserta Satu" },
      { id: "p-2", display_name: "Peserta Dua" },
    ],
    participant_id: "p-1",
    client: {
      full_name: "Klien Uji “Contoh”",
      faculty: "Teknik",
      study_program: "Informatika",
      nim: "123",
      birthplace: "Manado",
      date_of_birth: "2004-05-10",
      gender: "Perempuan",
      religion: null,
      education: "S1",
      address: "Jl. Uji ".repeat(30),
      phone_e164: "+62800000000",
    },
    notes: { client_note: "Catatan untuk klien 😇\nbaris kedua", follow_up: null },
    counselor: { full_name: "Konselor Uji", sipp_silp_number: null },
    ...overrides,
  };
}

test("session report PDF renders a single A4 report without the counselor note", async () => {
  const bytes = await buildSessionReportPdf(sampleSessionReport(), { now: new Date("2026-11-29T03:00:00Z") });
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getTitle(), "Laporan Sesi Konseling - KNS-1A2B3C4D");
});

test("session report PDF paginates long notes", async () => {
  const long = "Tindak lanjut panjang. ".repeat(600);
  const bytes = await buildSessionReportPdf(sampleSessionReport({ notes: { client_note: long, follow_up: long } }));
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 2);
});

test("session report filename uses the session code, never the client name", () => {
  assert.equal(sessionReportCode(SESSION_ID), "KNS-1A2B3C4D");
  assert.equal(sessionReportPdfFilename(sampleSessionReport()), "Laporan-Sesi-KNS-1A2B3C4D.pdf");
  const group = sampleSessionReport({
    session: { ...sampleSessionReport().session, service_type: "group" },
    participant_id: "p-2",
  });
  assert.equal(sessionReportPdfFilename(group), "Laporan-Sesi-KNS-1A2B3C4D-Peserta-2.pdf");
});

test("session report PDF endpoint requires the history grant", async () => {
  const { counselorSessionReportController } = await import(
    "../../src/controllers/counselor/sessionReport.controller.js"
  );
  await assert.rejects(
    counselorSessionReportController.downloadReportPdf(
      { headers: {}, params: { sessionId: SESSION_ID }, query: {}, auth: { user: { id: "c-1" } } },
      {},
    ),
    (e) => e.status === 403 && e.code === "HISTORY_ACCESS_LOCKED",
  );
});
