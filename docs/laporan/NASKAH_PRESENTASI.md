# Naskah Presentasi SiCARE

Sumber: `docs/laporan/SiCARE_Presentasi.pptx` (17 slide)
Durasi total: **20 menit** = 15 menit presentasi + 5 menit demonstrasi (slide 14).

Patokan kecepatan bicara: ±120 kata per menit. Teks dalam *[kurung miring]* adalah petunjuk gerakan/aksi, bukan untuk dibaca.

---

## Ringkasan alokasi waktu

| Slide | Judul | Durasi | Waktu berjalan | Usulan pembicara |
|---|---|---|---|---|
| 1 | Pembukaan (SiCARE) | 0:40 | 0:40 | Project Manager |
| 2 | Perkenalan Tim | 0:40 | 1:20 | Project Manager |
| 3 | Latar Belakang | 1:10 | 2:30 | Project Manager |
| 4 | Rumusan Masalah | 1:00 | 3:30 | Project Manager |
| 5 | Ruang Lingkup & Batasan | 1:00 | 4:30 | Project Manager |
| 6 | Metodologi Waterfall | 1:00 | 5:30 | System Analyst |
| 7 | Identifikasi Masalah & Kesempatan | 1:15 | 6:45 | System Analyst |
| 8 | Persyaratan Pengguna (1/2) | 1:10 | 7:55 | System Analyst |
| 9 | Persyaratan Pengguna (2/2) | 1:00 | 8:55 | System Analyst |
| 10 | Persyaratan Sistem | 1:00 | 9:55 | System Analyst |
| 11 | Desain Database | 1:00 | 10:55 | System Analyst |
| 12 | Desain Wireframe | 0:45 | 11:40 | Designer |
| 13 | Arsitektur Sistem | 1:00 | 12:40 | Programmer 1 |
| 14 | **Demonstrasi** | **5:00** | 17:40 | Programmer 1 & 2 |
| 15 | Tahap Pengujian | 1:00 | 18:40 | Programmer 2 |
| 16 | Kesimpulan & Saran | 1:00 | 19:40 | Project Manager |
| 17 | Terima Kasih | 0:20 | 20:00 | Project Manager |

Pembagian pembicara hanya usulan; sesuaikan dengan tim. Jika satu orang membawakan semuanya, durasi tetap sama.

---

## Slide 1 — Pembukaan: SiCARE (0:40)

Selamat pagi, Bapak dan Ibu dosen penguji, serta teman-teman sekalian. Terima kasih atas waktu yang diberikan.

Hari ini kami akan mempresentasikan proyek kami, **SiCARE — Digital Counseling Information System**, yaitu sistem informasi layanan konseling untuk Lembaga Misi dan Identitas, atau LMI, Universitas Katolik De La Salle Manado.

Pesan utama SiCARE sederhana: *kamu tidak harus menghadapi semuanya sendirian.* Layanan konseling yang aman, rahasia, dan didampingi konselor profesional, kini bisa diakses secara online.

*[Tunjuk maskot]* Ini maskot kami: trisula Psi, lambang psikologi, dengan badan berupa pilinan DNA Lasallian.

---

## Slide 2 — Perkenalan Tim (0:40)

Proyek ini dikerjakan oleh lima orang.

- Saya, **[Nama]**, sebagai Project Manager.
- **[Nama]** dan **[Nama]** sebagai Programmer.
- **[Nama]** sebagai System Analyst.
- **[Nama]** sebagai Designer.

Kami akan membawakan presentasi ini secara bergantian, dimulai dari pendahuluan, metodologi, analisis dan desain, lalu demonstrasi aplikasi, pengujian, dan penutup.

---

## Slide 3 — Latar Belakang (1:10)

Mengapa SiCARE perlu dibuat? Ada tiga masalah utama di layanan konseling LMI saat ini.

**Pertama, prosesnya masih manual.** Permintaan konseling, penjadwalan, informed consent, sampai pelaporan dikelola secara manual, sehingga sulit dilacak siapa mengajukan apa dan sudah sampai tahap mana.

