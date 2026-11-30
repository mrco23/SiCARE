# Skenario Uji Browser: Alur Konseling (Pengunjung, Klien, Konselor)

**Dibuat:** 30 November 2026
**Status:** DRAFT, belum dijalankan. Menunggu persetujuan pengguna.
**Cara uji:** browser bawaan aplikasi Claude terhadap frontend lokal (`fe`, Vite) dan backend lokal (`be`, Express `/api/v1`).

Skenario ini disusun dari aturan backend yang benar-benar ada: fungsi transisi `sicare_transition_booking` (migrasi `20261128150000`), reschedule klien (`20261128120000`), penjaga alur (`20261116120000`), status `missed` (`20261115120000`), dan [`../integration/API_ENDPOINT_MATRIX.md`](../integration/API_ENDPOINT_MATRIX.md) baris 21–25, 23a, 56–58, 40, 61–73. Tidak ada aturan SOP baru yang ditambahkan di sini.

## 1. Peta status

**Booking:** `waiting_confirmation` → `confirmed` / `rejected` / `reschedule_requested` / `cancelled` / `expired`

| Dari | Aktor | Ke | Syarat backend |
|---|---|---|---|
| `waiting_confirmation` | Konselor | `confirmed` | Jam mulai belum tiba (`409 BOOKING_EXPIRED`); ruangan opsional ≤ 240 karakter. Sesi `scheduled` dibuat. |
| `waiting_confirmation` | Konselor | `rejected` | Alasan wajib (`BOOKING_REASON_REQUIRED`). |
| `waiting_confirmation` / `confirmed` | Konselor | `reschedule_requested` | Alasan wajib; sesi belum `ongoing`/`completed`; sesi `scheduled` ikut `cancelled`. |
| `reschedule_requested` | Klien | `waiting_confirmation` (slot baru) | Slot milik konselor yang sama, bukan slot lama, `available`, belum lewat (`BOOKING_SLOT_UNAVAILABLE`). |
| `waiting_confirmation` / `confirmed` / `reschedule_requested` | Klien | `cancelled` | Alasan wajib; booking `confirmed` paling lambat 2 jam sebelum mulai (`BOOKING_CANCEL_CUTOFF_PASSED`); sesi belum berjalan/selesai/terlewat (`BOOKING_SESSION_CLOSED`). |
| `waiting_confirmation` | Sistem | `expired` (`not_confirmed`) | Jam mulai lewat tanpa konfirmasi. |
| `reschedule_requested` | Sistem | `expired` (`reschedule_not_selected`) | Jam awal lewat tanpa slot pengganti. |
| `cancelled` / `rejected` / `expired` / `confirmed`+sesi `missed` | Klien | booking baru (rebook) | Maks. 30 hari setelah jadwal; hanya sekali (`BOOKING_ALREADY_REBOOKED`). |

**Sesi:** `scheduled` → `ongoing` → `completed`, atau `scheduled` → `cancelled` / `missed`

| Dari | Aktor | Ke | Syarat backend |
|---|---|---|---|
| `scheduled` | Konselor | `ongoing` | Consent semua peserta lengkap (`CONSENT_READINESS_INCOMPLETE`); paling cepat 15 menit sebelum mulai (`SESSION_START_TOO_EARLY`), paling lambat jam selesai (`SESSION_START_WINDOW_PASSED`). |
| `ongoing` | Konselor | `completed` | `counselor_note` dan `client_note` wajib, `follow_up` opsional. |
| `scheduled` | Konselor | `cancelled` | Alasan 3–1000 karakter. |
| `scheduled` | Sistem | `missed` | Jam selesai + 30 menit lewat; alasan `consent_unsigned` atau `not_started`. |
| `ongoing` | Sistem | `completed` (otomatis) | Jam selesai + 2 jam lewat. |
| `completed` | Klien | feedback | Satu kali per sesi yang eligible. |

## 2. Skenario

Kode: **P** = pengunjung, **K** = klien, **S** = konselor, **X** = lintas role. Ekspektasi ditulis sebagai perilaku yang harus terlihat di UI **dan** dikonfirmasi dengan refresh (status server, bukan status lokal).

### A. Pengunjung (tanpa login)

| ID | Skenario | Langkah | Ekspektasi |
|---|---|---|---|
| P-01 | Beranda dan direktori | Buka `/`, `/profil-konselor`, `/panduan`, `/tentang-kami` | Konselor aktif dengan nama publik tampil; tidak ada error console/network; loading/empty state wajar. |
| P-02 | Jadwal publik konselor | Buka profil konselor, lihat jadwal | Slot dari `GET /public/availability`; slot yang sudah dipesan tidak tampil sebagai tersedia. |
| P-03 | Mencoba memesan tanpa login | Klik tombol pesan/konsultasi | Diarahkan ke `/login` atau `/register`, tidak ada booking yang terbuat. |
| P-04 | Akses route terlindungi | Buka `/klien/permintaan`, `/konselor` langsung | Diarahkan ke login. |
| P-05 | Mood tracker dan feedback publik | Buka `/mood-tracker/cek`, `/feedback` | Berjalan lokal; hanya feedback berstatus `shown`. |

