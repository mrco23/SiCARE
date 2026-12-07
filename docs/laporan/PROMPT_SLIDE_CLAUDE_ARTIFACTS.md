Buatkan saya **presentasi slide interaktif berbentuk satu artifact HTML** (HTML + CSS + JavaScript murni dalam satu file, tanpa framework) untuk proyek **SiCARE**. Bahasa seluruh slide: **Bahasa Indonesia**. Presentasi ini akan saya pakai langsung untuk presentasi tugas proyek di depan dosen, jadi harus terlihat modern, bold, rapi, dan konsisten dengan tema website SiCARE.

## 1. Tentang SiCARE

SiCARE (Digital Counseling Information System) adalah aplikasi web layanan konseling untuk **Lembaga Misi & Identitas (LMI) Universitas Katolik De La Salle Manado**. Aplikasi ini menggantikan proses permintaan konseling, penjadwalan, informed consent, dan pelaporan yang sebelumnya manual. Ada area publik dan 4 role: **Klien, Konselor, Admin, Kepala LMI**. Stack: React 19 + TypeScript + Vite + Tailwind CSS 4 + React Router + Zustand (frontend), Node.js + Express REST API `/api/v1` + Zod + pdf-lib (backend), Supabase (PostgreSQL, Auth, Storage), notifikasi WhatsApp lewat Fonnte. Slogan di website: *"Kamu tidak harus menghadapi semuanya sendirian."*

## 2. Fungsi deck (wajib)

- Kanvas slide **16:9 tetap (1280 × 720)** yang di-scale otomatis agar pas di layar mana pun (letterbox), konten tidak pernah meluber.
- Navigasi: tombol **← / →**, **Space/PageDown** maju, **Home/End**, klik tombol panah di pojok kanan bawah, dan swipe di layar sentuh.
- Tombol **F** untuk fullscreen. Progress bar tipis di bawah dan nomor slide `03 / 17`.
- **Transisi antar slide yang halus dan modern**: slide lama memudar + bergeser sedikit, slide baru masuk dengan fade + slide-up; lalu elemen di dalam slide muncul **berurutan (stagger)** ±80 ms per elemen (judul → kartu → gambar). Durasi 500–700 ms, easing `cubic-bezier(.22,1,.36,1)`. Maskot punya animasi "melayang" pelan (naik-turun 6 px, 3 detik, loop). Hormati `prefers-reduced-motion`.
- **Slot gambar yang bisa saya isi sendiri**: setiap gambar (logo, maskot, screenshot, foto) adalah slot dengan `data-slot="nama-slot"`. Kalau belum diisi, tampilkan placeholder bergaris putus-putus dengan nama slotnya. Saya bisa **klik slot atau drag-and-drop file gambar** ke slot itu untuk mengisinya (pakai FileReader → object URL). Gambar dengan nama slot yang sama di slide lain otomatis ikut terisi. Sediakan juga panel kecil (tombol **"🖼 Aset"** di pojok, bisa ditutup) yang menampilkan semua slot sekaligus supaya saya bisa mengunggah semua aset dari satu tempat. Jangan pernah mengarang gambar orang atau foto stok.
- Tombol **P** atau `@media print` agar bisa dicetak / Save as PDF: satu slide per halaman, landscape, tanpa animasi.

## 3. Tema visual (ikuti persis)

Warna dari design token website:

| Token | Hex | Kegunaan |
|---|---|---|
| primary | `#064E3B` | warna utama, judul, kartu gelap |
| primary-dark | `#043D2E` | latar slide gelap |
| primary-light | `#0A7A5C` | variasi kartu gelap |
| brand-accent | `#2A8F5A` | eyebrow, ikon |
| secondary | `#DFF5E8` | latar ikon, pita kartu terang |
| surface | `#F3FDF7` / tint `#F7FCF9` | latar slide terang |
| gold | `#C9A54A` | aksen garis/angka |
| gold-bright | `#F4B73E` | aksen kuat: "CARE", angka besar, badge |
| navy (warna maskot) | `#183A80` | jarang, hanya aksen kecil |
| text | `#1A1A1A`, muted `#6B7280` | teks |