**Kedua, jadwal dan status sulit dipantau.** Belum ada satu tempat untuk melihat ketersediaan konselor, konfirmasi, jadwal ulang, atau pembatalan.

**Ketiga, data konseling bersifat rahasia.** Lembar persetujuan, tanda tangan, dan catatan konseling membutuhkan penyimpanan yang aman, dan hanya boleh diakses oleh pihak yang berhak.

Dari tiga masalah ini, kami menyimpulkan bahwa LMI membutuhkan **satu sistem terpadu yang aman dan mudah diakses**.

---

## Slide 4 — Rumusan Masalah (1:00)

Dari latar belakang tersebut, kami merumuskan empat pertanyaan.

1. Bagaimana mendigitalkan alur permintaan, penjadwalan, dan pelaksanaan konseling di LMI?
2. Bagaimana menyediakan informed consent digital, lengkap dengan tanda tangan dan dokumen PDF, untuk konseling individu maupun kelompok?
3. Bagaimana menjaga kerahasiaan data konseling dengan akses yang sesuai peran pengguna?
4. Bagaimana menyajikan pemantauan dan laporan layanan bagi Admin dan Kepala LMI?

Keempat pertanyaan ini menjadi acuan untuk fitur-fitur yang kami bangun.

---

## Slide 5 — Ruang Lingkup & Batasan Masalah (1:00)

**Ruang lingkup** SiCARE mencakup: area publik ditambah empat role pengguna; booking konseling individu dan kelompok; jadwal konselor, sesi, dan riwayat; consent digital dengan tanda tangan dan PDF; notifikasi in-app dan WhatsApp; serta feedback, Mood Tracker, dan laporan.

Lalu **batasannya**:
- Sistem ini khusus untuk sivitas Unika De La Salle Manado, dengan pendaftaran memakai email kampus.
- Bentuknya aplikasi web responsif yang bisa dipasang sebagai PWA.
- Jadwal memakai zona waktu WITA, dan akhir pekan tidak dibuka.
- Mood Tracker bisa dicoba tanpa login, hasilnya tidak disimpan, dan **bukan alat diagnosis**.
- Akun konselor dan Kepala LMI tidak mendaftar sendiri, melainkan dibuat oleh Admin.

---

## Slide 6 — Metodologi Waterfall (1:00)

Dalam pengembangannya, kami menggunakan metode **Waterfall**: setiap tahap diselesaikan berurutan, dan keluaran satu tahap menjadi masukan tahap berikutnya.

1. **Analisis kebutuhan**: mempelajari alur layanan LMI, mengidentifikasi empat role pengguna dan aturan SOP.
2. **Desain sistem**: menyusun FDD, DFD, ERD, kamus data, wireframe, dan prototipe UI.
3. **Implementasi**: frontend React dengan TypeScript, API dengan Express, dan database Supabase.
4. **Pengujian**: tes otomatis, black-box per skenario, dan UAT per role.
5. **Deployment dan pemeliharaan**: rilis sebagai aplikasi web PWA, perbaikan defect, dan dokumentasi.

Kami memilih Waterfall karena kebutuhan LMI cukup jelas sejak awal dan sangat terikat pada SOP.

---

## Slide 7 — Identifikasi Masalah & Kesempatan (1:15)

Slide ini menghubungkan masalah, kesempatan, dan solusi yang kami tawarkan. *[Baca per baris, dari kiri ke kanan.]*

- Permintaan konseling lewat chat atau datang langsung **tidak tercatat**. Kesempatannya, pengajuan bisa dilakukan online kapan saja. Solusinya: **modul booking individu dan kelompok** dengan status yang jelas.
- Jadwal konselor **sulit dipantau dan rawan bentrok**. Solusinya: **manajemen slot jadwal konselor** dalam WITA, termasuk jadwal ulang.
- Informed consent masih **kertas dan rawan hilang**. Solusinya: **consent digital dan PDF resmi LMI**, dengan verifikasi keaslian dokumen memakai SHA-256.
- Klien **lupa jadwal**, padahal hampir semua mahasiswa memakai WhatsApp. Solusinya: **notifikasi in-app dan pengingat WhatsApp**.
- Rekap laporan **dikerjakan manual**. Karena data kini tersimpan terstruktur, solusinya: **dashboard dan laporan PDF** untuk Admin dan Kepala LMI.