### B. Klien: membuat permintaan

| ID | Skenario | Ekspektasi |
|---|---|---|
| K-01 | Booking individu + intake lengkap (beberapa topik) | Status "menunggu konfirmasi"; muncul di Aktivitas; konselor melihat permintaan. |
| K-02 | Validasi intake: tanpa topik dan "Yang lain" kosong | Ditolak di form (dan `400` bila lolos ke server); tidak ada booking. |
| K-03 | Booking kelompok valid (2–10 peserta, tepat 1 perwakilan, nomor WA anggota) | Booking tersimpan; daftar anggota tampil. |
| K-04 | Kelompok tidak valid: 1 peserta / anggota tanpa nomor WA / nama atau nomor ganda | Pesan validasi jelas; tidak ada booking. |
| K-05 | Bentrok dengan booking aktif sendiri pada jam sama (konselor lain) | `409 BOOKING_CLIENT_OVERLAP` ditampilkan ramah. |
| K-06 | Dua permintaan pada slot yang sama (dua tab) | Hanya satu berhasil; tab lain menerima error slot tidak tersedia. |

### C. Konselor: keputusan atas permintaan

| ID | Skenario | Ekspektasi |
|---|---|---|
| S-01 | Terima permintaan (dengan ruangan) | Booking `confirmed`, sesi `scheduled`; klien melihat jadwal dan ruangan. |
| S-02 | Tolak tanpa alasan | Tidak bisa dikirim / error alasan wajib. |
| S-03 | Tolak dengan alasan | Booking `rejected`; klien melihat alasan dan opsi "Ajukan jadwal baru". |
| S-04 | Minta jadwal ulang dari `waiting_confirmation` | Booking `reschedule_requested`; klien diminta memilih slot. |
| S-05 | Minta jadwal ulang dari `confirmed` | Booking `reschedule_requested`; sesi lama `cancelled`. |
| S-06 | Coba terima booking yang sudah dibatalkan klien (tab lama tanpa refresh) | Error transisi tidak diizinkan; UI menyegarkan status, bukan menampilkan sukses. |

### D. Klien: cabang penjadwalan ulang dan pembatalan

| ID | Skenario | Ekspektasi |
|---|---|---|
| K-10 | Pilih slot pengganti setelah S-04/S-05 | Booking kembali `waiting_confirmation` dengan jadwal baru; konselor mendapat notifikasi "Jadwal baru diajukan klien". |
| K-11 | Konselor menerima jadwal pengganti (lanjutan K-10) | Booking `confirmed` dengan jam baru; sesi aktif kembali. |
| K-12 | Konselor minta jadwal ulang lagi (putaran kedua) | Siklus berulang tanpa data lama tercampur. |
| K-13 | Pilih slot lama / slot konselor lain sebagai pengganti | Ditolak `BOOKING_SLOT_UNAVAILABLE` atau slot tidak ditawarkan di UI. |
| K-14 | Batalkan saat `waiting_confirmation` (dengan alasan) | `cancelled`; slot kembali tersedia di jadwal publik. |
| K-15 | Batalkan saat `reschedule_requested` | `cancelled`. |
| K-16 | Batalkan booking `confirmed` > 2 jam sebelum mulai | `cancelled`; sesi `cancelled`; konselor melihat perubahan. |
| K-17 | Batalkan tanpa alasan | Ditolak di form/server. |
| K-18 | Batalkan booking `confirmed` < 2 jam sebelum mulai | Ditolak `BOOKING_CANCEL_CUTOFF_PASSED` dengan pesan jelas. *(butuh data waktu khusus)* |
| K-19 | Rebook dari booking `cancelled`/`rejected` | Booking baru `waiting_confirmation` dengan konselor sama; intake tersalin; booking asal tidak berubah. |
| K-20 | Rebook kedua kali dari booking yang sama | Ditolak `BOOKING_ALREADY_REBOOKED`; tombol tidak muncul lagi. |

### E. Informed consent