- Font: judul **Montserrat** (700–800), isi **Inter** (400–600); fallback `system-ui, sans-serif` bila font eksternal tidak termuat.
- Gaya: **bold & modern**. Judul slide besar (± 44–52 px) rata kiri, di atasnya **eyebrow** kecil huruf kapital berspasi lebar, mis. `02 · PENDAHULUAN`, warna brand-accent (atau gold-bright di slide gelap). Kartu sudut membulat (radius 20 px), bayangan lembut hijau, ikon di dalam lingkaran berwarna. Pola selang-seling: **slide terang** (latar surface + cahaya mint lembut di pojok kanan atas) dan **slide gelap** (gradasi `#043D2E → #065E47` dengan cahaya hijau kanan atas dan cahaya emas tipis kiri bawah).
- **Jangan** pakai garis aksen di bawah judul atau garis/strip warna di tepi kartu. Teks isi rata kiri. Ukuran teks isi minimal 18 px di kanvas 1280 × 720.
- Footer kecil di slide konten: slot `logo-sicare` mini + "SiCARE · Layanan Konseling LMI Unika De La Salle Manado" (kiri) dan nomor slide (kanan).
- Ikon: gambar sendiri sebagai **inline SVG bergaya Lucide** (stroke 2, sudut membulat).
- Logo teknologi (slide Arsitektur): **jangan memuat dari CDN**. Buat badge: kotak kecil membulat berisi singkatan/monogram dengan warna brand teknologi tersebut (React `#149ECA`, TypeScript `#3178C6`, Vite `#646CFF`, Tailwind `#06B6D4`, React Router `#CA4245`, Zustand `#433E38`, Node.js `#5FA04E`, Express `#000000`, JavaScript `#F7DF1E` dengan teks hitam, Zod `#3E67B1`, pdf-lib `#B91C1C`, WhatsApp `#25D366`, Supabase `#3ECF8E`, PostgreSQL `#4169E1`) + nama di bawahnya. Kalau tidak ada logo, saya bisa mengunggahnya lewat slot.

## 4. Maskot

Maskot SiCARE: karakter **trisula Psi (simbol psikologi)** berwarna navy `#183A80` dengan garis emas `#F4B73E`. Kepala berbentuk cawan, dua "sayap" trisula melengkung ke atas, badan berupa **pilinan DNA emas-hijau dengan anak tangga ungu**, sarung tangan putih, sepatu navy, dan **bintang emas berisi buku** di atas kepala. Pipi merah muda, mata besar.

Saya punya 7 pose sebagai PNG transparan. Buat slot dengan nama berikut: `maskot-wave` (melambai), `maskot-thinking` (berpikir, jari di dagu), `maskot-ceria` (gembira, ada kilau), `maskot-tenang` (mata terpejam, senyum), `maskot-tegang` (cemas, keringat), `maskot-lelah` (mengantuk), `maskot-seimbang` (kedua tangan terentang). Di slide gelap, taruh lingkaran putih transparan (opacity ±0.14) di belakang maskot agar kontras. Maskot selalu diberi animasi melayang.

## 5. Isi slide (17 slide, ikuti urutan & teks ini)

**1. Pembukaan (gelap, foto)**
- Latar: slot `foto-konseling-individu` full-bleed dengan overlay gradasi hijau gelap (kiri ±97 % → kanan ±55 %).
- Kiri atas: slot `logo-sicare` dalam lingkaran putih + slot `logo-kampus`, teks "Universitas Katolik De La Salle Manado" (bold) / "Lembaga Misi & Identitas (LMI)".
- Pill kecil: titik hijau + "LAYANAN KONSELING LMI".
- Judul raksasa ±120 px: "Si" putih + "CARE" gold-bright. Di bawahnya "Digital Counseling Information System" (bold), lalu "Kamu tidak harus menghadapi semuanya sendirian. Aman, rahasia, dan didampingi konselor profesional."
- Tiga chip putih berikon: "Rahasia", "Profesional", "Online".
- Kanan: mockup jendela browser berisi slot `screenshot-desktop` (bayangan tebal), dan **maskot `maskot-wave` besar** berdiri menimpa sudut kiri bawah mockup, dengan balon kata putih: "**Halo! Aku maskot SiCARE.**" / "Trisula Psi berbadan DNA Lasallian".

