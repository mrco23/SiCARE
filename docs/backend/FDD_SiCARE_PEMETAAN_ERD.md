# Pemetaan FDD SiCARE ke ERD

Pasangan dokumen untuk `FDD_SiCARE.drawio`. Setiap subfungsi dipetakan ke entitas pada `ERD_SICARE.drawio` (15 entitas) beserta operasinya, sebagai dasar proses, data store, dan arah aliran data pada DFD. C = create, R = read, U = update, D = delete. Pada DFD, operasi R menjadi aliran dari data store ke proses, sedangkan C/U/D menjadi aliran dari proses ke data store.

Tabel yang tidak masuk ERD (`login_attempts`, `audit_events`, `whatsapp_outbox`, `consent_audit_logs`, `consent_invitations`, `consent_invitation_secrets`) tidak dipakai, sehingga fungsi yang hanya bergantung pada tabel tersebut (pengiriman WhatsApp, undangan consent tamu, log aktivitas) tidak masuk FDD. Fungsi tanpa data (halaman panduan, tentang kami, Mood Tracker yang hanya berjalan di frontend, logout) juga tidak dimasukkan.

## 1.0 Mengelola Akun Pengguna

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 1.1 | Registrasi akun klien | Klien | PENGGUNA (C), PROFIL_KLIEN (C) |
| 1.2 | Konfirmasi email | Klien | PENGGUNA (U) |
| 1.3 | Login | Semua peran | PENGGUNA (R, U) |
| 1.4 | Kelola akun pengguna | Admin | PENGGUNA (C, R, U), PROFIL_KONSELOR (C, U) |

## 2.0 Menyajikan Informasi Publik

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 2.1 | Kelola motivasi beranda | Admin | MOTIVASI_BERANDA (C, R, U, D) |
| 2.2 | Kelola logo beranda | Admin | LOGO_BERANDA (R, U) |
| 2.3 | Kelola periode akademik | Admin | PERIODE_AKADEMIK (C, R, U, D) |
| 2.4 | Kelola profil dan pendidikan konselor | Konselor | PROFIL_KONSELOR (R, U), PENDIDIKAN_KONSELOR (C, R, U, D) |
| 2.5 | Tampilkan beranda dan motivasi | Pengunjung | MOTIVASI_BERANDA (R), LOGO_BERANDA (R) |
| 2.6 | Tampilkan profil konselor | Pengunjung | PENGGUNA (R), PROFIL_KONSELOR (R), PENDIDIKAN_KONSELOR (R) |
| 2.7 | Tampilkan jadwal tersedia | Pengunjung | SLOT_KETERSEDIAAN (R), PERIODE_AKADEMIK (R) |
| 2.8 | Tampilkan umpan balik publik | Pengunjung | UMPAN_BALIK (R) |

## 3.0 Mengatur Jadwal Konselor

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 3.1 | Lihat jadwal | Konselor | SLOT_KETERSEDIAAN (R), PERMINTAAN (R), SESI_KONSELING (R) |
| 3.2 | Tambah jadwal ketersediaan | Konselor | SLOT_KETERSEDIAAN (C), PERIODE_AKADEMIK (R) |
| 3.3 | Ubah jadwal ketersediaan | Konselor | SLOT_KETERSEDIAAN (U) |
| 3.4 | Hapus jadwal ketersediaan | Konselor | SLOT_KETERSEDIAAN (U: status dibatalkan) |

## 4.0 Memproses Permintaan Konseling

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 4.1 | Ajukan permintaan konseling | Klien | SLOT_KETERSEDIAAN (R), PERMINTAAN (C), PESERTA_PERMINTAAN (C) |
| 4.2 | Isi formulir awal | Klien | FORMULIR_INTAKE (C) |
| 4.3 | Konfirmasi atau tolak permintaan | Konselor | PERMINTAAN (U), SESI_KONSELING (C) |
| 4.4 | Jadwal ulang permintaan | Klien, Konselor | SLOT_KETERSEDIAAN (R), PERMINTAAN (U) |
| 4.5 | Ajukan ulang permintaan | Klien | PERMINTAAN (R, C), FORMULIR_INTAKE (R, C), PESERTA_PERMINTAAN (C) |
| 4.6 | Batalkan permintaan | Klien, Konselor | PERMINTAAN (U), SESI_KONSELING (U) |
| 4.7 | Lihat daftar dan detail permintaan | Klien, Konselor | PERMINTAAN (R), PESERTA_PERMINTAAN (R), FORMULIR_INTAKE (R) |
| 4.8 | Kedaluwarsakan permintaan otomatis | Sistem (terjadwal) | PERMINTAAN (U) |