| ID | Skenario | Ekspektasi |
|---|---|---|
| K-30 | Klien individu membuka consent setelah `confirmed` | Biodata dari akun ter-prefill; field kosong dapat diisi. |
| K-31 | Tanda tangan dengan identitas tidak lengkap | `400 CONSENT_IDENTITY_INVALID` dengan daftar kekurangan. |
| K-32 | Tanda tangan lengkap | Status signed; PDF dapat diunduh (URL singkat); data tidak bisa diedit lagi. |
| K-33 | Kelompok: ringkasan consent dan kirim ulang undangan | Ringkasan signed/pending tanpa identitas anggota; kirim ulang hanya untuk booking `confirmed` yang belum lewat. WhatsApp tetap mode dry-run, **bukan bukti terkirim**. |
| K-34 | Tamu membuka `/consent/invite` dengan token tidak valid/kedaluwarsa | Pesan error, tidak ada data bocor. *(token valid hanya bisa dites bila tautan undangan tersedia dari outbox lokal)* |

### F. Konselor: menjalankan sesi

| ID | Skenario | Ekspektasi |
|---|---|---|
| S-10 | Mulai sesi sebelum consent lengkap | Ditolak `CONSENT_READINESS_INCOMPLETE` dengan pesan jelas. |
| S-11 | Mulai sesi > 15 menit sebelum jadwal | Ditolak `SESSION_START_TOO_EARLY`. |
| S-12 | Mulai sesi dalam jendela waktu dengan consent lengkap | Sesi `ongoing`. *(butuh data waktu khusus)* |
| S-13 | Selesaikan sesi tanpa catatan | Ditolak validasi. |
| S-14 | Selesaikan sesi dengan catatan konselor + catatan klien | Sesi `completed`; klien melihat catatan untuk klien saja, **bukan** catatan konselor. |
| S-15 | Batalkan sesi `scheduled` dengan alasan < 3 karakter, lalu alasan valid | Alasan pendek ditolak; alasan valid → sesi dan booking batal, klien melihat alasan. |
| S-16 | Ubah catatan yang sudah tersimpan | Catatan terkunci. |
| S-17 | Kelola slot: buat, ubah, hapus slot kosong; coba hapus slot yang sudah dipesan | Slot kosong bisa diubah; slot terpesan ditolak server. |

### G. Pasca-sesi dan kondisi otomatis

| ID | Skenario | Ekspektasi |
|---|---|---|
| K-40 | Klien memberi feedback sesi `completed` | Tersimpan `pending`; tidak bisa kirim dua kali. |
| K-41 | Feedback untuk sesi yang belum selesai | Tombol tidak tersedia / `FEEDBACK_NOT_ELIGIBLE`. |
| K-42 | Riwayat klien: detail booking, "Formulir yang kamu isi", catatan klien | Data milik sendiri saja. |
| X-01 | Booking tidak dikonfirmasi sampai jam mulai lewat | Tampil `expired` (`not_confirmed`); opsi rebook. *(butuh data waktu khusus)* |
| X-02 | Reschedule tidak dipilih sampai jam awal lewat | `expired` (`reschedule_not_selected`). *(butuh data waktu khusus)* |
| X-03 | Sesi tidak dimulai sampai jam selesai + 30 menit | `missed` dengan alasan; klien bisa rebook; pembatalan ditolak `BOOKING_SESSION_CLOSED`. *(butuh data waktu khusus)* |
| X-04 | Sesi `ongoing` tidak diakhiri sampai jam selesai + 2 jam | `completed` otomatis; feedback terbuka. *(butuh data waktu khusus)* |

### H. Keamanan dan kepemilikan

| ID | Skenario | Ekspektasi |
|---|---|---|
| X-10 | Klien membuka route konselor (`/konselor/...`) | Ditolak/diarahkan. |
| X-11 | Konselor B mencoba melihat/mengubah booking konselor A (ID dari network) | `403`/`404`, tanpa data. |
| X-12 | Klien B membuka detail booking klien A | `403`/`404`. |
| X-13 | Konselor membuka Riwayat tanpa grant | Data sensitif tidak tampil. |
| X-14 | Logout lalu tekan Back | Halaman terlindungi tidak menampilkan data. |
| X-15 | Periksa `localStorage`/`sessionStorage` setelah intake, consent, catatan | Tidak ada jawaban intake, tanda tangan, atau catatan konseling tersimpan di browser. |

## 3. Batasan yang perlu diketahui

- Skenario bertanda *(butuh data waktu khusus)* tidak dapat dibuat lewat UI dalam satu sesi uji karena bergantung jam nyata. Pilihannya: memakai skrip seed di `be/scripts/` (perlu izin eksplisit untuk menulis ke database), atau mencatatnya NOT RUN.
- Notifikasi WhatsApp hanya bisa diverifikasi sebagai baris outbox/dry-run, bukan pesan terkirim.
- Hasil hanya berlaku untuk database yang dipakai backend lokal saat uji.

## 4. Hasil

Belum dijalankan. Hasil per ID (PASS/FAIL/BLOCKED/NOT RUN) dicatat setelah eksekusi.