**2. Perkenalan Tim (terang)** · eyebrow `01 · INTRODUCTION`
- Maskot `maskot-ceria` kecil di pojok kanan atas.
- 5 kartu sejajar: foto bulat (slot `foto-anggota-1` s/d `foto-anggota-5`, default ikon orang), badge ikon peran, "Nama Anggota", "NIM", dan pill peran: **Project Manager** (kartu ini gelap/primary dengan pill gold, ditonjolkan), **Programmer**, **Programmer**, **System Analyst**, **Designer**. Teks nama & NIM bisa diedit langsung (`contenteditable`).

**3. Latar Belakang (terang)** · `02 · PENDAHULUAN`
- Kiri, 3 baris ikon + judul + deskripsi:
  1. **Proses layanan masih manual** — Permintaan konseling, penjadwalan, informed consent, dan pelaporan di LMI dikelola manual sehingga sulit dilacak.
  2. **Jadwal & status sulit dipantau** — Belum ada satu tempat untuk melihat ketersediaan, konfirmasi, jadwal ulang, atau pembatalan.
  3. **Data konseling bersifat rahasia** — Persetujuan, tanda tangan, dan catatan konseling butuh penyimpanan aman sesuai peran.
- Kanan: slot `foto-konseling-individu` sebagai kartu foto membulat, `maskot-tegang` menimpa sudut kiri bawah foto, dan kotak hijau gelap: "Dibutuhkan sistem terpadu yang aman & mudah diakses".

**4. Rumusan Masalah (gelap)** · `03 · PENDAHULUAN`
- Grid 2×2 kartu kaca (putih transparan, border tipis), angka besar gold `01–04`:
  1. Bagaimana mendigitalkan alur permintaan, penjadwalan, dan pelaksanaan konseling di LMI?
  2. Bagaimana menyediakan informed consent digital (tanda tangan & PDF) untuk konseling individu dan kelompok?
  3. Bagaimana menjaga kerahasiaan data konseling dengan akses sesuai peran pengguna?
  4. Bagaimana menyajikan pemantauan dan laporan layanan bagi Admin dan Kepala LMI?
- Kanan: `maskot-thinking` besar di lingkaran cahaya, tanda "?" emas di dekatnya.

**5. Ruang Lingkup & Batasan Masalah (terang)** · `04 · PENDAHULUAN`
- Tiga kolom: kartu terang **Ruang Lingkup** | `maskot-seimbang` di tengah | kartu gelap **Batasan Masalah**.
- Ruang Lingkup: Area publik + 4 role pengguna · Booking konseling individu & kelompok · Jadwal konselor, sesi & riwayat · Consent digital: tanda tangan & PDF · Notifikasi in-app & WhatsApp · Feedback, Mood Tracker & laporan.
- Batasan: Khusus sivitas Unika De La Salle Manado (email kampus) · Aplikasi web responsif (PWA) · Zona waktu WITA; akhir pekan tidak dibuka · Mood Tracker: tanpa login, tanpa disimpan, bukan diagnosis · Akun konselor & Kepala LMI dibuat Admin.

**6. Metodologi Waterfall (terang)** · `05 · METODOLOGI`
- 5 pill tahap **menurun seperti air terjun** (tiap tahap lebih ke kanan & lebih ke bawah), dihubungkan panah siku emas, warna pill makin muda dari hijau gelap ke hijau terang. Di bawah tiap pill: nomor besar emas + deskripsi.
  1. **Analisis Kebutuhan** — Studi alur layanan LMI, identifikasi 4 role pengguna dan aturan SOP.
  2. **Desain Sistem** — FDD, DFD, ERD, kamus data, wireframe dan prototipe UI.
  3. **Implementasi** — Frontend React + TypeScript, API Express, database Supabase.
  4. **Pengujian** — Tes otomatis, black-box per skenario, dan UAT per role.
  5. **Deployment & Pemeliharaan** — Rilis aplikasi web (PWA), perbaikan defect dan dokumentasi.
- Animasi: tahap muncul satu per satu mengikuti alur, panah "mengalir".
- `maskot-tenang` di ruang kosong kiri bawah.

