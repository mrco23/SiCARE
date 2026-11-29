# SiCARE

SiCARE adalah aplikasi layanan konseling berbasis web untuk LMI Unika De La Salle Manado. Aplikasi ini menggantikan proses permintaan konseling, penjadwalan, informed consent, dan pelaporan yang sebelumnya manual, dalam satu sistem dengan area publik serta role **Klien**, **Konselor**, **Admin**, dan **Kepala LMI**. Frontend dibangun dengan React, API backend dengan Express, dan Supabase menyediakan autentikasi serta database PostgreSQL.

> **Status proyek:** integrasi API dilanjutkan bertahap. Lihat [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) untuk status aktual, hasil pengujian, dan migrasi yang belum diterapkan.

## Fitur Utama

- Permintaan konseling individu dan kelompok, termasuk konfirmasi, jadwal ulang, pembatalan, dan status kedaluwarsa otomatis.
- Pengelolaan jadwal konselor sesuai aturan operasional (zona waktu WITA).
- Informed consent digital dengan tanda tangan, pembangkitan PDF resmi, dan undangan consent untuk anggota kelompok.
- Notifikasi dan pengingat WhatsApp melalui Fonnte (outbox, worker, dan scheduler).
- Riwayat sesi, catatan konseling yang dikunci, dan Mood Tracker untuk klien.
- Panel Admin: akun, periode akademik, feedback, aktivitas, laporan, dan pengaturan tampilan.
- Dashboard dan laporan untuk Kepala LMI.
- Halaman publik, feedback publik, dan dukungan PWA.

## Prasyarat

- Node.js v22+ dan npm (backend menyatakan `node >=22`).
- Project Supabase (Auth + PostgreSQL 15+) untuk lingkungan pengembangan.
- Supabase CLI (opsional) untuk mengelola migrasi di `supabase/migrations/`.
- Akun Fonnte (opsional) bila ingin menguji pengiriman WhatsApp.

## Instalasi

1. Clone repository ini:

   ```bash
   git clone https://github.com/mrco23/SiCARE.git
   cd SiCARE
   ```

2. Pasang dependency backend dan frontend:

   ```bash
   cd be && npm ci
   cd ../fe && npm ci
   ```

3. Salin file environment contoh, lalu isi nilainya:

   ```bash
   cp be/.env.example be/.env
   cp fe/.env.example fe/.env
   ```

   - `be/.env`: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CONSENT_ENCRYPTION_KEY`, `APP_BASE_URL`, dan variabel Fonnte/WhatsApp bila diperlukan.
   - `fe/.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, dan `VITE_API_BASE_URL` (harus menyertakan `/api/v1`, misalnya `http://localhost:3000/api/v1`; gunakan `localhost`, bukan `127.0.0.1`, agar cookie sesi tamu consent satu situs dengan FE di `localhost:5173`).
   - Samakan `APP_ENV` (backend) dan `VITE_APP_ENV` (frontend).

   > Secret/service-role key hanya boleh berada di environment backend. Jangan pernah memasukkannya ke variabel `VITE_*` dan jangan commit file `.env`.

4. Terapkan migrasi database ke project Supabase pengembangan (lihat [`supabase/README.md`](supabase/README.md)). Periksa project reference dan riwayat migrasi sebelum menjalankan migrasi remote.

## Menjalankan Aplikasi

Backend (dari folder `be/`, default di `http://127.0.0.1:3000`):

```bash
npm run dev
```

Frontend (dari folder `fe/`):

```bash
npm run dev
```

Worker dan scheduler WhatsApp (opsional, dari folder `be/`):

```bash
npm run whatsapp:worker
npm run whatsapp:scheduler
```

Pengiriman WhatsApp tetap nonaktif selama `WHATSAPP_SEND_ENABLED=false`.

## Pengujian

Backend (`be/`):

```bash
npm run check
npm test
```

Frontend (`fe/`):

```bash
npm run lint
npm run build
```

## Struktur Repository

- `fe/`: frontend React 19, TypeScript, Vite, Tailwind CSS 4, React Router, dan Zustand.
- `be/`: API Express dengan prefix `/api/v1`, worker WhatsApp, dan tes backend.
- `supabase/migrations/`: migrasi SQL bernomor timestamp.
- `docs/`: dokumentasi proyek, status, roadmap, matriks endpoint, dan cakupan SOP.

## Dokumentasi

- [`AGENTS.md`](AGENTS.md): aturan tetap untuk AI coding agent.
- [`docs/README.md`](docs/README.md): indeks dokumentasi.
- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md): status progres terkini.
- [`docs/ROADMAP.md`](docs/ROADMAP.md): tahapan pengerjaan.
- [`docs/integration/API_ENDPOINT_MATRIX.md`](docs/integration/API_ENDPOINT_MATRIX.md): pemetaan endpoint API.
