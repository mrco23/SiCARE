import IconLabel from "../../components/shared/IconLabel";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  X,
  Pencil,
  XCircle,
  Save,
} from "lucide-react";
import {
  PageContainer,
  PageHeader,
  SkeletonList,
  useToast,
} from "../../components/shared";
import { CancelSessionModal } from "../../components/counselor/CancelSessionModal";
import {
  formatAcademicPeriodLabel,
  formatBookingClientTitle,
  toLocalDateKey,
} from "../../features/counselor/shared/presentation";
import {
  addDays,
  dateLabel,
  END,
  fmt,
  keyOf,
  LAST_START,
  MONTHS,
  parseKey,
  parseTime,
  formatTimeInput,
  SESSION,
  START,
  startOfDay,
  WEEKDAYS,
  isWeekendKey,
  WEEKEND_MESSAGE,
} from "../../features/counselor/schedule/scheduleUtils";
import { ApiError } from "../../lib/api";
import { counselorApi } from "../../lib/counselorApi";
import {
  getPublicAcademicPeriods,
  type PublicAcademicPeriod,
} from "../../lib/publicApi";
import { sicareApi } from "../../lib/sicareApi";
import type {
  BookingRecordBaseDto,
  CounselorAvailabilitySlotDto,
  SessionListItemDto,
} from "../../types/api";

/**
 * Status tampilan satu slot di kalender konselor.
 * - open: kosong; requested/scheduled/ongoing: biru (masih berjalan);
 * - completed: ungu (sudah ditutup, termasuk yang selesai lebih awal);
 * - missed: amber; cancelled: merah (booking/sesi dibatalkan, jam terbuka kembali bila belum lewat).
 */
type SlotState =
  | "open"
  | "requested"
  | "scheduled"
  | "ongoing"
  | "completed"
  | "missed"
  | "cancelled";

const SLOT_TONES: Record<
  SlotState,
  { card: string; cardSoft: string; bar: string; text: string; dot: string; dotSel: string }
> = {
  open: {
    card: "border-emerald-200 bg-emerald-50 text-emerald-900",
    cardSoft: "border-emerald-200 bg-emerald-50/60",
    bar: "bg-[#064E3B]",
    text: "text-emerald-800",
    dot: "bg-emerald-600",
    dotSel: "bg-emerald-200",
  },
  requested: {
    card: "border-blue-200 bg-blue-50 text-blue-900",
    cardSoft: "border-blue-200 bg-blue-50/60",
    bar: "bg-blue-600",
    text: "text-blue-800",
    dot: "bg-blue-600",
    dotSel: "bg-blue-200",
  },
  scheduled: {
    card: "border-blue-200 bg-blue-50 text-blue-900",
    cardSoft: "border-blue-200 bg-blue-50/60",
    bar: "bg-blue-600",
    text: "text-blue-800",
    dot: "bg-blue-600",
    dotSel: "bg-blue-200",
  },
  ongoing: {
    card: "border-blue-200 bg-blue-50 text-blue-900",
    cardSoft: "border-blue-200 bg-blue-50/60",
    bar: "bg-blue-600",
    text: "text-blue-800",
    dot: "bg-blue-600",
    dotSel: "bg-blue-200",
  },
  completed: {
    card: "border-violet-200 bg-violet-50 text-violet-900",
    cardSoft: "border-violet-200 bg-violet-50/60",
    bar: "bg-violet-600",
    text: "text-violet-800",
    dot: "bg-violet-600",
    dotSel: "bg-violet-200",
  },
  missed: {
    card: "border-amber-200 bg-amber-50 text-amber-900",
    cardSoft: "border-amber-200 bg-amber-50/60",
    bar: "bg-amber-500",
    text: "text-amber-800",
    dot: "bg-amber-500",
    dotSel: "bg-amber-200",
  },
  cancelled: {
    card: "border-red-200 bg-red-50 text-red-900",
    cardSoft: "border-red-200 bg-red-50/60",
    bar: "bg-red-600",
    text: "text-red-800",
    dot: "bg-red-600",
    dotSel: "bg-red-200",
  },
};

const PAST_OPEN_TONE = {
  card: "border-gray-200 bg-gray-100 text-gray-500",
  bar: "bg-gray-300",
};

function slotStatusText(s: CalendarSlotItem): string {
  switch (s.state) {
    case "requested":
      return s.bookingStatus === "reschedule_requested"
        ? "Menunggu jadwal pengganti"
        : "Diminta";
    case "scheduled":
      return "Terkonfirmasi";
    case "ongoing":
      return "Sedang berlangsung";
    case "completed":
      return "Selesai";
    case "missed":
      return "Terlewat";
    case "cancelled":
      return "Dibatalkan";
    default:
      return "Kosong";
  }
}

type CalendarSlotItem = {
  id: string;
  dateKey: string;
  start: number;
  end: number;
  isBooked: boolean;
  state: SlotState;
  academicPeriodId: string | null;
  clientLabel?: string;
  bookingStatus?: string;
  bookingId?: string;
  sessionId?: string;
  sessionStatus?: string;
};

type SlotEditorModalState = {
  mode: "new" | "edit";
  slotId: string | null;
  dateKey: string;
  initialStart: number;
  isBooked: boolean;
  clientLabel?: string;
  bookingStatus?: string;
  bookingId?: string;
  sessionId?: string;
  sessionStatus?: string;
  state?: SlotState;
};