**7. Identifikasi Masalah & Kesempatan (terang)** · `06 · ANALISIS`
- Tabel 3 kolom; header: **Masalah** (hijau gelap), **Kesempatan** (hijau terang), **Solusi** (gold-bright, teks hijau gelap). Kolom Solusi tebal dengan latar mint. Baris belang lembut.

| Masalah | Kesempatan | Solusi |
|---|---|---|
| Permintaan konseling lewat chat atau datang langsung, tidak tercatat | Pengajuan online kapan saja dari perangkat apa pun | Modul booking individu & kelompok dengan status yang jelas |
| Jadwal konselor sulit dipantau dan rawan bentrok | Kalender ketersediaan terpusat | Manajemen slot jadwal konselor (WITA) dan jadwal ulang |
| Informed consent berbentuk kertas, rawan hilang | Tanda tangan digital dan arsip terenkripsi | Consent digital + PDF resmi LMI dengan verifikasi SHA-256 |
| Klien lupa jadwal sesi | WhatsApp dipakai hampir semua mahasiswa | Notifikasi in-app & pengingat WhatsApp otomatis |
| Rekap laporan layanan dikerjakan manual | Data layanan tersimpan terstruktur | Dashboard & laporan PDF untuk Admin dan Kepala LMI |

**8. Spesifikasi Persyaratan Pengguna (1/2) (terang)** · `07 · KEBUTUHAN PENGGUNA`
- 3 kartu; kepala kartu berwarna (kartu tengah gold, lainnya hijau gelap) berisi ikon + nama role + sub-judul, lalu daftar poin:
  - **Pengunjung** (Publik, tanpa login): Melihat beranda, panduan, dan tentang kami · Melihat profil & jadwal konselor · Mencoba Mood Tracker tanpa login · Membaca dan mengirim feedback publik · Mendaftar akun dengan email kampus.
  - **Klien** (Mahasiswa / dosen / staf): Login dengan NIM/NIP atau email · Mengajukan konseling individu atau kelompok · Mengisi & menandatangani informed consent · Mengajukan jadwal ulang atau membatalkan · Melihat riwayat, notifikasi, dan memberi feedback.
  - **Konselor** (Psikolog / konselor LMI): Menambah slot jadwal ketersediaan · Menerima / menolak permintaan dengan alasan · Memeriksa status consent sebelum sesi · Memulai, menyelesaikan, atau menghentikan sesi · Menulis catatan konseling & melihat feedback.

**9. Spesifikasi Persyaratan Pengguna (2/2) (terang)** · `07 · KEBUTUHAN PENGGUNA`
  - **Admin** (Pengelola sistem): Membuat akun Konselor & Kepala LMI · Mengelola periode akademik · Menampilkan / menyembunyikan feedback · Memantau sesi konseling & log aktivitas · Mengunduh laporan, mengatur motivasi & logo.
  - **Kepala LMI** (Pimpinan lembaga): Melihat ringkasan konseling di beranda · Melihat laporan per periode akademik · Mengunduh laporan dalam format PDF · Melihat feedback klien per konselor · Tanpa akses ke catatan klinis personal.
  - **Peserta Kelompok** (Anggota & tamu tanpa akun): Menerima undangan consent via tautan aman · Mengisi identitas peserta · Menandatangani consent secara mandiri · Dokumen consent terpisah per peserta.

**10. Spesifikasi Persyaratan Sistem (terang)** · `08 · KEBUTUHAN SISTEM`
- Kiri, kartu **Perangkat Lunak & Keras** (4 baris ikon): **Server** — Node.js ≥ 22 dengan Express (API /api/v1) · **Database** — Supabase: PostgreSQL 15+, Auth, Storage · **Klien** — Browser modern (Chrome, Edge, Firefox, Safari), bisa dipasang sebagai PWA · **Perangkat & layanan** — Laptop/HP berinternet; WhatsApp API Fonnte.
- Kanan, judul **Kebutuhan Non-Fungsional** + grid 2×2 (dua kartu gelap diagonal, dua terang): **Keamanan** — RBAC 4 role, RLS Supabase, enkripsi consent, rate limit login, kata sandi kuat · **Usability** — Responsif desktop & mobile, berbahasa Indonesia, PWA · **Keandalan** — Outbox WhatsApp + worker, status otomatis kedaluwarsa & terlewat · **Integritas Data** — Validasi Zod di server, transisi status dijaga di database.

