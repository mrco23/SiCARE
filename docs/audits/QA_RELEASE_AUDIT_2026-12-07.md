# Audit QA Kesiapan Rilis SiCARE (7 Desember 2026)

**Lingkup:** seluruh repository pada branch `development` (working tree, termasuk perubahan belum di-commit). Audit statis kode + pemeriksaan otomatis lokal. Tidak ada akses ke environment Vercel/Supabase production; tidak ada query atau mutasi remote.
**Pembaruan pasca-audit (2026-12-07):** QA-01, QA-04, QA-05, QA-08, QA-09, QA-12, QA-14, dan QA-15 sudah diperbaiki di kode (lihat baris temuan dan lampiran); QA-16 diterima sebagai risiko dengan mitigasi. Sisa QA-01 adalah konfirmasi env backend di Vercel; migrasi QA-15 belum diterapkan ke database. Keputusan tetap **NO-GO** sampai item wajib lain selesai.
**Konteks:** aplikasi layanan konseling LMI Unika De La Salle Manado. React 19 + Vite (FE, Vercel), Express 5 (BE, Vercel region `sin1`), Supabase Auth + PostgreSQL. Empat role (Klien, Konselor, Admin, Kepala LMI) + tamu (anggota kelompok). Memproses data pribadi spesifik (data kesehatan): jawaban intake termasuk pertanyaan keinginan bunuh diri, catatan konseling, informed consent bertanda tangan.

## 1. Ringkasan eksekutif

Fondasi keamanan SiCARE kuat untuk aplikasi seukuran ini: semua route memakai `authenticate` + `allowRoles`, kepemilikan record diperiksa di query dan di RPC database, RLS aktif di semua tabel, secret Supabase tidak bocor ke frontend, tidak ada sink XSS atau injeksi filter PostgREST, dan backend lulus 424 dari 425 test non-todo. Namun aplikasi **belum siap rilis production dengan data klien nyata**: kontrol keamanan penting bergantung pada `NODE_ENV=production` dengan default `development` (terbukti: token tamu yang ditandatangani kunci dev yang tertulis di source diterima), kepatuhan dasar UU PDP untuk data kesehatan belum ada (tanpa pemberitahuan privasi/persetujuan pemrosesan, retensi, dan prosedur hak subjek data), dan dokumen status sendiri mencatat migrasi serta backend ter-deploy yang tidak sinkron. Sebagian besar perbaikan wajib berukuran kecil (S); item UU PDP membutuhkan keputusan LMI.

**Keputusan: NO-GO** untuk go-live dengan data klien nyata. Menjadi **GO dengan syarat** setelah 7 item wajib di bagian 4 selesai dan diverifikasi.

## 2. Hasil pemeriksaan otomatis (dijalankan 2026-12-07)

Tes backend dijalankan dengan variabel Supabase/Fonnte dikosongkan agar tidak menyentuh database remote.

| Pemeriksaan | Hasil |
|---|---|
| `be: npm run check` | PASS (88 file) |
| `be: npm test` (sebelum test QA) | 413/414 PASS; 1 FAIL baseline `test/admin/heroMotivations.test.js:50` (regex `type="text"` terhadap source halaman admin) |
| `be: npm test` (dengan test QA baru) | 431 test: 424 PASS, 1 FAIL baseline yang sama, 6 TODO (temuan terbuka QA-01, 04, 05, 12, 14) |
| `be: npm run typecheck` | FAIL, 16 error (`education.service.js` 13, `accounts.service.js` 2, `historyCredential.controller.js` 1): tipe database usang |
| `be: npx eslint .` (tidak ada script lint) | FAIL, 6 error (`tokenEncryption.service.js:209`, `scripts/verify-live-ownership.js:43`, 4 di file test) |
| `fe: npm run lint` | PASS |
| `fe: npm run build` | PASS; peringatan chunk `index-*.js` 510 kB > 500 kB; PWA precache 112 entri |
| `fe`: test otomatis | Tidak ada (tidak ada script `test`, 0 file test) |
| `be: npm audit --omit=dev` | 0 vulnerability |
| `be: npm audit` | 4 (1 critical `cross-spawn`, 3 moderate `minimatch`/eslint) — semua devDependency |
| `fe: npm audit --omit=dev` | 3 (2 high `react-router`/`react-router-dom` 7.18.4, 1 moderate `terser`) |
| `fe: npm audit` | 16 (1 critical `cross-spawn`, 2 high, 13 moderate) |
| Scan secret | `fe/.env` hanya berisi publishable key (`sb_publishable_…`); tidak ada `sb_secret_`/service role di `fe/src` atau `fe/dist`; `.env` diabaikan Git |

## 3. Tabel temuan