---

## Slide 8 — Spesifikasi Persyaratan Pengguna (1/2) (1:10)

Berikutnya, kebutuhan tiap pengguna. Ada tiga di slide ini.

**Pengunjung**, tanpa login: bisa melihat beranda, panduan, dan tentang kami; melihat profil dan jadwal konselor; mencoba Mood Tracker; membaca dan mengirim feedback publik; serta mendaftar akun dengan email kampus.

**Klien**, yaitu mahasiswa, dosen, atau staf: login dengan NIM/NIP atau email; mengajukan konseling individu atau kelompok; mengisi dan menandatangani informed consent; mengajukan jadwal ulang atau membatalkan; serta melihat riwayat, notifikasi, dan memberi feedback.

**Konselor**: menambah slot ketersediaan; menerima atau menolak permintaan disertai alasan; memeriksa status consent sebelum sesi; memulai, menyelesaikan, atau menghentikan sesi; serta menulis catatan konseling dan melihat feedback.

---

## Slide 9 — Spesifikasi Persyaratan Pengguna (2/2) (1:00)

Tiga pengguna berikutnya.

**Admin**, pengelola sistem: membuat akun konselor dan Kepala LMI, mengelola periode akademik, menampilkan atau menyembunyikan feedback, memantau sesi dan log aktivitas, mengunduh laporan, serta mengatur motivasi dan logo beranda.

**Kepala LMI**, pimpinan lembaga: melihat ringkasan konseling, laporan per periode akademik, mengunduh laporan PDF, dan melihat feedback per konselor. Yang penting: Kepala LMI **tidak punya akses ke catatan klinis personal** klien.

**Peserta kelompok**, termasuk tamu tanpa akun: menerima undangan consent lewat tautan aman, mengisi identitas, lalu menandatangani consent secara mandiri. Dokumen consent dibuat **terpisah untuk tiap peserta**.

---

## Slide 10 — Spesifikasi Persyaratan Sistem (1:00)

Dari sisi **perangkat lunak dan keras**: server memakai Node.js versi 22 ke atas dengan Express; database memakai Supabase, yaitu PostgreSQL, Auth, dan Storage; klien cukup browser modern yang juga bisa dipasang sebagai PWA; dan untuk WhatsApp kami memakai layanan Fonnte.

Untuk **kebutuhan non-fungsional**, ada empat:
- **Keamanan**: kontrol akses berbasis empat role, Row Level Security di Supabase, enkripsi consent, pembatasan percobaan login, dan kata sandi kuat.
- **Usability**: responsif di desktop dan mobile, berbahasa Indonesia.
- **Keandalan**: pesan WhatsApp lewat antrean outbox dan worker, serta status yang otomatis kedaluwarsa atau terlewat.
- **Integritas data**: validasi data di server dengan Zod, dan transisi status dijaga di database.

---

## Slide 11 — Desain Database (1:00)

*[Tunjuk gambar ERD.]* Ini desain database SiCARE di Supabase.

Pusatnya adalah tabel **profiles**, yang menyimpan semua pengguna beserta role-nya, dilengkapi detail klien dan profil konselor.

Alur utama dimulai dari **availability_slots**, yaitu slot jadwal konselor. Klien membuat **bookings**, beserta **booking_participants** untuk konseling kelompok dan **booking_intakes** untuk data awal. Booking yang disetujui menjadi **counseling_sessions**, dan konselor menulis **session_notes**.

Untuk consent ada **consent_templates**, **informed_consents**, dan **consent_invitations** untuk peserta kelompok, dengan **consent_audit_logs** sebagai jejak audit.

Pendukung lainnya: **notifications**, **whatsapp_outbox**, **feedback**, **academic_periods** untuk laporan per periode, dan **audit_events** untuk log aktivitas.

---

## Slide 12 — Desain Wireframe (0:45)