function buildSlotIsoPayload(
  dateKey: string,
  startMinutes: number,
  periods: PublicAcademicPeriod[],
) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const startDate = new Date(
    year,
    month - 1,
    day,
    Math.floor(startMinutes / 60),
    startMinutes % 60,
    0,
    0,
  );
  const endDate = new Date(startDate.getTime() + SESSION * 60 * 1000);
  const matchedPeriod =
    periods.find((p) => dateKey >= p.starts_on && dateKey <= p.ends_on) ?? null;

  return {
    starts_at: startDate.toISOString(),
    ends_at: endDate.toISOString(),
    academic_period_id: matchedPeriod ? matchedPeriod.id : null,
  };
}

const PAST_DATE_MESSAGE =
  "Tanggal ini sudah lewat. Pilih hari ini atau tanggal setelahnya.";

/** The server rejects slots that do not start in the future; this gives the counselor a clear reason first. */
function pastSlotMessage(
  dateKey: string,
  startMinutes: number,
  todayKey: string,
): string | null {
  if (dateKey < todayKey) return PAST_DATE_MESSAGE;
  const [year, month, day] = dateKey.split("-").map(Number);
  const startsAt = new Date(
    year,
    month - 1,
    day,
    Math.floor(startMinutes / 60),
    startMinutes % 60,
  );
  if (startsAt.getTime() > Date.now()) return null;
  const now = new Date();
  return `Jam ${fmt(startMinutes)} hari ini sudah lewat. Pilih jam mulai setelah ${fmt(now.getHours() * 60 + now.getMinutes())}.`;
}

