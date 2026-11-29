import { apiRequest } from "../../../services/api/apiClient";
import { buildQueryString } from "../../../services/api/apiQuery";
import type * as ApiTypes from "../../../types/api";

// Backward-compatible aliases retained while pages migrate to canonical DTO names.
export type BookingRecordApi = ApiTypes.BookingListItemDto;
export type SessionRecordApi = ApiTypes.SessionListItemDto;
export type FeedbackRecordApi = ApiTypes.ClientFeedbackDto;
export type PublicCounselor = ApiTypes.PublicCounselorDto;
export type NotificationRecordApi = ApiTypes.NotificationDto;
export type {
  BookingStatusApi,
  SessionStatusApi,
  FeedbackModerationStatusApi,
  FeedbackReviewStatusApi,
} from "../../../types/api";

/** Ukuran halaman maksimum yang diterima backend untuk daftar booking/sesi. */
const LIST_PAGE_SIZE = 100;
/** Batas pengaman agar satu halaman tidak mengulang permintaan tanpa akhir. */
const LIST_MAX_PAGES = 50;

/** Mengambil semua halaman daftar (offset), membuang duplikat bila data bergeser saat paginasi. */
async function fetchAllPages<T extends { id: string }>(
  fetchPage: (limit: number, offset: number) => Promise<T[]>,
): Promise<T[]> {
  const seen = new Set<string>();
  const items: T[] = [];
  for (let page = 0; page < LIST_MAX_PAGES; page += 1) {
    const batch = await fetchPage(LIST_PAGE_SIZE, page * LIST_PAGE_SIZE);
    for (const item of batch) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
    if (batch.length < LIST_PAGE_SIZE) break;
  }
  return items;
}