*[Tunjuk gambar wireframe.]* Sebelum implementasi, kami menyusun wireframe dan prototipe UI.

Prinsip desainnya: tampilan yang tenang dan ramah, dengan warna hijau tua sebagai warna utama, supaya klien merasa aman saat mencari bantuan. Setiap role punya dashboard sendiri dengan menu yang sesuai kebutuhannya, dan semua halaman dirancang responsif, dari desktop sampai ponsel.

Apa yang Bapak dan Ibu lihat di wireframe ini akan muncul dalam bentuk nyata saat demo nanti.

---

## Slide 13 — Arsitektur Sistem (1:00)

*[Tunjuk diagram dari kiri ke kanan.]* SiCARE terdiri dari empat lapisan.

1. **Klien**: pengguna membuka SiCARE di browser, desktop atau mobile, atau memasangnya sebagai PWA.
2. **Frontend**: dibangun dengan React 19, TypeScript, Vite, Tailwind, React Router, dan Zustand. Frontend memanggil REST API melalui HTTPS dengan access token JWT.
3. **Backend**: Node.js dengan Express, di alamat `/api/v1`. Di sini setiap permintaan divalidasi role dan datanya dengan Zod. Backend juga membuat PDF consent dengan pdf-lib dan mengirim WhatsApp lewat Fonnte.
4. **Database**: Supabase Cloud, yaitu PostgreSQL, Auth, dan Storage, dengan Row Level Security.

Intinya, pengecekan hak akses tidak hanya di tampilan, tetapi juga **di backend dan di database**.

Selanjutnya, mari kita lihat aplikasinya secara langsung.

---

## Slide 14 — Demonstrasi (5:00)

*[Pindah dari slide ke browser. Gunakan skenario di bawah. Kolom waktu adalah batas akhir tiap bagian.]*

| Waktu | Aksi | Narasi singkat |
|---|---|---|
| 0:00–0:30 | Buka **beranda publik** (desktop). Gulir sekilas, lalu buka **Mood Tracker** dan isi cepat. | "Ini beranda SiCARE yang bisa diakses siapa saja. Pengunjung bisa melihat panduan, profil konselor, dan mencoba Mood Tracker tanpa login. Hasilnya tidak disimpan dan bukan diagnosis." |
| 0:30–1:30 | **Login sebagai Klien** → menu **Permintaan** → ajukan konseling individu: pilih konselor dan slot jadwal, isi data awal, kirim. | "Sekarang sebagai klien. Klien memilih konselor dan slot yang tersedia, lalu mengirim permintaan. Statusnya langsung tercatat sebagai menunggu konfirmasi." |
| 1:30–2:15 | **Login sebagai Konselor** (jendela lain) → **Permintaan** → terima permintaan tadi. Tunjukkan sekilas menu **Jadwal**. | "Konselor melihat permintaan masuk dan bisa menerima atau menolak dengan alasan. Di menu Jadwal, konselor mengatur slot ketersediaannya." |
| 2:15–3:15 | Kembali ke **Klien** → tunjukkan notifikasi → isi dan **tanda tangani informed consent** → tunjukkan PDF yang terbentuk. | "Klien mendapat notifikasi, lalu mengisi dan menandatangani informed consent secara digital. Sistem membuat PDF resmi LMI yang bisa diverifikasi keasliannya." |
| 3:15–3:55 | Kembali ke **Konselor** → status consent sudah lengkap → **mulai sesi**, **selesaikan sesi**, tulis **catatan konseling**. | "Konselor hanya bisa memulai sesi setelah consent lengkap. Setelah sesi selesai, konselor menulis catatan konseling yang hanya bisa diakses olehnya." |
| 3:55–4:35 | **Login sebagai Admin** → **Konseling** (pemantauan) → **Laporan** → unduh PDF. Lalu sekilas **Kepala LMI** → **Laporan** per periode. | "Admin memantau semua sesi dan log aktivitas, lalu mengunduh laporan. Kepala LMI melihat laporan per periode akademik, tanpa akses ke catatan klinis." |
| 4:35–5:00 | Tampilkan **tampilan mobile** (HP atau mode responsif browser). | "Semua fitur ini juga nyaman dipakai di ponsel dan bisa dipasang sebagai aplikasi PWA. Sekian demonstrasi dari kami." |