**11. Desain Database (terang)** · `09 · DESAIN SISTEM`
- **Kosong**: hanya satu area besar slot `desain-database` (placeholder garis putus-putus, ikon database, teks "Area gambar desain database (Supabase)"). Gambar yang diunggah tampil `object-fit: contain`.

**12. Desain Wireframe (terang)** · `10 · DESAIN SISTEM`
- **Kosong**: satu area besar slot `desain-wireframe` ("Area gambar wireframe"), perilaku sama.

**13. Arsitektur Sistem (terang, foto blur)** · `11 · DESAIN SISTEM`

Gaya **diagram ilustrasi** (bukan kartu): ikon besar bergambar, alur kiri → kanan, label teks langsung di atas latar. Judul tetap mengikuti gaya slide lain (eyebrow + "Arsitektur Sistem" rata kiri).

- **Latar**: slot `foto-kampus` (foto gedung kampus) full-bleed, **blur kuat (±14 px)** dengan overlay putih ±70 % sehingga terlihat terang dan samar. Bila slot kosong, pakai gradasi surface `#F3FDF7 → #DFF5E8` dengan cahaya mint.
- **Kolom 1 — Pengguna** (kiri, vertikal, 3 aktor): ilustrasi avatar flat berwarna (gambar sendiri sebagai inline SVG, gaya ikon datar dengan outline gelap tipis) + label tebal di bawahnya:
  1. **Admin & Kepala LMI**: avatar orang berjas dengan **roda gigi biru** di pojok kanan bawah.
  2. **Konselor**: avatar orang dengan ikon gelembung chat / hati.
  3. **Klien & Publik**: lingkaran putih besar berisi ikon **kelompok orang + gelembung percakapan** (biru).
  Dari tiap aktor keluar **garis konektor putih/abu siku-siku dengan sudut membulat** yang menyatu lalu masuk ke sisi kiri Frontend dengan ujung panah.
- **Kolom 2 — Frontend**: ilustrasi **monitor desktop** (bingkai hitam tebal, kaki & alas monitor, layar putih dengan pantulan kaca diagonal samar). Di dalam layar: logo **React** (atom: 3 elips + titik tengah, `#149ECA`) + tulisan "React", dan logo **Tailwind CSS** (dua gelombang `#06B6D4`) + tulisan "tailwindcss". Baris kecil di bawah layar: badge mini **TypeScript**, **Vite**, **Zustand**. Label tebal di bawah monitor: **Frontend**.
- **Panah Frontend ↔ Backend**: dua garis paralel horizontal: atas **→ "Request"** (frontend ke backend), bawah **← "Response"** (backend ke frontend). Label di atas/bawah garis, teks ±26 px.
- **Kolom 3 — Backend**: ilustrasi **rak server 3 unit** bertumpuk (unit biru `#2B5C8A` dengan outline gelap, tiap unit berisi 2 lampu bulat hijau `#5EE07A`, satu slot panjang membulat, dan titik-titik ventilasi). Di atas rak: kotak putih berisi logo **Express** (lingkaran "ex" + wordmark "express" huruf tipis, ditulis sebagai SVG/teks, bukan dari CDN). Label tebal di bawah: **Backend**, sub-teks kecil "Node.js · REST API /api/v1".
- **Panah Backend ↔ Database**: atas **→ "CRUD"**, bawah **← "GET"**.
- **Kolom 4 — Database**: ilustrasi **tumpukan 3 silinder database** (navy `#1F2A4D`, tiap silinder berisi 3 lampu merah/oranye/hijau dan bar hijau). Di tengah tumpukan, menimpa: kotak putih berisi logo **Supabase** (petir hijau `#3ECF8E`) + wordmark "supabase". Label tebal di bawah: **Database**, sub-teks kecil "PostgreSQL · Auth · Storage".
- **Kanan bawah**: teks "Bahasa pemrograman:" diikuti dua kotak logo persegi besar: **JS** (kuning `#F7DF1E`, teks hitam tebal kanan bawah) dan **TS** (biru `#3178C6`, teks putih).
- Semua logo teknologi digambar sendiri sebagai inline SVG sederhana (tidak memuat dari CDN). Label kolom pakai Montserrat 800 ±32 px, warna `#1A1A1A`, dengan bayangan teks putih tipis agar terbaca di atas foto blur.
- **Animasi saat slide tampil**: aktor muncul berurutan dari kiri, garis konektor "tergambar" (stroke-dashoffset), lalu Frontend → Backend → Database muncul berurutan (scale 0.9 → 1). Setelah itu, **titik data kecil emas mengalir terus** di sepanjang garis Request/CRUD (ke kanan) dan Response/GET (ke kiri). Lampu hijau rak server berkedip pelan bergantian.

