// @ts-check
/**
 * PDF laporan per sesi untuk konselor (halaman 2 template LMI), disusun di server dengan pdf-lib
 * sehingga tombol "Unduh Laporan" di Riwayat Konseling langsung mengunduh berkas (tanpa dialog
 * cetak). Isi sama dengan data GET /counselor/sessions/:id/report: identitas dari informed consent
 * bertanda tangan, catatan untuk klien, dan tindak lanjut. Catatan konselor tidak pernah dimuat.
 */
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  BODY_SIZE,
  CONTENT_W,
  LINE,
  MARGIN,
  MM,
  ReportLayout,
  drawStampAndFooter,
  longDateWita,
  sessionDate,
  toPdfText,
  wrap,
} from "../reportPdf.service.js";

const EMPTY = "-";
const BLACK = rgb(0, 0, 0);
const NOTE_INDENT = 12 * MM;

/** Tanggal lahir dari snapshot consent biasanya "YYYY-MM-DD"; timestamp lain tetap didukung. */
function longDate(value) {
  if (!value) return EMPTY;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return sessionDate(value);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? EMPTY : longDateWita(date);
}

function clock(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return EMPTY;
  return date.toLocaleTimeString("id-ID", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Kode sesi yang sama dengan tampilan Riwayat Konseling (KNS-XXXXXXXX). */
export function sessionReportCode(sessionId) {
  return `KNS-${String(sessionId).replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

/**
 * Nama berkas tanpa identitas klien. Sesi kelompok diberi nomor urut peserta agar laporan
 * peserta berbeda tidak memakai nama berkas yang sama.
 */
export function sessionReportPdfFilename(report) {
  const code = sessionReportCode(report.session.id);
  if (report.session.service_type !== "group") return `Laporan-Sesi-${code}.pdf`;
  const index = (report.participants ?? []).findIndex((p) => p.id === report.participant_id);
  return `Laporan-Sesi-${code}-Peserta-${index >= 0 ? index + 1 : 1}.pdf`;
}

/**
 * @param {any} report hasil counselorSessionReportService.getReport
 * @param {{ now?: Date }} [options]
 * @returns {Promise<Uint8Array>}
 */
export async function buildSessionReportPdf(report, { now = new Date() } = {}) {
  const { client, counselor, notes, session } = report;
  const doc = await PDFDocument.create();
  doc.setTitle(`Laporan Sesi Konseling - ${sessionReportCode(session.id)}`);
  doc.setAuthor("LMI Universitas Katolik De La Salle Manado");
  doc.setCreator("SiCARE");
  doc.setProducer("SiCARE");
  doc.setCreationDate(now);

  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const layout = new ReportLayout(doc, fonts);
  const right = MARGIN.side + CONTENT_W;
  const printedOn = longDateWita(now);

  layout.newPage();
  for (const line of wrap(String(client.full_name ?? EMPTY).toUpperCase(), fonts.bold, 17, CONTENT_W)) {
    layout.centered(line, 17, fonts.bold);
  }
  layout.y -= 3 * MM;
  layout.centered(
    `Fakultas/Prodi : ${client.faculty ?? EMPTY} / ${client.study_program ?? EMPTY}`,
    BODY_SIZE,
    fonts.bold,
  );
  layout.centered(`NIM : ${client.nim ?? EMPTY}`, BODY_SIZE, fonts.bold);

  const birth = [client.birthplace, client.date_of_birth ? longDate(client.date_of_birth) : null]
    .filter(Boolean)
    .join(", ");

  layout.heading("Identitas Diri:");
  layout.info([
    ["Tempat/tanggal lahir", birth || EMPTY],
    ["Jenis kelamin", client.gender ?? EMPTY],
    ["Agama", client.religion ?? EMPTY],
    ["Pendidikan", client.education ?? EMPTY],
    ["Alamat rumah", client.address ?? EMPTY],
    ["Telepon", client.phone_e164 ?? EMPTY],
    ["Tujuan pemeriksaan", "Konseling"],
  ]);

  layout.heading("Data Sesi:");
  layout.info([
    ["Konselor", counselor.full_name ?? EMPTY],
    ["Layanan", session.service_type === "group" ? "Konseling Kelompok" : "Konseling Individu"],
    ["Tanggal sesi", `${longDate(session.starts_at)}, ${clock(session.starts_at)}-${clock(session.ends_at)}`],
    ["Tanggal cetak", printedOn],
  ]);

  const noteBlock = (title, value) => {
    layout.heading(`${title}:`);
    const text = String(value ?? "").trim() || EMPTY;
    for (const line of wrap(text, fonts.regular, BODY_SIZE, CONTENT_W - NOTE_INDENT)) {
      layout.ensure(LINE);
      layout.text(line, { x: MARGIN.side + NOTE_INDENT });
      layout.y -= LINE;
    }
  };
  noteBlock("Catatan untuk Klien", notes.client_note);
  noteBlock("Tindak Lanjut", notes.follow_up);

  // Blok tanda tangan rata kanan dan tidak terpotong halaman.
  const rightText = (value, font = fonts.regular) => {
    const safe = toPdfText(value);
    const width = font.widthOfTextAtSize(safe, BODY_SIZE);
    layout.text(safe, { x: right - width, font });
    return { width, x: right - width };
  };
  layout.y -= 10 * MM;
  layout.ensure(LINE * 4 + 16 * MM);
  rightText(`Manado, ${printedOn}`);
  layout.y -= LINE;
  rightText("Psikolog,");
  layout.y -= LINE + 16 * MM;
  const name = rightText(counselor.full_name ?? EMPTY, fonts.bold);
  layout.page.drawLine({
    start: { x: name.x, y: layout.y - BODY_SIZE - 1.5 },
    end: { x: name.x + name.width, y: layout.y - BODY_SIZE - 1.5 },
    thickness: 0.6,
    color: BLACK,
  });
  layout.y -= LINE;
  rightText(`No. SIPP : ${counselor.sipp_silp_number ?? EMPTY}`, fonts.bold);
  layout.y -= LINE;

  // Versi cetak sesi menampilkan footer bernomor sejak halaman pertama.
  drawStampAndFooter(doc, fonts, { footerOnCover: true });
  return doc.save();
}