**Persiapan sebelum demo (wajib):**
- Siapkan akun Klien, Konselor, Admin, dan Kepala LMI yang **sudah login** di jendela/profil browser terpisah, agar tidak membuang waktu mengetik kata sandi di depan penguji.
- Pastikan konselor sudah punya **slot jadwal pada hari kerja** (bukan akhir pekan), dan ada data periode akademik serta beberapa sesi selesai, supaya laporan tidak kosong.
- Uji coba seluruh alur minimal sekali sehari sebelumnya dengan stopwatch.
- Siapkan **video rekaman demo** sebagai cadangan jika internet atau server bermasalah.
- Tunjukkan pengiriman WhatsApp hanya jika sudah diuji berhasil di lingkungan demo. Jika belum, cukup sebutkan bahwa notifikasi masuk ke antrean outbox WhatsApp.
- Jika waktu mepet, lewati bagian Kepala LMI dan tampilan mobile terlebih dahulu.

---

## Slide 15 — Tahap Pengujian (1:00)

*[Kembali ke slide.]* Kami melakukan pengujian dalam tiga tahap.

**Pertama, pengujian unit dan integrasi.** Ada **380 tes otomatis** untuk backend dan frontend, dijalankan dengan `node --test`, ditambah pemeriksaan sintaks, ESLint, dan build produksi frontend.

**Kedua, black-box testing.** Ada **45 kasus uji** dalam 10 skenario, A sampai J, mencakup Admin, Kepala LMI, Konselor, Klien, peserta kelompok, notifikasi, WhatsApp, dan keamanan.

**Ketiga, User Acceptance Test.** Kami menyiapkan kuesioner Ya/Tidak sebanyak **33 butir**: 10 untuk Admin, 15 untuk Konselor, dan 8 untuk Kepala LMI, disertai kolom saran. *[Jika hasil UAT sudah ada: "Hasilnya, …% butir dijawab Ya."]*

> Catatan untuk pembicara: menurut catatan `npm test` terakhir, dari 380 tes ada 379 lulus dan 1 gagal (tes baseline `heroMotivations`). Jika penguji bertanya, jawab dengan jujur. Lebih baik lagi, perbaiki atau jalankan ulang sebelum hari presentasi lalu perbarui angkanya.

---

## Slide 16 — Kesimpulan & Saran (1:00)

Sebagai **kesimpulan**:
1. SiCARE berhasil dibangun dengan metode Waterfall sebagai aplikasi web layanan konseling LMI.
2. Alur permintaan, penjadwalan, sesi, dan pelaporan kini terdigitalisasi untuk empat role.
3. Informed consent digital, dengan tanda tangan dan PDF, mendukung konseling individu maupun kelompok.
4. Akses data dibatasi per role dan diperiksa di backend serta di database.

Untuk **saran** pengembangan berikutnya: deploy ke server staging dan produksi; integrasi SSO atau akun kampus; notifikasi realtime dan push notification di PWA; UAT yang lebih luas bersama pengguna nyata; serta pengembangan fitur sesuai SOP resmi LMI.

---

## Slide 17 — Terima Kasih (0:20)

Demikian presentasi dari kami tentang SiCARE. Terima kasih atas perhatian Bapak, Ibu, dan teman-teman sekalian.

Kami persilakan jika ada pertanyaan, saran, atau masukan. Kami siap mendengarkan.

---

## Tips menjaga waktu

- Tetapkan satu anggota sebagai **penjaga waktu** dengan isyarat di menit 5:30 (masuk Metodologi), 12:40 (masuk Demo), dan 17:40 (demo selesai).
- Jika terlambat sebelum demo, persingkat slide 8–9 dengan hanya menyebut 2–3 fitur utama tiap role. Detail lengkapnya sudah ada di slide.
- Jangan membaca slide kata per kata. Naskah ini adalah panduan; ucapkan dengan bahasa sendiri.