**14. Demonstrasi (gelap, foto)** · `12 · IMPLEMENTASI`
- Latar: slot `foto-konseling-kelompok` diblur kuat + overlay hijau gelap ±86 %.
- Kiri: mockup browser berisi slot `screenshot-desktop` + label emas "Tampilan Desktop · Beranda". Tengah: mockup ponsel (bezel gelap, dynamic island) berisi slot `screenshot-mobile` + label "Tampilan Mobile". Kanan: `maskot-wave` dengan balon kata "Yuk, lihat live demo!".

**15. Tahap Pengujian (terang)** · `13 · PENGUJIAN`
- Kiri: 3 kartu statistik dengan angka besar yang **menghitung naik (count-up)** saat slide tampil: **380** tes otomatis backend & frontend (kartu gelap, angka gold) · **45** kasus uji skenario per role · **33** butir kuesioner UAT.
- Kanan: 3 kartu tahap:
  1. **Pengujian Unit & Integrasi** — Tes otomatis dengan node --test, pemeriksaan sintaks, ESLint, dan build produksi frontend.
  2. **Black-Box Testing** — 45 kasus uji dalam 10 skenario (A–J): Admin, Kepala LMI, Konselor, Klien, peserta kelompok, notifikasi, WhatsApp, keamanan.
  3. **User Acceptance Test (UAT)** — Kuesioner Ya/Tidak per tipe pengguna: Admin 10 butir, Konselor 15 butir, Kepala LMI 8 butir, disertai saran.

**16. Kesimpulan & Saran (terang)** · `14 · PENUTUP`
- `maskot-ceria` kecil kanan atas.
- Kiri, kartu **Kesimpulan** (poin bertanda centang): SiCARE berhasil dibangun dengan metode Waterfall sebagai aplikasi web layanan konseling LMI · Alur permintaan, penjadwalan, sesi, dan pelaporan kini terdigitalisasi untuk 4 role · Informed consent digital dengan tanda tangan & PDF mendukung konseling individu dan kelompok · Akses data dibatasi per role dan diperiksa di backend serta database.
- Kanan, kartu gelap **Saran**: Deploy ke server staging & produksi · Integrasi SSO / akun kampus · Notifikasi realtime & push di PWA · UAT lebih luas bersama pengguna nyata · Pengembangan fitur sesuai SOP resmi LMI.

**17. Terima Kasih (gelap, foto)**
- Latar: slot `foto-konseling-kelompok` dengan overlay gradasi hijau gelap dari kiri.
- Kiri: "Terima" (putih) / "Kasih" (gold-bright) raksasa ±110 px, lalu "Ada pertanyaan? Silakan, kami siap mendengarkan.", lalu logo SiCARE + logo kampus + "SiCARE · LMI Unika De La Salle Manado".
- Kanan: `maskot-wave` besar di lingkaran cahaya + balon kata "Sampai jumpa!". Tambahkan efek confetti kecil hijau-emas sekali saat slide ini muncul.

## 6. Kualitas

- Cek setiap slide di kanvas 1280 × 720: tidak ada teks terpotong, tumpang tindih, atau terlalu dekat tepi (margin minimal 48 px).
- Posisi dan ukuran judul sama di semua slide konten.
- Semua teks di atas tetap persis (boleh memperbaiki tipografi, jangan mengubah isi atau menambah klaim/angka baru).
- Simpan gambar yang saya unggah ke **IndexedDB** agar tidak hilang saat halaman dimuat ulang; kalau IndexedDB tidak tersedia di lingkungan artifact, cukup simpan di memori sesi tanpa error. Sediakan tombol "Reset aset" di panel Aset.