export default function KonselorJadwalPage() {
  const navigate = useNavigate();

  const today = useMemo(() => startOfDay(new Date()), []);
  const todayKey = keyOf(today);

  const [rawSlots, setRawSlots] = useState<CounselorAvailabilitySlotDto[]>([]);
  const [bookings, setBookings] = useState<BookingRecordBaseDto[]>([]);
  const [sessions, setSessions] = useState<SessionListItemDto[]>([]);
  const [periods, setPeriods] = useState<PublicAcademicPeriod[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);

  const toast = useToast();

  const [selected, setSelected] = useState(todayKey);
  // Layar kecil: kalender bulan dibuka sebagai lembar bawah, bukan selalu tampil.
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [weekStart, setWeekStart] = useState(today);
  const [calMonth, setCalMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );

  const [editor, setEditor] = useState<SlotEditorModalState | null>(null);
  const [editorText, setEditorText] = useState("09.00");
  const [editorError, setEditorError] = useState<string | null>(null);

  // Pembatalan sesi memakai CancelSessionModal yang sama dengan halaman Aktivitas.
  const [cancelSessionTarget, setCancelSessionTarget] = useState<{
    sessionId: string;
    clientLabel: string;
    dateKey: string;
    start: number;
  } | null>(null);

  const fetchScheduleData = useCallback(async () => {
    const [availRes, bookingsRes, sessionsRes, periodsRes] = await Promise.all([
      counselorApi.getAvailability(),
      sicareApi.allBookings().catch(() => [] as BookingRecordBaseDto[]),
      sicareApi.allSessions().catch(() => [] as SessionListItemDto[]),
      getPublicAcademicPeriods().catch(() => [] as PublicAcademicPeriod[]),
    ]);

    return {
      slots: availRes,
      bookings: bookingsRes,
      sessions: sessionsRes,
      periods: periodsRes,
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchScheduleData()
      .then((data) => {
        if (!active) return;
        setRawSlots(data.slots);
        setBookings(data.bookings);
        setSessions(data.sessions);
        setPeriods(data.periods);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : "Gagal memuat jadwal ketersediaan konselor dari server.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchScheduleData]);

  const handleManualRefresh = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchScheduleData();
      setRawSlots(data.slots);
      setBookings(data.bookings);
      setSessions(data.sessions);
      setPeriods(data.periods);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof ApiError
          ? err.message
          : "Gagal memuat ulang jadwal ketersediaan.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Map published slots into calendar items grouped by YYYY-MM-DD
  const slotsByDate = useMemo(() => {
    const activeBookingBySlot = new Map<string, BookingRecordBaseDto>();
    // Booking batal terakhir per slot: dipakai untuk menandai slot merah bila tidak ada booking aktif.
    const cancelledBookingBySlot = new Map<string, BookingRecordBaseDto>();
    for (const b of bookings) {
      if (!b.availability_slot_id) continue;
      if (b.status === "cancelled") {
        const prev = cancelledBookingBySlot.get(b.availability_slot_id);
        if (!prev || b.updated_at > prev.updated_at) {
          cancelledBookingBySlot.set(b.availability_slot_id, b);
        }
      } else if (b.status !== "rejected") {
        activeBookingBySlot.set(b.availability_slot_id, b);
      }
    }

    const sessionByBooking = new Map<string, SessionListItemDto>();
    for (const s of sessions) {
      if (s.status !== "cancelled") {
        sessionByBooking.set(s.booking_id, s);
      }
    }

    const grouped: Record<string, CalendarSlotItem[]> = {};

    for (const slot of rawSlots) {
      if (slot.status === "cancelled") continue;
      const startDate = new Date(slot.starts_at);
      const endDate = new Date(slot.ends_at);
      if (Number.isNaN(startDate.getTime())) continue;

      const dKey = toLocalDateKey(startDate);
      const startMins = startDate.getHours() * 60 + startDate.getMinutes();
      const endMins = Number.isNaN(endDate.getTime())
        ? startMins + SESSION
        : endDate.getHours() * 60 + endDate.getMinutes();

      const linkedBooking = activeBookingBySlot.get(slot.id);
      const linkedSession = linkedBooking
        ? sessionByBooking.get(linkedBooking.id)
        : undefined;
      const isBooked = Boolean(slot.status === "blocked" || linkedBooking);
      const cancelledBooking = isBooked
        ? undefined
        : cancelledBookingBySlot.get(slot.id);

      let state: SlotState = "open";
      if (linkedSession) {
        state =
          linkedSession.status === "completed"
            ? "completed"
            : linkedSession.status === "ongoing"
              ? "ongoing"
              : linkedSession.status === "missed"
                ? "missed"
                : "scheduled";
      } else if (isBooked) {
        state = linkedBooking?.status === "confirmed" ? "scheduled" : "requested";
      } else if (cancelledBooking) {
        state = "cancelled";
      }

      const item: CalendarSlotItem = {
        id: slot.id,
        dateKey: dKey,
        start: startMins,
        end: endMins,
        isBooked,
        state,
        academicPeriodId: slot.academic_period_id,
        clientLabel: linkedBooking
          ? formatBookingClientTitle(linkedBooking)
          : cancelledBooking
            ? formatBookingClientTitle(cancelledBooking)
            : slot.status === "blocked"
              ? "Diminta Klien"
              : undefined,
        bookingStatus: linkedBooking?.status,
        bookingId: linkedBooking?.id,
        sessionId: linkedSession?.id,
        sessionStatus: linkedSession?.status,
      };

      if (!grouped[dKey]) grouped[dKey] = [];
      grouped[dKey].push(item);
    }

    for (const dKey of Object.keys(grouped)) {
      grouped[dKey].sort((a, b) => a.start - b.start);
    }

    return grouped;
  }, [bookings, rawSlots, sessions]);

  const isPast = useCallback((dKey: string) => dKey < todayKey, [todayKey]);

  const findConflict = useCallback(
    (
      dKey: string,
      startMins: number,
      ignoreSlotId?: string | null,
    ): CalendarSlotItem | null => {
      const list = slotsByDate[dKey] ?? [];
      return (
        list.find(
          (s) =>
            s.id !== ignoreSlotId &&
            Math.abs(s.start - startMins) < SESSION,
        ) ?? null
      );
    },
    [slotsByDate],
  );

  const pickDate = (dKey: string) => {
    setSelected(dKey);
    const d = parseKey(dKey);
    setCalMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    const diff = Math.round((d.getTime() - weekStart.getTime()) / 86400000);
    if (diff < 0 || diff > 6) setWeekStart(d);
  };

  const openNewSlotModal = (dKey: string, initialStart?: number) => {
    if (isPast(dKey)) {
      toast.error(PAST_DATE_MESSAGE);
      return;
    }
    if (isWeekendKey(dKey)) {
      toast.error(WEEKEND_MESSAGE);
      return;
    }
    let start = initialStart ?? 9 * 60;
    if (initialStart === undefined) {
      if (pastSlotMessage(dKey, LAST_START, todayKey)) {
        toast.error(
          "Jam operasional hari ini sudah lewat. Pilih tanggal setelah hari ini.",
        );
        return;
      }
      for (let t = START; t <= LAST_START; t += SESSION) {
        if (!findConflict(dKey, t) && !pastSlotMessage(dKey, t, todayKey)) {
          start = t;
          break;
        }
      }
    } else {
      const pastMessage = pastSlotMessage(dKey, initialStart, todayKey);
      if (pastMessage) {
        toast.error(pastMessage);
        return;
      }
    }
    setEditorError(null);
    setEditorText(fmt(start));
    setEditor({
      mode: "new",
      slotId: null,
      dateKey: dKey,
      initialStart: start,
      isBooked: false,
    });
  };

  const openEditSlotModal = (item: CalendarSlotItem) => {
    setEditorError(null);
    setEditorText(fmt(item.start));
    setEditor({
      mode: "edit",
      slotId: item.id,
      dateKey: item.dateKey,
      initialStart: item.start,
      isBooked: item.isBooked,
      clientLabel: item.clientLabel,
      bookingStatus: item.bookingStatus,
      bookingId: item.bookingId,
      sessionId: item.sessionId,
      sessionStatus: item.sessionStatus,
      state: item.state,
    });
  };

  const handleSaveSlotModal = async () => {
    if (!editor || mutating) return;
    const parsed = parseTime(editorText);
    if (parsed === null) {
      setEditorError("Format jam tidak valid. Contoh: 09.00 atau 13.30");
      return;
    }
    if (parsed < START || parsed > LAST_START) {
      setEditorError(
        `Jam mulai harus antara ${fmt(START)} dan ${fmt(LAST_START)} agar sesi 1 jam selesai sebelum ${fmt(END)}.`,
      );
      return;
    }
    const pastMessage = pastSlotMessage(editor.dateKey, parsed, todayKey);
    if (pastMessage) {
      setEditorError(pastMessage);
      return;
    }
    const conflict = findConflict(editor.dateKey, parsed, editor.slotId);
    if (conflict) {
      setEditorError(
        `Bentrok dengan jadwal ${fmt(conflict.start)} – ${fmt(conflict.start + SESSION)}.`,
      );
      return;
    }

    setMutating(true);
    setEditorError(null);

    try {
      const payload = buildSlotIsoPayload(editor.dateKey, parsed, periods);
      if (editor.mode === "new") {
        const created = await counselorApi.createAvailability(payload);
        setRawSlots((prev) => [...prev, created]);
        toast.success(`Ketersediaan ${dateLabel(editor.dateKey)} (${fmt(parsed)} – ${fmt(parsed + SESSION)}) berhasil ditambahkan.`);
      } else if (editor.slotId) {
        const updated = await counselorApi.updateAvailability(editor.slotId, payload);
        setRawSlots((prev) =>
          prev.map((s) => (s.id === editor.slotId ? updated : s)),
        );
        toast.success(`Ketersediaan berhasil diperbarui ke ${fmt(parsed)} – ${fmt(parsed + SESSION)}.`);
      }
      setEditor(null);
    } catch (err: unknown) {
      setEditorError(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan jadwal ketersediaan ke server.",
      );
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!editor?.slotId || mutating) return;
    setMutating(true);
    setEditorError(null);

    try {
      const cancelled = await counselorApi.cancelAvailability(editor.slotId);
      setRawSlots((prev) =>
        prev.map((s) =>
          s.id === cancelled.id ? { ...s, status: "cancelled" } : s,
        ),
      );
      toast.success("Ketersediaan berhasil dibatalkan/dihapus.");
      setEditor(null);
    } catch (err: unknown) {
      setEditorError(
        err instanceof ApiError
          ? err.message
          : "Gagal menghapus ketersediaan.",
      );
    } finally {
      setMutating(false);
    }
  };

  const handleSessionCancelled = async () => {
    if (!cancelSessionTarget) return;
    const label = cancelSessionTarget.clientLabel;
    setCancelSessionTarget(null);
    toast.success(`Sesi dengan ${label} berhasil dibatalkan dan ketersediaan telah dibuka kembali.`);
    try {
      const fresh = await fetchScheduleData();
      setRawSlots(fresh.slots);
      setBookings(fresh.bookings);
      setSessions(fresh.sessions);
    } catch {
      // Pembatalan sudah dikonfirmasi server; kalender diperbarui saat muat ulang berikutnya.
    }
  };

  // Layar kecil: strip Senin–Minggu dari minggu tanggal terpilih.
  const mobileWeek = useMemo(() => {
    const d = parseKey(selected);
    const monday = addDays(d, -((d.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [selected]);
  const stepWeekday = (delta: 1 | -1) => {
    let d = parseKey(selected);
    do {
      d = addDays(d, delta);
    } while (isWeekendKey(keyOf(d)));
    pickDate(keyOf(d));
  };
  const calCells = useMemo(() => {
    const y = calMonth.getFullYear();
    const m = calMonth.getMonth();
    const firstDow = (new Date(y, m, 1).getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const cells: (Date | null)[] = Array(firstDow).fill(null);
    for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [calMonth]);

  const selectedSlots = slotsByDate[selected] ?? [];
  const selectedPast = isPast(selected);

  const activePeriodLabel = useMemo(() => {
    const matched = periods.find(
      (p) => selected >= p.starts_on && selected <= p.ends_on,
    );
    return matched ? formatAcademicPeriodLabel(matched) : null;
  }, [periods, selected]);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Tombol tambah ada di panel tanggal terpilih, jadi header cukup judul + muat ulang. */}
        <PageHeader
          title="Jadwal"
          description="Atur jam ketersediaan konseling Anda"
          refresh={{ onClick: () => void handleManualRefresh(), loading: loading || mutating }}
        />


        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Gagal Memuat Jadwal</p>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              className="shrink-0 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* ==================== LAYAR KECIL: STRIP MINGGU + DAFTAR JADWAL ==================== */}
        <div className="lg:hidden">
          <div className="sticky top-[72px] z-10 -mx-4 border-b border-gray-200 bg-white/95 px-4 pb-3 pt-2 backdrop-blur sm:-mx-6 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-gray-900">
                {mobileWeek[0].getDate()} {MONTHS[mobileWeek[0].getMonth()].slice(0, 3)} –{" "}
                {mobileWeek[6].getDate()} {MONTHS[mobileWeek[6].getMonth()].slice(0, 3)}{" "}
                {mobileWeek[6].getFullYear()}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Pilih tanggal dari kalender bulan"
                  onClick={() => setMonthSheetOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 text-gray-700"
                >
                  <CalendarDays className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWeekStart(today);
                    pickDate(todayKey);
                  }}
                  className="h-9 rounded-xl border border-gray-200 px-3 text-xs font-semibold text-gray-700"
                >
                  Hari ini
                </button>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1">
              <button
                type="button"
                aria-label="Minggu sebelumnya"
                onClick={() => pickDate(keyOf(addDays(mobileWeek[0], -7)))}
                className="flex h-14 w-6 shrink-0 items-center justify-center text-gray-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="grid flex-1 grid-cols-7 gap-1">
                {mobileWeek.map((d) => {
                  const k = keyOf(d);
                  const sel = k === selected;
                  const dim = isPast(k) || isWeekendKey(k);
                  const list = slotsByDate[k] ?? [];
                  const free = list.filter((x) => x.state === "open").length;
                  const req = list.filter(
                    (x) => x.state === "requested" || x.state === "scheduled" || x.state === "ongoing",
                  ).length;
                  const hasDone = list.some((x) => x.state === "completed");
                  const hasCancelled = list.some((x) => x.state === "cancelled");
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={sel}
                      aria-label={`${dateLabel(k)}, ${list.length} jadwal`}
                      onClick={() => pickDate(k)}
                      className={`flex h-14 flex-col items-center justify-center rounded-xl transition ${
                        sel
                          ? "bg-[#064E3B] text-white shadow-md"
                          : dim
                            ? "text-gray-300"
                            : "text-gray-800 hover:bg-gray-100"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          sel ? "text-emerald-100" : dim ? "" : "text-gray-500"
                        }`}
                      >
                        {WEEKDAYS[d.getDay()].slice(0, 3)}
                      </span>
                      <span
                        className={`text-base font-bold leading-tight ${
                          k === todayKey && !sel
                            ? "text-[#064E3B] underline decoration-2 underline-offset-4"
                            : ""
                        }`}
                      >
                        {d.getDate()}
                      </span>
                      <span className="mt-0.5 flex h-1.5 gap-0.5">
                        {Array.from({ length: Math.min(free, 3) }, (_, i) => (
                          <span
                            key={`f${i}`}
                            className={`h-1.5 w-1.5 rounded-full ${sel ? "bg-white" : "bg-emerald-600"}`}
                          />
                        ))}
                        {Array.from({ length: Math.min(req, 2) }, (_, i) => (
                          <span
                            key={`r${i}`}
                            className={`h-1.5 w-1.5 rounded-full ${sel ? "bg-blue-200" : "bg-blue-600"}`}
                          />
                        ))}
                        {hasDone && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${sel ? "bg-violet-200" : "bg-violet-600"}`}
                          />
                        )}
                        {hasCancelled && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${sel ? "bg-red-200" : "bg-red-600"}`}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-label="Minggu berikutnya"
                onClick={() => pickDate(keyOf(addDays(mobileWeek[0], 7)))}
                className="flex h-14 w-6 shrink-0 items-center justify-center text-gray-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="pb-24 pt-4"
            onTouchStart={(e) => {
              swipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }}
            onTouchEnd={(e) => {
              const start = swipeStart.current;
              swipeStart.current = null;
              if (!start) return;
              const dx = e.changedTouches[0].clientX - start.x;
              const dy = e.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                stepWeekday(dx < 0 ? 1 : -1);
              }
            }}
          >
            <h2 className="text-lg font-bold text-gray-900">{dateLabel(selected)}</h2>
            <p className="text-xs text-gray-500">
              {isWeekendKey(selected)
                ? "Akhir pekan · konseling hanya Senin–Jumat"
                : selectedPast
                  ? "Sudah lewat · hanya lihat"
                  : `${selectedSlots.filter((x) => !x.isBooked).length} tersedia · ${
                      selectedSlots.filter((x) => x.isBooked).length
                    } diminta${activePeriodLabel ? ` · ${activePeriodLabel}` : ""}`}
            </p>

            {loading ? (
              <SkeletonList bare rows={3} label="Memuat ketersediaan..." className="mt-4" />
            ) : selectedSlots.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-gray-300 p-6 text-center">
                <p className="text-sm font-semibold text-gray-700">Belum ada jadwal pada hari ini.</p>
                {!selectedPast && !isWeekendKey(selected) && (
                  <p className="mt-1 text-xs text-gray-500">
                    Ketuk &quot;Tambah&quot; untuk membuka jam ketersediaan.
                  </p>
                )}
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {selectedSlots.map((s) => {
                  // Slot kosong yang sudah lewat tetap abu-abu; status sesi tetap berwarna sebagai riwayat.
                  const pastOpen = selectedPast && s.state === "open";
                  const tone = pastOpen ? PAST_OPEN_TONE.card : SLOT_TONES[s.state].card;
                  const bar = pastOpen ? PAST_OPEN_TONE.bar : SLOT_TONES[s.state].bar;
                  return (
                    <li key={s.id} className={`relative overflow-hidden rounded-xl border ${tone}`}>
                      <span className={`absolute inset-y-0 left-0 w-1.5 ${bar}`} aria-hidden="true" />
                      <button
                        type="button"
                        onClick={() => openEditSlotModal(s)}
                        className="flex min-h-[60px] w-full items-center justify-between gap-2 pl-4 pr-3 text-left"
                      >
                        <span className="min-w-0">
                          <span className="block text-base font-bold tabular-nums">
                            {fmt(s.start)} – {fmt(s.end)}
                          </span>
                          <span className="block truncate text-xs opacity-80">
                            {s.state === "open"
                              ? selectedPast
                                ? "Sudah lewat"
                                : "Tersedia untuk diminta klien"
                              : s.state === "cancelled" && !selectedPast
                                ? `Dibatalkan · ${s.clientLabel ?? "Klien"} · jam terbuka kembali`
                                : `${slotStatusText(s)} · ${s.clientLabel ?? "Klien"}`}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-50" />
                      </button>
                      {/* Hanya sesi yang belum dimulai yang dapat dibatalkan dari Jadwal. */}
                      {!selectedPast && s.state === "scheduled" && s.sessionId && (
                        <div className="border-t border-blue-100 px-4 py-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCancelSessionTarget({
                                sessionId: s.sessionId!,
                                clientLabel: s.clientLabel ?? "Klien",
                                dateKey: s.dateKey,
                                start: s.start,
                              })
                            }
                            className="text-xs font-semibold text-red-600"
                          >
                            <IconLabel icon={XCircle}>Batalkan sesi</IconLabel>
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5 flex flex-wrap gap-3 text-[11px] text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#064E3B]" />
                Tersedia
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
                Diminta / terkonfirmasi / berlangsung
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-violet-600" />
                Selesai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-600" />
                Dibatalkan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-gray-300" />
                Lewat
              </span>
            </div>
            <p className="mt-2 text-[11px] text-gray-400">
              Geser daftar ke kiri/kanan untuk pindah hari kerja.
            </p>
          </div>

          {/* Tombol tambah melayang, tepat di atas bar navigasi bawah KonselorLayout. */}
          {!selectedPast && !isWeekendKey(selected) && (
            <button
              type="button"
              disabled={loading || mutating}
              onClick={() => openNewSlotModal(selected)}
              className="fixed right-4 bottom-[calc(74px+env(safe-area-inset-bottom))] z-20 inline-flex items-center gap-2 rounded-full bg-[#064E3B] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(6,78,59,0.35)] disabled:opacity-45"
            >
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              Tambah
            </button>
          )}
        </div>

        {/* ==================== LAYAR BESAR: KALENDER BULAN + JADWAL TANGGAL TERPILIH ==================== */}
        {/* Satu kalender (2026-11-28): kalender bulan menjadi kalender utama; titik hijau = ada jadwal
            kosong, titik biru = ada sesi diminta/terkonfirmasi. Layar kecil tetap memakai tampilan di atas. */}
        <div className="hidden items-start gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-gray-900">
                {MONTHS[calMonth.getMonth()]} {calMonth.getFullYear()}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => pickDate(todayKey)}
                  className="mr-1 rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Hari ini
                </button>
                <button
                  type="button"
                  aria-label="Bulan sebelumnya"
                  onClick={() =>
                    setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                  }
                  className="rounded-full p-2 hover:bg-gray-100"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Bulan berikutnya"
                  onClick={() =>
                    setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                  }
                  className="rounded-full p-2 hover:bg-gray-100"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-gray-400">
              {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {calCells.map((d, idx) => {
                if (!d) return <div key={`empty-${idx}`} />;
                const k = keyOf(d);
                const isSel = k === selected;
                const isToday = k === todayKey;
                const daySlots = slotsByDate[k] ?? [];
                const hasFree = daySlots.some((s) => s.state === "open");
                const hasSession = daySlots.some(
                  (s) => s.state === "requested" || s.state === "scheduled" || s.state === "ongoing",
                );
                const hasDone = daySlots.some((s) => s.state === "completed");
                const hasCancelled = daySlots.some((s) => s.state === "cancelled");
                const muted = isPast(k) || isWeekendKey(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => pickDate(k)}
                    aria-pressed={isSel}
                    aria-label={`${dateLabel(k)}${hasFree ? ", ada jadwal kosong" : ""}${hasSession ? ", ada sesi" : ""}${hasDone ? ", ada sesi selesai" : ""}${hasCancelled ? ", ada sesi dibatalkan" : ""}`}
                    className={`flex h-14 flex-col items-center justify-center rounded-2xl text-sm font-semibold transition ${
                      isSel
                        ? "bg-[#064E3B] text-white shadow-xs"
                        : isToday
                          ? "text-[#064E3B] ring-2 ring-[#064E3B]/40"
                          : muted
                            ? "text-gray-300 hover:bg-gray-50"
                            : "text-gray-800 hover:bg-emerald-50"
                    }`}
                  >
                    <span>{d.getDate()}</span>
                    <span className="mt-1 flex h-1.5 gap-1">
                      {hasFree && (
                        <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-emerald-200" : "bg-emerald-600"}`} />
                      )}
                      {hasSession && (
                        <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-blue-200" : "bg-blue-600"}`} />
                      )}
                      {hasDone && (
                        <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-violet-200" : "bg-violet-600"}`} />
                      )}
                      {hasCancelled && (
                        <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-red-200" : "bg-red-600"}`} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-4 border-t border-gray-100 pt-3 text-xs text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-600" /> Jadwal kosong
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-600" /> Sesi diminta / terkonfirmasi / berlangsung
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-600" /> Sesi selesai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-600" /> Sesi dibatalkan
              </span>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#064E3B]">
                  {selected === todayKey
                    ? "Hari ini"
                    : selectedPast
                      ? "Sudah lewat · hanya lihat"
                      : isWeekendKey(selected)
                        ? "Libur"
                        : "Tanggal terpilih"}
                </p>
                <h2 className="text-xl font-bold text-gray-900">{dateLabel(selected)}</h2>
                <p className="mt-0.5 text-sm text-gray-500">
                  {isWeekendKey(selected)
                    ? WEEKEND_MESSAGE
                    : selectedSlots.length > 0
                      ? `${selectedSlots.filter((s) => !s.isBooked).length} kosong · ${
                          selectedSlots.filter((s) => s.isBooked).length
                        } sesi`
                      : activePeriodLabel
                        ? `Periode: ${activePeriodLabel}`
                        : "Belum ada jadwal."}
                </p>
              </div>
              {!selectedPast && !isWeekendKey(selected) && (
                <button
                  type="button"
                  disabled={loading || mutating}
                  onClick={() => openNewSlotModal(selected)}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#053e2f] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" /> Tambah jadwal
                </button>
              )}
            </div>

            {loading ? (
              <SkeletonList bare rows={3} label="Memuat ketersediaan..." className="mt-5" />
            ) : selectedSlots.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">
                {selectedPast || isWeekendKey(selected)
                  ? "Tidak ada jadwal pada tanggal ini."
                  : "Belum ada jadwal kosong. Tambahkan agar klien dapat memesan."}
              </div>
            ) : (
              <ul className="mt-5 space-y-2.5">
                {selectedSlots.map((s) => {
                  const openInPermintaan = s.state === "requested";
                  const tone = SLOT_TONES[s.state];
                  return (
                    <li
                      key={s.id}
                      className={`flex items-center gap-4 rounded-2xl border p-4 ${tone.cardSoft}`}
                    >
                      <span className={`h-10 w-1.5 shrink-0 rounded-full ${tone.bar}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-bold tabular-nums text-gray-900">
                          {fmt(s.start)} – {fmt(s.end)}{" "}
                          <span className="text-xs font-medium text-gray-500">WITA</span>
                        </p>
                        <p className={`truncate text-xs ${tone.text}`}>
                          {s.state === "open"
                            ? "Kosong · dapat dipesan klien"
                            : s.state === "cancelled" && !selectedPast
                              ? `Dibatalkan · ${s.clientLabel ?? "Klien"} · jam terbuka kembali`
                              : `${slotStatusText(s)} · ${s.clientLabel ?? "Klien"}`}
                        </p>
                        {/* Hanya sesi yang belum dimulai yang dapat dibatalkan dari Jadwal. */}
                        {!selectedPast && s.state === "scheduled" && s.sessionId && (
                          <button
                            type="button"
                            onClick={() =>
                              setCancelSessionTarget({
                                sessionId: s.sessionId!,
                                clientLabel: s.clientLabel ?? "Klien",
                                dateKey: s.dateKey,
                                start: s.start,
                              })
                            }
                            className="mt-1 text-[11px] font-semibold text-red-600 hover:underline"
                          >
                            Batalkan sesi
                          </button>
                        )}
                      </div>
                      {s.isBooked ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(openInPermintaan ? "/konselor/permintaan" : "/konselor/aktivitas")
                          }
                          className="shrink-0 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                        >
                          {openInPermintaan ? "Buka di Permintaan" : "Buka di Aktivitas"}
                        </button>
                      ) : (
                        !selectedPast && (
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => openEditSlotModal(s)}
                            className="shrink-0 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-45"
                          >
                            <IconLabel icon={Pencil}>Ubah / Hapus</IconLabel>
                          </button>
                        )
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* ==================== LAYAR KECIL: LEMBAR KALENDER BULAN ==================== */}
      {monthSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-[#0c2619]/45 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMonthSheetOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih tanggal"
            className="w-full rounded-t-3xl bg-white px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-gray-300" />
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() =>
                  setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                }
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <p className="text-base font-bold text-gray-900">
                {MONTHS[calMonth.getMonth()]} {calMonth.getFullYear()}
              </p>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() =>
                  setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                }
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-7 text-center text-[11px] font-semibold text-gray-400">
              {["Sn", "Sl", "Rb", "Km", "Jm", "Sb", "Mg"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {calCells.map((d, idx) => {
                if (!d) return <div key={`m-empty-${idx}`} />;
                const k = keyOf(d);
                const isSel = k === selected;
                const hasSlots = (slotsByDate[k]?.length ?? 0) > 0;
                const dim = isPast(k) || isWeekendKey(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      pickDate(k);
                      setMonthSheetOpen(false);
                    }}
                    className={`relative h-10 rounded-lg text-sm font-semibold ${
                      isSel
                        ? "bg-[#064E3B] text-white"
                        : dim
                          ? "text-gray-300"
                          : "text-gray-800 hover:bg-gray-100"
                    }`}
                  >
                    {d.getDate()}
                    {hasSlots && (
                      <span
                        className={`absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${
                          isSel ? "bg-white" : "bg-[#064E3B]"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-[11px] text-gray-400">
              Titik hijau: ada jadwal pada tanggal itu.
            </p>
          </div>
        </div>
      )}

      {/* ==================== MODAL TAMBAH / UBAH SLOT ==================== */}
      {editor && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0c2619]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !mutating) {
              setEditor(null);
            }
          }}
        >
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-sm sm:rounded-2xl sm:pb-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {editor.mode === "new"
                    ? "Tambah Ketersediaan"
                    : editor.isBooked
                      ? editor.state === "completed" || editor.state === "ongoing"
                        ? "Detail Sesi"
                        : "Detail Ketersediaan Diminta"
                      : "Ubah Ketersediaan"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {dateLabel(editor.dateKey)}
                </p>
              </div>
              <button
                type="button"
                disabled={mutating}
                onClick={() => setEditor(null)}
                aria-label="Tutup"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editor.isBooked && editor.state === "completed" && (
              <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 p-3.5 text-xs text-violet-900">
                <p className="font-bold">Sesi Konseling Sudah Selesai</p>
                <p className="mt-1 leading-relaxed text-violet-800">
                  Sesi dengan <strong>{editor.clientLabel ?? "Klien"}</strong> telah ditutup.
                  Laporan dan riwayat sesi dapat dilihat di halaman Aktivitas.
                </p>
              </div>
            )}

            {editor.state === "cancelled" && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
                <p className="font-bold">Sesi Pada Jam Ini Dibatalkan</p>
                <p className="mt-1 leading-relaxed text-red-800">
                  Sesi dengan <strong>{editor.clientLabel ?? "Klien"}</strong> dibatalkan.
                  {!isPast(editor.dateKey) && " Jam ini terbuka kembali untuk dipesan klien."}
                </p>
              </div>
            )}

            {editor.isBooked && editor.state !== "completed" && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
                <p className="font-bold">
                  {editor.state === "ongoing"
                    ? "Sesi Konseling Sedang Berlangsung"
                    : "Ketersediaan Terhubung dengan Permintaan Konseling Aktif"}
                </p>
                <p className="mt-1 leading-relaxed text-blue-800">
                  Pemohon: <strong>{editor.clientLabel ?? "Klien"}</strong> (Status:{" "}
                  <code>{editor.bookingStatus ?? "booked"}</code>). Ketersediaan yang sudah
                  diminta tidak dapat dihapus langsung (`AVAILABILITY_BOOKED`).
                </p>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="slotStartTimeInput"
                  className="mb-1.5 block text-sm font-semibold text-gray-800"
                >
                  Jam Mulai (WITA)
                </label>
                <input
                  id="slotStartTimeInput"
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  disabled={editor.isBooked || isPast(editor.dateKey) || isWeekendKey(editor.dateKey) || mutating}
                  value={editorText}
                  onChange={(e) => {
                    setEditorText(formatTimeInput(e.target.value));
                    setEditorError(null);
                  }}
                  placeholder="Contoh: 09.00 atau 13.30"
                  className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-base font-semibold tabular-nums text-gray-900 outline-none focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/15 disabled:bg-gray-100 disabled:text-gray-500"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Rentang jam operasional: {fmt(START)} – {fmt(LAST_START)} (durasi otomatis 60 menit).
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-xs">
                <span className="text-gray-500">Jam Selesai Otomatis:</span>
                <span className="font-bold text-gray-900">
                  {(() => {
                    const p = parseTime(editorText);
                    return p !== null && p >= START && p <= LAST_START
                      ? `${fmt(p + SESSION)} WITA (1 jam)`
                      : "—";
                  })()}
                </span>
              </div>

              {editorError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{editorError}</span>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <div>
                {editor.mode === "edit" &&
                  !editor.isBooked &&
                  !isPast(editor.dateKey) && (
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void handleDeleteSlot()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus Ketersediaan
                    </button>
                  )}

                {editor.isBooked &&
                  editor.sessionId &&
                  editor.state === "scheduled" &&
                  !isPast(editor.dateKey) && (
                  <button
                    type="button"
                    onClick={() => {
                      const sid = editor.sessionId!;
                      const lbl = editor.clientLabel ?? "Klien";
                      const dk = editor.dateKey;
                      const st = editor.initialStart;
                      setEditor(null);
                      setCancelSessionTarget({
                        sessionId: sid,
                        clientLabel: lbl,
                        dateKey: dk,
                        start: st,
                      });
                    }}
                    className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <IconLabel icon={XCircle}>Batalkan sesi</IconLabel>
                  </button>
                )}

                {editor.isBooked &&
                  editor.bookingStatus === "waiting_confirmation" && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditor(null);
                        navigate("/konselor/permintaan");
                      }}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Kelola Permintaan →
                    </button>
                  )}
              </div>

              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() => setEditor(null)}
                  className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <IconLabel icon={X}>{editor.isBooked || isPast(editor.dateKey) || isWeekendKey(editor.dateKey) ? "Tutup" : "Batal"}</IconLabel>
                </button>
                {!editor.isBooked && !isPast(editor.dateKey) && !isWeekendKey(editor.dateKey) && (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => void handleSaveSlotModal()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#053e2f] disabled:opacity-50"
                  >
                    {mutating ? (
<Loader2 className="h-3.5 w-3.5 animate-spin" />
) : (
<Save className="h-3.5 w-3.5" />
)}
                    Simpan
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL BATALKAN SESI (sama dengan halaman Aktivitas) ==================== */}
      {cancelSessionTarget && (
        <CancelSessionModal
          target={{
            sessionId: cancelSessionTarget.sessionId,
            clientLabel: cancelSessionTarget.clientLabel,
            scheduleLabel: `${dateLabel(cancelSessionTarget.dateKey)} · ${fmt(cancelSessionTarget.start)} – ${fmt(
              cancelSessionTarget.start + SESSION,
            )} WITA`,
            ongoing: false,
          }}
          onClose={() => setCancelSessionTarget(null)}
          onCancelled={handleSessionCancelled}
        />
      )}
    </PageContainer>
  );
}