/** Authenticated API operations shared by client and counselor workflows. */
export const sicareApi = {
  getProfile(): Promise<ApiTypes.ProfileDto> {
    return apiRequest<ApiTypes.ProfileDto>("/profile", { auth: true });
  },

  updateProfile(input: ApiTypes.ProfilePatchApi): Promise<ApiTypes.ProfileDto> {
    return apiRequest<ApiTypes.ProfileDto>("/profile", { method: "PATCH", auth: true, body: input });
  },

  getBiodata(): Promise<ApiTypes.ClientBiodataDto> {
    return apiRequest<ApiTypes.ClientBiodataDto>("/profile/biodata", { auth: true });
  },

  updateBiodata(input: ApiTypes.ClientBiodataPatchApi): Promise<ApiTypes.ClientBiodataDto> {
    return apiRequest<ApiTypes.ClientBiodataDto>("/profile/biodata", { method: "PATCH", auth: true, body: input });
  },

  /** Ganti kata sandi login akun yang sedang masuk (memverifikasi kata sandi saat ini di server). */
  changePassword(input: { current_password: string; new_password: string }): Promise<{ password_changed: boolean }> {
    return apiRequest<{ password_changed: boolean }>("/auth/change-password", {
      method: "POST",
      auth: true,
      body: input,
    });
  },

  uploadPhoto(imageData: string): Promise<ApiTypes.ProfilePhotoResultDto> {
    return apiRequest<ApiTypes.ProfilePhotoResultDto>("/profile/photo", {
      method: "POST",
      auth: true,
      body: { image_data: imageData },
    });
  },

  deletePhoto(): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>("/profile/photo", {
      method: "DELETE",
      auth: true,
    });
  },

  bookings(limit = 50, status?: ApiTypes.BookingStatusApi, offset = 0): Promise<ApiTypes.BookingListItemDto[]> {
    return apiRequest<ApiTypes.BookingListItemDto[]>(`/bookings${buildQueryString({ limit, status, offset: offset || undefined })}`, { auth: true });
  },

  booking(bookingId: string): Promise<ApiTypes.BookingDetailDto> {
    return apiRequest<ApiTypes.BookingDetailDto>(`/bookings/${encodeURIComponent(bookingId)}`, { auth: true });
  },

  createBooking(input: ApiTypes.CreateBookingApi): Promise<ApiTypes.BookingDetailDto> {
    return apiRequest<ApiTypes.BookingDetailDto>("/bookings", { method: "POST", auth: true, body: input });
  },

  transitionBooking(bookingId: string, input: ApiTypes.BookingTransitionApi): Promise<ApiTypes.BookingDetailDto> {
    return apiRequest<ApiTypes.BookingDetailDto>(`/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: "PATCH",
      auth: true,
      body: input,
    });
  },

  rescheduleBooking(bookingId: string, availabilitySlotId: string): Promise<ApiTypes.BookingDetailDto> {
    return apiRequest<ApiTypes.BookingDetailDto>(`/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
      method: "PATCH",
      auth: true,
      body: { availability_slot_id: availabilitySlotId },
    });
  },

  /** "Ajukan jadwal baru" dari booking batal/ditolak/kedaluwarsa/terlewat: konselor sama, form awal disalin. */
  rebookBooking(bookingId: string, availabilitySlotId: string): Promise<ApiTypes.BookingRebookDto> {
    return apiRequest<ApiTypes.BookingRebookDto>(`/bookings/${encodeURIComponent(bookingId)}/rebook`, {
      method: "POST",
      auth: true,
      body: { availability_slot_id: availabilitySlotId },
    });
  },

  sessions(limit = 50, status?: ApiTypes.SessionStatusApi, offset = 0): Promise<ApiTypes.SessionListItemDto[]> {
    return apiRequest<ApiTypes.SessionListItemDto[]>(`/sessions${buildQueryString({ limit, status, offset: offset || undefined })}`, { auth: true });
  },

  /** Semua booking milik pengguna (seluruh halaman), terbaru lebih dulu. */
  allBookings(status?: ApiTypes.BookingStatusApi): Promise<ApiTypes.BookingListItemDto[]> {
    return fetchAllPages((limit, offset) => sicareApi.bookings(limit, status, offset));
  },

  /** Semua sesi milik pengguna (seluruh halaman), jadwal terbaru lebih dulu. */
  allSessions(status?: ApiTypes.SessionStatusApi): Promise<ApiTypes.SessionListItemDto[]> {
    return fetchAllPages((limit, offset) => sicareApi.sessions(limit, status, offset));
  },

  session(sessionId: string): Promise<ApiTypes.SessionDetailDto> {
    return apiRequest<ApiTypes.SessionDetailDto>(`/sessions/${encodeURIComponent(sessionId)}`, { auth: true });
  },

  transitionSession(sessionId: string, input: ApiTypes.SessionStatusTransitionApi): Promise<ApiTypes.SessionDetailDto> {
    return apiRequest<ApiTypes.SessionDetailDto>(`/sessions/${encodeURIComponent(sessionId)}/status`, {
      method: "PATCH",
      auth: true,
      body: input,
    });
  },

  myFeedback(): Promise<ApiTypes.ClientFeedbackDto[]> {
    return apiRequest<ApiTypes.ClientFeedbackDto[]>("/feedback/mine", { auth: true });
  },

  submitFeedback(sessionId: string, input: ApiTypes.SubmitFeedbackApi): Promise<ApiTypes.SubmittedFeedbackDto> {
    return apiRequest<ApiTypes.SubmittedFeedbackDto>(`/sessions/${encodeURIComponent(sessionId)}/feedback`, {
      method: "POST",
      auth: true,
      body: input,
    });
  },

  notifications(unreadOnly = false, limit = 30, offset = 0): Promise<ApiTypes.NotificationListDto> {
    return apiRequest<ApiTypes.NotificationListDto>(`/notifications${buildQueryString({ unread_only: unreadOnly, limit, offset })}`, {
      auth: true,
    });
  },

  markNotificationRead(notificationId: string): Promise<ApiTypes.NotificationDto> {
    return apiRequest<ApiTypes.NotificationDto>(`/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: "PATCH",
      auth: true,
      body: {},
    });
  },

  markAllNotificationsRead(): Promise<ApiTypes.MarkAllNotificationsReadDto> {
    return apiRequest<ApiTypes.MarkAllNotificationsReadDto>("/notifications/read-all", {
      method: "PATCH",
      auth: true,
      body: {},
    });
  },
};

export const bookingApi = sicareApi;