## 5.0 Melaksanakan Sesi Konseling

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 5.1 | Lihat daftar dan detail sesi | Klien, Konselor | SESI_KONSELING (R), PERMINTAAN (R) |
| 5.2 | Menandatangani informed consent | Klien, Konselor | PESERTA_PERMINTAAN (R, U), INFORMED_CONSENTS (C, R, U) |
| 5.3 | Mulai sesi | Konselor | SESI_KONSELING (U) |
| 5.4 | Selesaikan sesi | Konselor | SESI_KONSELING (U) |
| 5.5 | Batalkan sesi | Konselor | SESI_KONSELING (U), PERMINTAAN (U) |
| 5.6 | Tandai sesi terlewat otomatis | Sistem (terjadwal) | SESI_KONSELING (U) |
| 5.7 | Tutup sesi otomatis | Sistem (terjadwal) | SESI_KONSELING (U) |
| 5.8 | Tulis catatan sesi | Konselor | SESI_KONSELING (R), CATATAN_SESI (C) |
| 5.9 | Unduh laporan sesi (PDF) | Konselor | SESI_KONSELING (R), PERMINTAAN (R), CATATAN_SESI (R), INFORMED_CONSENTS (R) |
| 5.10 | Lihat riwayat konseling | Klien, Konselor | SESI_KONSELING (R), PERMINTAAN (R), CATATAN_SESI (R), FORMULIR_INTAKE (R), INFORMED_CONSENTS (R) |

## 6.0 Mengolah Umpan Balik

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 6.1 | Kirim umpan balik | Klien | SESI_KONSELING (R), UMPAN_BALIK (C) |
| 6.2 | Lihat umpan balik | Klien, Konselor, Admin, Kepala LMI | UMPAN_BALIK (R) |
| 6.3 | Moderasi umpan balik | Admin | UMPAN_BALIK (U) |
| 6.4 | Tinjau umpan balik | Kepala LMI | UMPAN_BALIK (U) |
| 6.5 | Lihat statistik umpan balik | Admin, Kepala LMI | UMPAN_BALIK (R) |

## 7.0 Menyusun Laporan

| No | Subfungsi | Pelaku | Entitas ERD |
|---|---|---|---|
| 7.1 | Tampilkan rekap laporan | Admin, Kepala LMI | PENGGUNA (R), PERMINTAAN (R), SESI_KONSELING (R), UMPAN_BALIK (R) |
| 7.2 | Unduh laporan PDF | Admin, Kepala LMI | PENGGUNA (R), PERMINTAAN (R), SESI_KONSELING (R), UMPAN_BALIK (R) |

## Catatan

- Notifikasi tidak menjadi fungsi tersendiri. Entitas NOTIFIKASI tidak dimodelkan di ERD (dihapus 2026-12-03); proses yang memiliki event pemicu (4.1, 4.3, 4.4, 4.5, 4.6, 4.8, 5.3–5.7) langsung mengirim satu aliran data pemberitahuan ke entitas penerima (Klien dan/atau Konselor) pada DFD, tanpa data store notifikasi. Tabel `notifications` di database tetap ada sebagai detail implementasi, sama seperti tabel lain yang tidak digambar di ERD. Contoh: 4.1 Ajukan permintaan konseling mengalirkan "notifikasi permintaan terkirim" ke Klien dan "notifikasi permintaan baru" ke Konselor.
- Fungsi "otomatis" dijalankan penjadwal sistem (cron), bukan pengguna.
- Reset/ubah kata sandi, kata sandi riwayat konselor, serta pengisian profil umum, biodata, dan lisensi oleh pengguna dihapus dari FDD atas keputusan pengguna. Profil publik konselor (biografi, foto, spesialisasi) dan riwayat pendidikannya tetap diisi lewat 2.4 karena ditampilkan di 2.6, sehingga data store PROFIL_KONSELOR dan PENDIDIKAN_KONSELOR punya proses penulis pada DFD.
- Informed consent tidak lagi menjadi fungsi utama: pengisian identitas, tanda tangan, pengelolaan peserta kelompok, cek kesiapan, dan unduh dokumen digabung menjadi satu subfungsi 5.2 Menandatangani informed consent di bawah 5.0 Melaksanakan Sesi Konseling.