| No | Area | Temuan | Lokasi | Severity | Saran perbaikan |
|---|---|---|---|---|---|
| QA-01 | Keamanan / konfigurasi production | `NODE_ENV` default `development`. Bila tidak di-set di deployment: (a) HMAC token tamu consent, grant riwayat konselor, dan enkripsi token undangan memakai kunci dev hard-coded yang ada di source; (b) webhook Fonnte menerima callback tanpa secret; (c) cookie `sicare_guest_token` tanpa `Secure`; (d) validasi wajib `CONSENT_ENCRYPTION_KEY`/Supabase dilewati. **Terverifikasi** (test Alur 5b): token tamu palsu yang ditandatangani kunci dev diterima `verifyGuestCapabilityToken`. | `be/src/config/env.js:19`; `be/src/services/tokenEncryption.service.js:8`, `:76-86`; `be/src/routes/webhook.routes.js:33`; `be/src/controllers/consent.controller.js:302` | High | Fail-closed: hapus default `development` (wajib eksplisit) atau default `production`; izinkan kunci dev hanya bila `NODE_ENV=test`; set `NODE_ENV=production`, `CONSENT_ENCRYPTION_KEY`, `FONNTE_WEBHOOK_SECRET` di Vercel. **Status 2026-12-07: diperbaiki di kode** (`NODE_ENV` kosong = production; kunci deterministik hanya `NODE_ENV=test`, development tanpa kunci memakai kunci acak per proses; start ditolak bila `VERCEL_ENV=production` tanpa `NODE_ENV=production`). Sisa: konfirmasi env Vercel. |
| QA-02 | Kepatuhan UU PDP | Data kesehatan (intake termasuk risiko bunuh diri, catatan konseling) dan biodata diproses tanpa: pemberitahuan privasi + persetujuan pemrosesan saat registrasi; kebijakan retensi (komentar migrasi: "retensi mengikuti SOP yang belum ditetapkan"); fitur/prosedur hak subjek data (akses, koreksi, hapus; "hapus akun" admin hanya menonaktifkan). Backend di region Vercel `sin1` (Singapura) = transfer data ke luar negeri. | `fe/src/pages/auth/Register.tsx:264` (tanpa teks/checkbox persetujuan); `supabase/migrations/20261105140000_sicare_session_notes_client_identity.sql:3`; `supabase/migrations/20261129120000_sicare_client_profile_details.sql:7`; `be/src/routes/admin.routes.js:18`; `be/vercel.json:3` | High | Pemberitahuan privasi + persetujuan eksplisit untuk data spesifik (UU 27/2022 Ps. 20–22, 26); retensi & pemusnahan disahkan LMI; prosedur permintaan subjek data; DPIA (Ps. 34); dasar transfer lintas negara (Ps. 56) atau region Jakarta bila tersedia. |
| QA-03 | Konfigurasi production / deploy | Dokumen sumber status tidak konsisten soal migrasi dan deploy: 3 migrasi bertanda "belum diterapkan" (baris 34, 39, 44) dan 2 lagi di risiko 8d/8e, sementara 5d menyatakan dry-run hanya menemukan 1 migrasi tertunda; 5e mencatat backend ter-deploy masih memakai nama tabel lama sehingga simpan/baca biodata gagal. Kode backend bergantung pada definisi RPC migrasi terbaru (mis. `sicare_transition_booking` di `20261128150000`). | `docs/PROJECT_STATUS.md:34`, `:39`, `:44`, `:162`, `:163` | High | Jalankan `npx supabase migration list` (read-only) terhadap production, redeploy backend versi terbaru, uji smoke, lalu perbarui status. **Cek migrasi 2026-12-07 (hanya baca):** `migration list --remote` menunjukkan semua migrasi sampai `20261130120000` sudah ada di production (catatan "belum diterapkan" di status ternyata usang dan sudah dikoreksi); satu-satunya yang tertunda adalah `20261207120000` (QA-15). Redeploy backend dan smoke test belum diverifikasi. |
| QA-04 | Otorisasi / audit trail | `GET /consents/booking/:id/my-consent` memanggil `ensureBookingParticipants` (service role) sebelum memeriksa apakah pemanggil pihak booking. Klien/konselor mana pun dapat memicu insert peserta dan log audit pada booking orang lain, dan log tercatat atas nama pemilik booking, bukan pemanggil. **Terverifikasi** (test Alur 1c). | `be/src/controllers/consent.controller.js:89-96`; `be/src/services/consent.service.js:175-235` | Medium | Periksa `client_id`/`counselor_id`/peserta sebelum `ensureBookingParticipants`; catat aktor = pemanggil. **Status 2026-12-07: diperbaiki di kode** (`assertMyConsentAccess` berjalan sebelum penulisan; hanya pemilik booking atau peserta yang tertaut ke akunnya; booking tak dikenal dan booking orang lain sama-sama 404 `PARTICIPANT_NOT_FOUND`; aktor audit = pemanggil, atau `system` bila inisialisasi otomatis). |
| QA-05 | Error handling / validasi | ID path tidak valid dan booking tidak ada pada endpoint consent menghasilkan **500** (ZodError / `Error` tanpa status), bukan 400/404. 11 titik `uuidSchema.parse`. **Terverifikasi** (test Alur 1a, 1b). | `be/src/controllers/consent.controller.js:89`, `:125`, `:136`, `:147`, `:160`, `:178`, `:192`, `:202-203`, `:222-223`; `be/src/services/consent.service.js:185-187` | Medium | `safeParse` → `HttpError(400)`; `HttpError(404, "BOOKING_NOT_FOUND")`; atau petakan `ZodError` ke 400 di `errorHandler`. **Status 2026-12-07: diperbaiki di kode** (`parseIdParam` di controller consent: 11 titik → 400 `INVALID_ID`; booking/consent/peserta tidak ditemukan → 404 `BOOKING_NOT_FOUND`/`CONSENT_NOT_FOUND`/`PARTICIPANT_NOT_FOUND`, error baca database tetap 500). Error status consent yang sebelumnya `Error` biasa → 500 juga diperbaiki (2026-12-07), dengan kode yang sama seperti jalur tamu: 409 `CONSENT_ALREADY_SIGNED`, 403 `CONSENT_REVOKED`, 403 `INVITATION_EXPIRED`, 400 `AGREEMENT_REQUIRED`, 400 `CONSENT_NOT_SIGNED`, 409 `PARTICIPANT_REMOVED`. Yang tetap 500 hanya kegagalan server (storage, database, konfigurasi). |
| QA-06 | Keamanan (brute force) | Pembatas percobaan disimpan di `Map` memori proses: kata sandi riwayat konselor (5 percobaan/15 menit), cooldown kirim ulang verifikasi dan reset password. Di Vercel tiap instance punya memori sendiri dan hilang saat cold start, sehingga batas dapat dilewati. Tidak ada rate limit per-IP untuk endpoint publik (register, forgot-password, claim undangan). | `be/src/services/counselorCredential.service.js:7-11`; `be/src/services/auth.service.js:40`, `:422`; `be/app.js` (tanpa limiter) | Medium | Simpan hitungan di tabel (pola `login_attempts`) atau store bersama (Upstash/Redis); rate limit per-IP (Vercel WAF atau middleware dengan store bersama). |
| QA-07 | Keamanan (DoS akun) | Kunci login per identitas: 3 kali salah → 30 menit. Siapa pun yang tahu NIM/email korban dapat mengunci akun korban berulang. Kunci ini juga dapat dilewati dengan memanggil Supabase Auth langsung memakai publishable key, jadi proteksi brute force efektif hanya rate limit Supabase. | `be/src/services/loginAttempts.service.js:11-12`; `be/src/services/auth.service.js:297-311` | Medium | Kunci berbasis identitas+IP atau backoff progresif; aktifkan CAPTCHA/rate limit Supabase Auth; beri tahu pemilik akun. |
| QA-08 | Keamanan (header) | Frontend di Vercel tanpa header keamanan: tidak ada CSP, `frame-ancestors`/`X-Frame-Options` (clickjacking pada halaman tanda tangan consent), HSTS eksplisit, `Referrer-Policy`. `helmet` hanya melindungi respons API. | `fe/vercel.json:1-9`; `fe/index.html` | Medium | Tambah blok `headers` di `fe/vercel.json`: CSP (`connect-src` API + Supabase), `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. **Status 2026-12-07: diperbaiki di kode** (`fe/vercel.json` blok `headers`: CSP dengan `script-src 'self'`, `frame-ancestors 'none'`, `connect-src` ke API `si-care-sigma.vercel.app` dan Supabase; `X-Frame-Options: DENY`; `nosniff`; `Referrer-Policy`; `Permissions-Policy`). HSTS sudah dikirim Vercel secara default (`max-age=63072000; includeSubDomains; preload`, dicek di `si-care.vercel.app`). Belum di-deploy; halaman yang perlu login belum diuji dengan CSP. |
| QA-09 | Dependency | `react-router-dom`/`react-router` 7.18.4 (production) terkena 2 advisory High (GHSA-2rq8-3rm6-2w8f, GHSA-qhgm-jj2j-75wj). Keduanya menyasar SSR/framework mode; app memakai `BrowserRouter` SPA sehingga peluang eksploitasi kecil, tetapi patch tersedia. DevDependency: `cross-spawn` critical (Windows), `minimatch`, `glob`, `terser` moderate. | `fe/package.json:19`; `fe/src/main.tsx:3` | Medium | `npm audit fix` (tanpa `--force`) di `fe/` dan `be/`, lalu ulang lint/build/test. **Status 2026-12-07: diperbaiki** (`npm audit fix` tanpa `--force`, hanya lockfile berubah: fe `react-router`/`react-router-dom` 7.18.7, `terser` 5.51.4, `set-cookie-parser` 2.7.3, eslint/typescript-eslint dan `cross-spawn` 7.1.2 untuk dev; be eslint 10.16.0, `cross-spawn` 7.1.2, `minimatch` 11.0.10 untuk dev). Audit production fe 0 dan be 0; audit penuh be 0, fe 4 moderate (`glob`/`minimatch` di `vite-plugin-pwa`/`workbox-build`, perbaikannya breaking via `--force`, tidak dijalankan). |
| QA-10 | Kualitas build | Typecheck backend FAIL (16 error) karena `src/types/database.types.ts` tidak memuat `counselor_educations` dan RPC `sicare_activate_head_lmi`; ESLint backend 6 error dan tidak ada script `lint` di `be/package.json`. Kedua pemeriksaan bukan gerbang rilis. | `be/src/services/counselor/education.service.js:32-104`; `be/src/services/admin/accounts.service.js:78`, `:81`; `be/src/controllers/counselor/historyCredential.controller.js:299`; `be/src/services/tokenEncryption.service.js:209` | Medium | `npm run db:types`, perbaiki 6 error lint, tambah script `lint`, jadikan typecheck+lint gate CI. |
| QA-11 | Testing | Frontend tanpa test otomatis. Backend 414 test, tetapi sebagian besar asersi statis (regex terhadap isi source/migrasi), bukan perilaku; 1 test baseline gagal; tidak ada E2E browser; banyak fitur di PROJECT_STATUS bertanda "uji browser NOT RUN". | `fe/package.json:6-11`; `be/test/admin/heroMotivations.test.js:50`; `be/test/platform/ownershipGuards.test.js:59-148` | Medium | Vitest + Testing Library untuk login/booking/consent; Playwright smoke E2E 4 role; perbaiki test `heroMotivations`. |
| QA-12 | Keamanan (enumerasi akun) | Lupa kata sandi via NIM: NIM tidak terdaftar selalu 200, NIM terdaftar menjawab 429 pada permintaan kedua dalam 60 detik → oracle keberadaan akun. **Terverifikasi** (test Alur 3b). | `be/src/services/auth.service.js:452-471` | Low | Cooldown berdasarkan identifier yang dikirim (bukan email hasil resolusi), atau selalu 200. **Status 2026-12-07: diperbaiki di kode** (cooldown 60 detik per identifier yang diketik, dicek sebelum pencarian akun, sehingga permintaan ulang mendapat 429 baik akun ada maupun tidak; akun yang sama lewat identifier lain dalam masa cooldown tidak dikirimi email tetapi dijawab 200 generik). Sisa: cooldown masih di memori per instance (QA-06); selisih waktu respons akun ada/tidak belum disamakan. |
| QA-13 | Logging / observabilitas | Error 500 hanya mencatat `name` dan `code`, tanpa route, request id, pesan, atau stack; tidak ada error tracking. Beberapa log mencetak objek error mentah. | `be/src/middleware/errorHandler.js:31-34`; `be/src/routes/domain.routes.js:303`, `:315` | Medium | Request id + log terstruktur (route, status, pesan tersanitasi, stack) + error tracking (mis. Sentry dengan scrubbing PII). |
| QA-14 | Validasi input | Upload foto mempercayai MIME dari data URL tanpa cek magic bytes; konten SVG/HTML berlabel `image/png` tersimpan di bucket `avatars` (disajikan sebagai `image/png`, risiko eksekusi rendah). **Terverifikasi** (test Alur 2e). | `be/src/routes/domain.routes.js:238-251` | Low | Cek signature byte JPG/PNG/WebP (pola yang sama sudah dipakai untuk tanda tangan consent). **Status 2026-12-07: diperbaiki di kode** (`be/src/lib/imageSignature.js` dipakai upload foto profil dan logo beranda; isi yang tidak cocok dengan MIME ditolak 400 `INVALID_PHOTO_FORMAT` sebelum upload). |
| QA-15 | Keamanan (database) | RPC `sicare_claim_consent_invitation` (SECURITY DEFINER) dapat dieksekusi langsung oleh role `authenticated` lewat PostgREST dan menerima `p_claimer_user_id` dari pemanggil tanpa dibandingkan dengan `auth.uid()`. Pemegang token undangan dapat mengklaim atas nama user lain atau menghabiskan undangan tanpa lewat backend. Butuh token, jadi dampak terbatas. | `supabase/migrations/20261031160000_sicare_consent_security_hardening.sql:277-327`, `:380` | Low | Revoke execute dari `authenticated` (backend memakai service role) atau paksa `p_claimer_user_id = auth.uid()`. **Diperbaiki di kode (2026-12-07):** migrasi `supabase/migrations/20261207120000_sicare_restrict_claim_invitation_rpc.sql` mencabut eksekusi dari `public`, `anon`, `authenticated`; hanya `service_role`. **Belum diterapkan** ke database. |
| QA-16 | Keamanan (webhook) | Secret webhook Fonnte juga diterima via query string `?secret=`, sehingga dapat tercatat di access log/proxy. | `be/src/routes/webhook.routes.js:39` | Low | Terima secret hanya lewat header. **Ditinjau 2026-12-07: diterima sebagai risiko dengan mitigasi, bukan diubah.** Fonnte hanya menerima URL webhook per device tanpa header kustom atau signature (docs.fonnte.com/webhook-url, /webhook-update-message-status), jadi menolak `?secret=` akan mematikan callback status. Mitigasi: secret dibandingkan waktu-konstan; ID yang tidak tercatat di outbox diabaikan, sehingga secret bocor hanya mengubah status pesan yang ID-nya sudah diketahui; ganti `FONNTE_WEBHOOK_SECRET` dan URL di Fonnte bila bocor. Alasan dicatat di komentar `verifyWebhookSecret` (`be/src/routes/webhook.routes.js:23-32`). |
| QA-17 | Performa | `authenticate` melakukan 2–3 round trip per request (`auth.getUser` via jaringan + `profiles` + `counselor_profiles`); `markMissedSessionsSafely()` (operasi tulis) berjalan di jalur baca dashboard/laporan; chunk entry 510 kB. Cukup untuk skala ratusan pengguna. | `be/src/middleware/auth.js:14-41`; `be/src/services/reporting.service.js:63`, `:93` | Low | Verifikasi JWT lokal (JWKS/`getClaims`) + cache profil singkat; penanda otomatis cukup di cron; code-split chunk entry. |
| QA-18 | Fungsional (notifikasi) | Pengiriman WhatsApp nyata belum pernah diuji (`UAT-FON-002` BLOCKED); pengingat dan penanda otomatis bergantung cron eksternal yang tidak dikonfigurasi di repo (`be/vercel.json` tanpa `crons`). Satu run worker memproses hingga 10 pesan × timeout 15 detik. | `docs/uat/UAT_DEFECT_LOG.md:52`; `be/src/routes/internal.routes.js:12`; `be/vercel.json` | Medium | Uji live dengan nomor uji resmi, aktifkan cron eksternal, sesuaikan `maxDuration`; atau umumkan WhatsApp di luar scope rilis. |
| QA-19 | Dokumentasi | Status usang: "Frontend 4 low-severity npm audit, Backend 0" (aktual fe 16 termasuk 2 High production; be 4 dev); "Pengunci riwayat konselor masih sisi browser" padahal grant server sudah ada. Tidak ada runbook deploy production (env wajib, urutan migrasi → deploy, cron, rollback) dan prosedur backup/restore. | `docs/PROJECT_STATUS.md:158`, `:165`; `README.md:56-93` | Low | Buat `docs/RUNBOOK_DEPLOY.md`; segarkan status. |

### Hal yang sudah baik (diverifikasi di kode)

- Semua route domain memakai `authenticate` + `allowRoles`; filter kepemilikan `client_id`/`counselor_id` di repository dan RPC (`be/src/repositories/booking.repository.js:28-39`).
- RLS aktif di semua tabel yang dibuat migrasi; tabel sensitif (`session_notes`, `booking_intakes`, `client_profile`) hanya untuk service role.
- Catatan sesi dikunci setelah disimpan, diakses dengan grant HMAC terikat ID konselor (test Alur 4a–4d PASS).
- Pesan login anti-enumerasi untuk password salah; reset password memakai klaim `amr: recovery` maksimal 1 jam.
- Audit trail memfilter action dan metadata dengan allowlist (`be/src/lib/audit.js`).
- Helmet, CORS allowlist persis dengan credentials, `x-powered-by` dimatikan, body JSON dibatasi 5 MB.
- Endpoint cron fail-closed tanpa `CRON_SECRET`; perbandingan secret constant-time.
- Upload tanda tangan consent memeriksa magic bytes PNG; PDF dibuat server-side dengan `pdf-lib`.

## 4. Checklist kesiapan production

| Area | Status | Catatan |
|---|---|---|
| 1. Fungsional | ⚠️ | Alur utama lengkap dan teruji di level backend; banyak uji browser NOT RUN, WhatsApp belum terbukti live, status migrasi/deploy tidak pasti (QA-03, QA-18). |
| 2. Validasi input & edge case | ⚠️ | Zod `.strict()` luas; input tidak valid di endpoint consent menjadi 500 (QA-05); MIME foto tanpa magic bytes (QA-14). |
| 3. Keamanan (OWASP Top 10) | ⚠️ | A01 kuat kecuali QA-04; A02/A05 bergantung `NODE_ENV` (QA-01); A07 rate limit lemah (QA-06, QA-07); header FE kosong (QA-08); A03 injeksi/XSS tidak ditemukan; A06 react-router (QA-09). |
| 4. Error handling & logging | ⚠️ | Format error konsisten, tanpa kebocoran stack ke klien; log 500 terlalu minim untuk diagnosis (QA-13). |
| 5. Performa | ✅ | Memadai untuk skala kampus; pagination dan batas 20.000 baris laporan ada; catatan minor QA-17. |
| 6. Testing | ⚠️ | Backend 424/425 + 6 TODO; frontend 0 test; tanpa E2E (QA-11). |
| 7. Konfigurasi production | ❌ | `NODE_ENV` fail-open (QA-01); migrasi/deploy tidak sinkron (QA-03); header FE (QA-08); backup belum terdokumentasi. |
| 8. Dokumentasi & deploy | ⚠️ | README dan dokumen domain lengkap; runbook deploy/backup/rollback tidak ada; status usang (QA-19). |
| Kepatuhan UU PDP | ❌ | Tanpa pemberitahuan privasi/persetujuan, retensi, hak subjek data, DPIA (QA-02). |

## 5. Keputusan akhir: **NO-GO**

Wajib diperbaiki sebelum rilis dengan data klien nyata:

1. **QA-01:** ~~`NODE_ENV` fail-closed, kunci dev hanya untuk test~~ (selesai di kode 2026-12-07); konfirmasi `NODE_ENV=production`, `CONSENT_ENCRYPTION_KEY`, `FONNTE_WEBHOOK_SECRET`, `CRON_SECRET`, `APP_ENV=production` di Vercel backend.
2. **QA-03:** pastikan semua migrasi lokal sudah ada di production dan backend ter-deploy adalah versi terbaru; jalankan smoke test (`npm run verify:live`).
3. **QA-02:** pemberitahuan privasi + persetujuan eksplisit di registrasi, retensi data disahkan LMI, prosedur permintaan hak subjek data.
4. **QA-04:** ~~cek kepemilikan sebelum menulis di `my-consent`~~ (selesai di kode 2026-12-07).
5. **QA-08:** ~~header keamanan frontend (minimal `frame-ancestors`/`X-Frame-Options` dan CSP)~~ (selesai di kode 2026-12-07; uji halaman login-only setelah deploy, UAT-GL-21).
6. **QA-09:** ~~`npm audit fix` untuk `react-router`~~ (selesai 2026-12-07).
7. **Backup:** konfirmasi backup/PITR Supabase aktif dan lakukan satu uji restore ke project non-produksi.

Disarankan sebelum rilis (tidak memblokir): QA-05, QA-06, QA-10, QA-13, QA-18.

## 6. Rencana perbaikan berurutan

| Urutan | Item | Effort |
|---|---|---|
| 1 | QA-03 verifikasi migrasi remote, redeploy backend, smoke test | S |
| 2 | QA-01 `NODE_ENV` fail-closed + env production + hapus `todo` test Alur 5b (kode dan test selesai 2026-12-07; env Vercel belum dikonfirmasi) | S |
| 3 | QA-04 cek kepemilikan `my-consent` + aktor audit (hapus `todo` Alur 1c) (selesai 2026-12-07) | S |
| 4 | QA-08 header keamanan `fe/vercel.json` (uji CSP di preview) (kode selesai 2026-12-07; halaman login-only diuji setelah deploy) | S |
| 5 | QA-09 `npm audit fix` fe/be + regresi build/lint/test (selesai 2026-12-07) | S |
| 6 | Backup/PITR + uji restore + runbook (QA-19) | S |
| 7 | QA-02 privasi & persetujuan registrasi, retensi, hak subjek data, DPIA | M (butuh keputusan LMI) |
| 8 | QA-05 400/404 di endpoint consent (hapus `todo` Alur 1a/1b) | S |
| 9 | QA-10 regenerasi tipe DB + script lint + gate CI | S |
| 10 | QA-13 request id, log terstruktur, error tracking | M |
| 11 | QA-06 + QA-07 rate limit dengan store bersama, kebijakan lockout | M |
| 12 | QA-18 uji WhatsApp live + cron eksternal + `maxDuration` | M |
| 13 | QA-11 test frontend (Vitest) + E2E Playwright 4 role | L |
| 14 | QA-12, QA-14, QA-15, QA-16 hardening kecil (QA-12, QA-14, QA-15 selesai di kode 2026-12-07; migrasi QA-15 belum diterapkan; QA-16 diterima sebagai risiko) | S |
| 15 | QA-17 verifikasi JWT lokal, code-split | M |

## 7. Perlu dicek manual (tidak dapat dipastikan dari kode)

1. Nilai env di Vercel backend: `NODE_ENV`, `APP_ENV`, `CONSENT_ENCRYPTION_KEY` (64 hex), `FONNTE_WEBHOOK_SECRET`, `CRON_SECRET`, `FRONTEND_ORIGINS`, `APP_BASE_URL`, `WHATSAPP_*`.
2. Status migrasi production (`npx supabase migration list`) dan commit backend yang sedang ter-deploy.
3. Paket Supabase: backup harian/PITR aktif, retensi backup, uji restore.
4. Supabase Auth: rate limit, CAPTCHA, leaked password protection, Redirect URLs (`/auth/confirmed`, `/auth/reset-password`), SMTP kustom.
5. Bucket `avatars` tidak dibuat oleh migrasi: periksa status public dan policy di dashboard; bucket consent harus private.
6. Batas durasi fungsi Vercel vs. worker WhatsApp (hingga 10 × 15 detik per run).
7. Domain FE dan BE production: bila beda situs, cookie tamu `SameSite=Lax` tidak terkirim; pastikan frontend memakai header `X-Guest-Capability-Token`.
8. Apakah template informed consent LMI mencakup persetujuan pemrosesan data pribadi (UU PDP), dan siapa pengendali/prosesor data.
9. Region Supabase project dan dasar hukum transfer data ke luar Indonesia.
10. Daftar orang yang punya akses dashboard Supabase/Vercel (least privilege, MFA).
11. Retensi dan akses log Vercel (log tidak memuat isi konseling, tetapi memuat metadata).

## 8. Test case manual UAT sebelum go-live

| ID | Peran | Skenario | Hasil yang diharapkan |
|---|---|---|---|
| UAT-GL-01 | Klien | Registrasi dengan email `@unikadelasalle.ac.id`, verifikasi email, login dengan NIM | Email verifikasi diterima; login NIM berhasil; teks persetujuan privasi tampil dan wajib dicentang |
| UAT-GL-02 | Klien | Login salah 3 kali lalu benar | Kunci 30 menit sesuai pesan; setelah selesai login berhasil |
| UAT-GL-03 | Klien | Lupa kata sandi dari email lalu buka tautan setelah lebih dari 1 jam | Tautan dalam 1 jam berhasil; lewat 1 jam ditolak |
| UAT-GL-04 | Klien | Buat permintaan konseling individu, isi form awal (pilih "Ya" pada pertanyaan risiko) | Permintaan masuk; konselor melihat penanda "Perlu perhatian segera" |
| UAT-GL-05 | Klien | Buat dua permintaan pada jam yang bentrok | Permintaan kedua ditolak dengan pesan jelas |
| UAT-GL-06 | Konselor | Konfirmasi, minta jadwal ulang, tolak permintaan | Status dan notifikasi klien sesuai; slot dibebaskan saat ditolak |
| UAT-GL-07 | Klien | Tanda tangan informed consent di ponsel (Android dan iOS) | PDF resmi terbentuk, dapat diunduh pemilik, isi identitas benar |
| UAT-GL-08 | Perwakilan kelompok | Daftarkan 3 anggota, salin tautan undangan, anggota tanda tangan dari perangkat lain tanpa akun | Tiap anggota hanya melihat dokumennya sendiri; tautan tidak bisa dipakai dua kali |
| UAT-GL-09 | Konselor | Mulai sesi sebelum consent lengkap; lalu setelah lengkap | Ditolak sebelum lengkap; berhasil 15 menit sebelum jadwal |
| UAT-GL-10 | Konselor | Selesaikan sesi dengan catatan, coba ubah catatan | Catatan tersimpan; perubahan ditolak (terkunci) |
| UAT-GL-11 | Konselor | Buka Riwayat tanpa/dengan kata sandi riwayat, salah 5 kali | Terkunci tanpa kata sandi; terkunci 15 menit setelah 5 kali salah |
| UAT-GL-12 | Konselor B | Buka URL detail sesi/consent/PDF milik konselor A | Ditolak (403/404), tidak ada data bocor |
| UAT-GL-13 | Klien B | Buka URL booking, consent, PDF milik klien A | Ditolak, tidak ada data bocor |
| UAT-GL-14 | Kepala LMI | Coba unduh PDF consent dan catatan sesi | Ditolak sesuai kebijakan akses klinis |
| UAT-GL-15 | Klien | Beri feedback setelah sesi selesai; admin moderasi; tampil di halaman publik | Feedback publik tanpa identitas klien |
| UAT-GL-16 | Admin | Buat akun konselor, nonaktifkan konselor yang punya booking aktif | Booking aktif dibatalkan, klien diberi tahu |
| UAT-GL-17 | Admin / Kepala LMI | Dashboard dan laporan PDF per periode akademik | Angka cocok dengan data uji; bulan dihitung WITA |
| UAT-GL-18 | Sistem | Biarkan permintaan tak dikonfirmasi lewat jam mulai; biarkan sesi terjadwal tidak dimulai | Status `expired` dan `missed` muncul otomatis lewat cron |
| UAT-GL-19 | Sistem | Pengingat WhatsApp H-1 07.00 WITA dan 1 jam sebelum sesi ke nomor uji | Pesan diterima sekali, tidak duplikat; status outbox `delivered` |
| UAT-GL-20 | Semua | Uji di jaringan kampus pada ponsel (PWA terpasang) dan desktop; zona waktu perangkat non-WITA | Tampilan responsif; semua jam tampil WITA |
| UAT-GL-21 | Keamanan | Cek header respons frontend production (securityheaders.com) dan coba sematkan halaman di iframe | CSP, `frame-ancestors` aktif; iframe diblokir |
| UAT-GL-22 | Operasional | Restore backup ke project non-produksi | Data pulih dan aplikasi dapat login |

## Lampiran: test QA baru

`be/test/qa/qaReleaseAudit.test.js` (17 test saat audit; 20 setelah perbaikan QA-01; 23 setelah QA-04; 26 setelah QA-05; 28 setelah QA-12 dan QA-14, tanpa `todo` tersisa; 30 setelah QA-15 dan QA-16; tanpa Supabase live). Test bertanda `todo` mendokumentasikan temuan terbuka dan tidak menggagalkan `npm test`; hapus opsi `todo` setelah temuan diperbaiki.

| Alur | Test | Hasil |
|---|---|---|
| 1. Akses informed consent | 1a ID tidak valid → 400; 1b booking tidak ada → 404; 1c klien lain tanpa penulisan data; 1d tanpa token → 401; 1e konselor bukan peserta 404 tanpa penulisan; 1f pemilik menginisialisasi, aktor audit = pemilik; 1g anggota kelompok tertaut tetap dapat membuka consent; 1h ID tidak valid di 10 kombinasi endpoint consent lain → 400 `INVALID_ID` tanpa penulisan; 1i consent/booking tidak ada → 404; 1j status consent (sudah ditandatangani, dicabut, belum ditandatangani) → 409/403/400 dengan pesan terbaca | Saat audit: 1d PASS; 1a, 1b, 1c TODO. Setelah QA-04: 1b–1g PASS. Setelah QA-05: 1a–1j PASS |
| 2. Upload foto profil | 2a PNG valid; 2b non-gambar ditolak; 2c > 2 MB ditolak; 2d admin 403; 2e magic bytes; 2f JPEG/WebP asli diterima, PNG berlabel JPEG ditolak | Saat audit: 2a–2d PASS, 2e TODO. Setelah QA-14: 2a–2f PASS |
| 3. Lupa kata sandi | 3a jawaban identik terdaftar/tidak; 3b permintaan berulang tanpa oracle; 3c NIM lalu email akun yang sama tidak mengungkap keterkaitan | Saat audit: 3a PASS, 3b TODO. Setelah QA-12: 3a–3c PASS |
| 4. Catatan sesi konselor | 4a tanpa grant 403; 4b grant konselor lain 403; 4c bukan sesi sendiri 404; 4d simpan sekali lalu 409 | 4a–4d PASS |
| 5. Konfigurasi fail-closed | 5a production tanpa kunci gagal start; 5b tanpa `NODE_ENV` dan tanpa konfigurasi gagal start; 5c tanpa `NODE_ENV` = production, token tamu berkunci dev ditolak, webhook tanpa secret ditolak; 5d development tanpa kunci tidak memakai kunci dev; 5e `VERCEL_ENV=production` + `NODE_ENV=development` gagal start | Saat audit: 5a PASS, 5b TODO (token palsu DITERIMA). Setelah perbaikan QA-01: 5a–5e PASS |
| 6. Webhook dan RPC klaim | 6a secret webhook lewat `?secret=` dan header diterima di production, secret salah/kosong/array ditolak; 6b migrasi QA-15 mencabut eksekusi RPC klaim dari `authenticated` dan hanya memberi `service_role` (cek statis SQL) | 6a–6b PASS. Grant di database belum diverifikasi karena migrasi belum diterapkan |
