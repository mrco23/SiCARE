// QA release audit (2026-12-07): runtime tests for critical flows that had no HTTP-level test.
//
// Every test asserts the behaviour a release needs. Tests marked `todo` document an open QA
// finding (ID in the todo text): they run and report "not ok # TODO" without failing `npm test`.
// Remove the `todo` option once the finding is fixed so the test guards against regressions.
//
// No live Supabase: an in-memory mock client is injected; the forged-token test runs in a child
// process without be/.env.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { after, before, test } from "node:test";
import app from "../../app.js";
import { setSupabaseAdminClientForTests } from "../../src/config/supabase.js";
import { setPublicAuthClientForTests } from "../../src/services/auth.service.js";
import { createHistoryGrantToken } from "../../src/services/counselorCredential.service.js";

const IDS = Object.freeze({
  CLIENT_A: "11111111-1111-4111-8111-111111111111",
  CLIENT_B: "22222222-2222-4222-8222-222222222222",
  COUNSELOR_A: "33333333-3333-4333-8333-333333333333",
  COUNSELOR_B: "44444444-4444-4444-8444-444444444444",
  ADMIN: "55555555-5555-4555-8555-555555555555",
  BOOKING_A: "b0001111-1111-4111-8111-111111111111",
  SESSION_B_DONE: "c0002222-2222-4222-8222-222222222222",
  UNKNOWN: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
});

const USERS = {
  "tok-client-a": { id: IDS.CLIENT_A, email: "client.a@example.test", user_metadata: {} },
  "tok-client-b": { id: IDS.CLIENT_B, email: "client.b@example.test", user_metadata: {} },
  "tok-counselor-a": { id: IDS.COUNSELOR_A, email: "counselor.a@example.test", user_metadata: {} },
  "tok-counselor-b": { id: IDS.COUNSELOR_B, email: "counselor.b@example.test", user_metadata: {} },
  "tok-admin": { id: IDS.ADMIN, email: "admin@example.test", user_metadata: {} },
};

function profile(id, role, identityCode) {
  return {
    id, identity_code: identityCode, full_name: `User ${identityCode}`, app_role: role,
    member_category: "student", account_status: "active", phone_e164: null, gender: null,
    siap_number: null, sipp_silp_number: null, created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z",
  };
}

/** Minimal chainable Supabase mock that records every insert/update and storage call. */
function createMockDb() {
  const tables = {
    profiles: [
      profile(IDS.CLIENT_A, "client", "NIM-A001"),
      profile(IDS.CLIENT_B, "client", "NIM-B002"),
      profile(IDS.COUNSELOR_A, "counselor", "NIP-C001"),
      profile(IDS.COUNSELOR_B, "counselor", "NIP-C002"),
      profile(IDS.ADMIN, "admin", "ADM-001"),
    ],
    counselor_profiles: [],
    bookings: [
      { id: IDS.BOOKING_A, client_id: IDS.CLIENT_A, counselor_id: IDS.COUNSELOR_A, service_type: "individual", group_name: null, participant_count: 1 },
    ],
    booking_participants: [],
    consent_audit_logs: [],
    counseling_sessions: [
      { id: IDS.SESSION_B_DONE, booking_id: IDS.BOOKING_A, counselor_id: IDS.COUNSELOR_B, starts_at: "2026-11-02T01:00:00Z", ends_at: "2026-11-02T02:00:00Z", status: "completed", room: null, completed_at: "2026-11-02T02:00:00Z" },
    ],
    session_notes: [],
    audit_events: [],
  };
  const writes = [];
  const storage = [];

  function builder(table) {
    const state = { filters: [], type: "select", payload: null };
    const rows = () => (tables[table] ?? []).filter((row) => state.filters.every((f) => f(row)));
    function run() {
      if (state.type === "insert") {
        const list = (Array.isArray(state.payload) ? state.payload : [state.payload]).map((r) => ({ id: crypto.randomUUID(), ...r }));
        (tables[table] ??= []).push(...list);
        writes.push({ table, type: "insert", rows: list });
        return { data: Array.isArray(state.payload) ? list : list[0], error: null };
      }
      if (state.type === "update" || state.type === "upsert") {
        const matched = rows();
        for (const row of matched) Object.assign(row, state.payload);
        writes.push({ table, type: state.type, payload: state.payload });
        return { data: matched, error: null };
      }
      if (state.type === "delete") {
        writes.push({ table, type: "delete" });
        return { data: [], error: null };
      }
      return { data: rows(), error: null };
    }
    const first = () => {
      const res = run();
      const list = Array.isArray(res.data) ? res.data : res.data ? [res.data] : [];
      return { data: list[0] ?? null, error: res.error };
    };
    const b = {
      select: () => b,
      insert: (payload) => { state.type = "insert"; state.payload = payload; return b; },
      update: (payload) => { state.type = "update"; state.payload = payload; return b; },
      upsert: (payload) => { state.type = "upsert"; state.payload = payload; return b; },
      delete: () => { state.type = "delete"; return b; },
      eq: (col, val) => { state.filters.push((r) => r[col] === val); return b; },
      neq: (col, val) => { state.filters.push((r) => r[col] !== val); return b; },
      in: (col, vals) => { state.filters.push((r) => vals.includes(r[col])); return b; },
      is: (col, val) => { state.filters.push((r) => (r[col] ?? null) === val); return b; },
      ilike: (col, val) => {
        const needle = String(val).replace(/\\(.)/g, "$1").toLowerCase();
        state.filters.push((r) => String(r[col] ?? "").toLowerCase() === needle);
        return b;
      },
      order: () => b,
      limit: () => b,
      range: () => b,
      maybeSingle: async () => first(),
      single: async () => {
        const res = first();
        return res.data ? res : { data: null, error: { code: "PGRST116", message: "No rows" } };
      },
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return b;
  }

  const client = {
    auth: {
      async getUser(token) {
        const user = USERS[token];
        return user ? { data: { user }, error: null } : { data: { user: null }, error: { message: "invalid" } };
      },
      admin: {
        async getUserById(id) {
          const user = Object.values(USERS).find((u) => u.id === id) ?? null;
          return { data: { user }, error: user ? null : { message: "not found" } };
        },
        async updateUserById() { return { data: {}, error: null }; },
      },
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, buffer, options) { storage.push({ bucket, path, size: buffer.length, options }); return { data: { path }, error: null }; },
          async remove() { return { data: [], error: null }; },
        };
      },
    },
    from: builder,
    async rpc(name) { return { data: null, error: { code: "P0001", message: `UNEXPECTED_RPC:${name}` } }; },
  };
  return { client, tables, writes, storage };
}

let server;
let baseUrl;
before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async () => {
  setSupabaseAdminClientForTests(null);
  setPublicAuthClientForTests(null);
  await new Promise((resolve) => server.close(resolve));
});

async function call(db, { method = "GET", path, token, body, headers = {} }) {
  setSupabaseAdminClientForTests(db.client);
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json };
}

// ---------------------------------------------------------------------------
// Alur 1: Akses informed consent klien (GET /consents/booking/:bookingId/my-consent)
// ---------------------------------------------------------------------------

test("Alur 1a: ID booking tidak valid pada my-consent dijawab 400, bukan 500", async () => {
  const db = createMockDb();
  const res = await call(db, { path: "/consents/booking/bukan-uuid/my-consent", token: "tok-client-a" });
  assert.equal(res.status, 400);
  assert.equal(res.json?.error?.code, "INVALID_ID");
});

test("Alur 1h: ID tidak valid di semua endpoint consent lain dijawab 400 INVALID_ID tanpa penulisan data", async () => {
  const valid = IDS.BOOKING_A;
  const cases = [
    { method: "GET", path: "/consents/booking/bukan-uuid/readiness" },
    { method: "GET", path: "/consents/bukan-uuid" },
    { method: "PATCH", path: "/consents/bukan-uuid/identity", body: {} },
    { method: "POST", path: "/consents/bukan-uuid/sign", body: {} },
    { method: "GET", path: "/consents/bukan-uuid/document" },
    { method: "GET", path: "/consents/booking/bukan-uuid/group-summary" },
    { method: "POST", path: "/consents/booking/bukan-uuid/participants/" + valid + "/remove" },
    { method: "POST", path: "/consents/booking/" + valid + "/participants/bukan-uuid/remove" },
    { method: "POST", path: "/consents/booking/bukan-uuid/participants/" + valid + "/resend-invitation" },
    { method: "POST", path: "/consents/booking/" + valid + "/participants/bukan-uuid/resend-invitation" },
  ];
  for (const c of cases) {
    const db = createMockDb();
    const res = await call(db, { ...c, token: "tok-client-a" });
    assert.equal(res.status, 400, `${c.method} ${c.path}`);
    assert.equal(res.json?.error?.code, "INVALID_ID", `${c.method} ${c.path}`);
    assert.deepEqual(db.writes, [], `${c.method} ${c.path}`);
  }
});

test("Alur 1i: consent atau booking yang tidak ada dijawab 404, bukan 500", async () => {
  const consent = await call(createMockDb(), { path: `/consents/${IDS.UNKNOWN}`, token: "tok-client-a" });
  assert.equal(consent.status, 404);
  assert.equal(consent.json?.error?.code, "CONSENT_NOT_FOUND");
  const summary = await call(createMockDb(), { path: `/consents/booking/${IDS.UNKNOWN}/group-summary`, token: "tok-client-a" });
  assert.equal(summary.status, 404);
  assert.equal(summary.json?.error?.code, "BOOKING_NOT_FOUND");
  const resend = await call(createMockDb(), { method: "POST", path: `/consents/booking/${IDS.UNKNOWN}/participants/${IDS.BOOKING_A}/resend-invitation`, token: "tok-client-a" });
  assert.equal(resend.status, 404);
  assert.equal(resend.json?.error?.code, "BOOKING_NOT_FOUND");
});

test("Alur 1b: booking yang tidak ada pada my-consent dijawab 404, bukan 500", async () => {
  const db = createMockDb();
  const res = await call(db, { path: `/consents/booking/${IDS.UNKNOWN}/my-consent`, token: "tok-client-a" });
  assert.equal(res.status, 404);
  // Jawaban sama dengan booking milik orang lain, sehingga ID booking tidak bisa ditebak.
  assert.equal(res.json?.error?.code, "PARTICIPANT_NOT_FOUND");
  assert.deepEqual(db.writes, []);
});

test("Alur 1c: klien lain ditolak dan tidak memicu penulisan data pada booking milik orang lain", async () => {
  const db = createMockDb();
  const res = await call(db, { path: `/consents/booking/${IDS.BOOKING_A}/my-consent`, token: "tok-client-b" });
  assert.equal(res.status, 404, "klien B harus ditolak");
  const foreignWrites = db.writes.filter((w) => ["booking_participants", "consent_audit_logs"].includes(w.table));
  assert.deepEqual(foreignWrites, [], "permintaan pihak tidak berwenang tidak boleh menulis peserta/audit consent");
});

test("Alur 1e: konselor booking yang bukan peserta ditolak tanpa penulisan data", async () => {
  const db = createMockDb();
  const res = await call(db, { path: `/consents/booking/${IDS.BOOKING_A}/my-consent`, token: "tok-counselor-a" });
  assert.equal(res.status, 404);
  assert.deepEqual(db.writes, []);
});

test("Alur 1f: pemilik booking menginisialisasi peserta dan audit mencatat dirinya sebagai aktor", async () => {
  const db = createMockDb();
  const res = await call(db, { path: `/consents/booking/${IDS.BOOKING_A}/my-consent`, token: "tok-client-a" });
  assert.equal(res.status, 200);
  assert.equal(db.tables.booking_participants.length, 1);
  assert.equal(db.tables.booking_participants[0].user_id, IDS.CLIENT_A);
  const registered = db.tables.consent_audit_logs.filter((row) => row.event_type === "participant_registered");
  assert.equal(registered.length, 1);
  assert.equal(registered[0].actor_user_id, IDS.CLIENT_A);
  assert.equal(registered[0].actor_type, "user");
});

test("Alur 1g: anggota kelompok yang terdaftar dengan akunnya tetap dapat membuka consent sendiri", async () => {
  const db = createMockDb();
  const groupBooking = "b0003333-3333-4333-8333-333333333333";
  db.tables.bookings.push({ id: groupBooking, client_id: IDS.CLIENT_A, counselor_id: IDS.COUNSELOR_A, service_type: "group", group_name: "Kelompok", participant_count: 2 });
  db.tables.booking_participants.push(
    { id: crypto.randomUUID(), booking_id: groupBooking, user_id: IDS.CLIENT_A, participant_type: "primary_client", full_name: "User NIM-A001", is_primary: true, is_representative: true, participant_status: "registered" },
    { id: crypto.randomUUID(), booking_id: groupBooking, user_id: IDS.CLIENT_B, participant_type: "group_member", full_name: "User NIM-B002", is_primary: false, is_representative: false, participant_status: "registered" },
  );
  const res = await call(db, { path: `/consents/booking/${groupBooking}/my-consent`, token: "tok-client-b" });
  assert.equal(res.status, 200);
  assert.equal(db.writes.filter((w) => w.table === "booking_participants").length, 0);
});

/** Consent milik klien A dengan status tertentu (relasi booking/peserta ditanam seperti hasil join PostgREST). */
function seedConsent(db, status) {
  const id = crypto.randomUUID();
  db.tables.informed_consents = [{
    id, status, booking_id: IDS.BOOKING_A, booking_participant_id: "p-a", signer_user_id: IDS.CLIENT_A,
    consent_statement_version: "v1", signed_document_storage_path: null,
    booking_participants: { id: "p-a", user_id: IDS.CLIENT_A },
    bookings: { id: IDS.BOOKING_A, client_id: IDS.CLIENT_A, counselor_id: IDS.COUNSELOR_A },
  }];
  return id;
}

test("Alur 1j: status consent yang menolak aksi dijawab 4xx dengan pesan yang bisa dibaca, bukan 500", async () => {
  const cases = [
    { status: "signed", method: "PATCH", suffix: "identity", body: { full_name: "Klien A" }, expect: [409, "CONSENT_ALREADY_SIGNED"] },
    { status: "revoked", method: "PATCH", suffix: "identity", body: { full_name: "Klien A" }, expect: [403, "CONSENT_REVOKED"] },
    { status: "pending", method: "GET", suffix: "document", expect: [400, "CONSENT_NOT_SIGNED"] },
  ];
  for (const c of cases) {
    const db = createMockDb();
    const id = seedConsent(db, c.status);
    const res = await call(db, { method: c.method, path: `/consents/${id}/${c.suffix}`, token: "tok-client-a", body: c.body });
    assert.equal(res.status, c.expect[0], `${c.status} ${c.suffix}: ${JSON.stringify(res.json)}`);
    assert.equal(res.json?.error?.code, c.expect[1]);
    assert.notEqual(res.json?.error?.message, "Terjadi kesalahan pada server.");
    assert.deepEqual(db.writes, []);
  }
});

test("Alur 1d: tanpa token, my-consent ditolak 401", async () => {
  const db = createMockDb();
  const res = await call(db, { path: `/consents/booking/${IDS.BOOKING_A}/my-consent` });
  assert.equal(res.status, 401);
  assert.equal(res.json?.error?.code, "AUTH_REQUIRED");
});

// ---------------------------------------------------------------------------
// Alur 2: Unggah foto profil (POST /profile/photo)
// ---------------------------------------------------------------------------

const png = (bytes) => `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

test("Alur 2a: foto PNG valid tersimpan di folder milik pengguna sendiri", async () => {
  const db = createMockDb();
  const res = await call(db, { method: "POST", path: "/profile/photo", token: "tok-client-a", body: { image_data: png([...PNG_MAGIC, 1, 2, 3]) } });
  assert.equal(res.status, 200);
  assert.equal(db.storage.length, 1);
  assert.ok(db.storage[0].path.startsWith(`${IDS.CLIENT_A}/avatar-`));
  assert.equal(db.storage[0].options.contentType, "image/png");
});

test("Alur 2b: format bukan gambar ditolak 400 tanpa upload", async () => {
  const db = createMockDb();
  const html = `data:text/html;base64,${Buffer.from("<script>alert(1)</script>").toString("base64")}`;
  const res = await call(db, { method: "POST", path: "/profile/photo", token: "tok-client-a", body: { image_data: html } });
  assert.equal(res.status, 400);
  assert.equal(res.json?.error?.code, "INVALID_PHOTO_FORMAT");
  assert.equal(db.storage.length, 0);
});

test("Alur 2c: foto di atas 2 MB ditolak 400 tanpa upload", async () => {
  const db = createMockDb();
  const big = Buffer.alloc(2 * 1024 * 1024 + 1, 0x41);
  PNG_MAGIC.forEach((v, i) => { big[i] = v; });
  const res = await call(db, { method: "POST", path: "/profile/photo", token: "tok-client-a", body: { image_data: png(big) } });
  assert.equal(res.status, 400);
  assert.equal(res.json?.error?.code, "PHOTO_TOO_LARGE");
  assert.equal(db.storage.length, 0);
});

test("Alur 2d: admin tidak dapat mengganti foto (403)", async () => {
  const db = createMockDb();
  const res = await call(db, { method: "POST", path: "/profile/photo", token: "tok-admin", body: { image_data: png(PNG_MAGIC) } });
  assert.equal(res.status, 403);
});

test("Alur 2e: isi file harus cocok dengan MIME yang diklaim (magic bytes)", async () => {
  const db = createMockDb();
  const fake = png(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"));
  const res = await call(db, { method: "POST", path: "/profile/photo", token: "tok-client-a", body: { image_data: fake } });
  assert.equal(res.status, 400, "konten non-PNG berlabel image/png harus ditolak");
  assert.equal(res.json?.error?.code, "INVALID_PHOTO_FORMAT");
  assert.equal(db.storage.length, 0, "file palsu tidak boleh sampai ke storage");
});

test("Alur 2f: JPEG dan WebP asli diterima; PNG berlabel JPEG ditolak", async () => {
  const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]).toString("base64")}`;
  const webp = `data:image/webp;base64,${Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]).toString("base64")}`;
  const mislabeled = `data:image/jpeg;base64,${Buffer.from([...PNG_MAGIC, 1, 2]).toString("base64")}`;
  for (const [image, expected] of [[jpeg, 200], [webp, 200], [mislabeled, 400]]) {
    const res = await call(createMockDb(), { method: "POST", path: "/profile/photo", token: "tok-client-a", body: { image_data: image } });
    assert.equal(res.status, expected, image.slice(0, 24));
  }
});

// ---------------------------------------------------------------------------
// Alur 3: Lupa kata sandi (POST /auth/forgot-password) - anti-enumerasi akun
// ---------------------------------------------------------------------------

function mockPublicAuth() {
  const sent = [];
  setPublicAuthClientForTests({
    auth: {
      async resetPasswordForEmail(email) { sent.push(email); return { data: {}, error: null }; },
    },
  });
  return sent;
}

test("Alur 3a: NIM terdaftar dan tidak terdaftar mendapat jawaban identik pada permintaan pertama", async () => {
  const db = createMockDb();
  const sent = mockPublicAuth();
  const known = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIM-A001" } });
  const unknown = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIM-TIDAK-ADA" } });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(known.json, unknown.json);
  assert.deepEqual(sent, ["client.a@example.test"], "email reset hanya dikirim untuk akun yang ada");
});

test("Alur 3b: permintaan berulang tidak membocorkan apakah NIM terdaftar", async () => {
  const db = createMockDb();
  mockPublicAuth();
  await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIM-B002" } });
  const knownAgain = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIM-B002" } });
  await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIM-FIKTIF-9" } });
  const unknownAgain = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIM-FIKTIF-9" } });
  assert.equal(knownAgain.status, unknownAgain.status, "status permintaan ke-2 harus sama untuk NIM terdaftar dan tidak");
});

test("Alur 3c: NIM lalu email akun yang sama tidak mengungkap keterkaitan keduanya", async () => {
  // Akun berbeda dari 3a/3b karena cooldown disimpan di memori proses.
  const db = createMockDb();
  const sent = mockPublicAuth();
  const viaNim = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "NIP-C002" } });
  const viaEmail = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "counselor.b@example.test" } });
  const otherEmail = await call(db, { method: "POST", path: "/auth/forgot-password", body: { identifier: "bukan.akun@example.test" } });
  assert.equal(viaNim.status, 200);
  assert.deepEqual(viaEmail.json, otherEmail.json, "email akun yang sama dijawab seperti email lain");
  assert.equal(viaEmail.status, otherEmail.status);
  // Input email selalu diteruskan ke Supabase (yang diam-diam mengabaikan email tak terdaftar); yang
  // dicek: akun yang sama tidak dikirimi email kedua dalam masa cooldown.
  assert.equal(sent.filter((email) => email === "counselor.b@example.test").length, 1);
});

// ---------------------------------------------------------------------------
// Alur 4: Catatan sesi konselor (PUT /counselor/sessions/:id/notes)
// ---------------------------------------------------------------------------

const NOTES = { counselor_note: "Catatan uji QA", client_note: "Untuk klien", follow_up: "Tindak lanjut" };

test("Alur 4a: tanpa grant kata sandi riwayat, simpan catatan ditolak 403", async () => {
  const db = createMockDb();
  const res = await call(db, { method: "PUT", path: `/counselor/sessions/${IDS.SESSION_B_DONE}/notes`, token: "tok-counselor-b", body: NOTES });
  assert.equal(res.status, 403);
  assert.equal(res.json?.error?.code, "HISTORY_ACCESS_LOCKED");
  assert.equal(db.tables.session_notes.length, 0);
});

test("Alur 4b: grant milik konselor lain tidak dapat dipakai", async () => {
  const db = createMockDb();
  const grantB = createHistoryGrantToken(IDS.COUNSELOR_B, 600).token;
  const res = await call(db, {
    method: "PUT", path: `/counselor/sessions/${IDS.SESSION_B_DONE}/notes`, token: "tok-counselor-a", body: NOTES,
    headers: { "X-Counselor-History-Grant": grantB },
  });
  assert.equal(res.status, 403);
});

test("Alur 4c: konselor yang tidak menangani sesi mendapat 404 walau grant valid", async () => {
  const db = createMockDb();
  const grantA = createHistoryGrantToken(IDS.COUNSELOR_A, 600).token;
  const res = await call(db, {
    method: "PUT", path: `/counselor/sessions/${IDS.SESSION_B_DONE}/notes`, token: "tok-counselor-a", body: NOTES,
    headers: { "X-Counselor-History-Grant": grantA },
  });
  assert.equal(res.status, 404);
  assert.equal(db.tables.session_notes.length, 0);
});

test("Alur 4d: konselor pemilik menyimpan sekali, simpan kedua ditolak 409 (catatan dikunci)", async () => {
  const db = createMockDb();
  const grantB = createHistoryGrantToken(IDS.COUNSELOR_B, 600).token;
  const opts = { method: "PUT", path: `/counselor/sessions/${IDS.SESSION_B_DONE}/notes`, token: "tok-counselor-b", headers: { "X-Counselor-History-Grant": grantB } };
  const first = await call(db, { ...opts, body: NOTES });
  assert.equal(first.status, 200);
  const second = await call(db, { ...opts, body: { ...NOTES, counselor_note: "Ubah" } });
  assert.equal(second.status, 409);
  assert.equal(second.json?.error?.code, "SESSION_NOTES_LOCKED");
  assert.equal(db.tables.session_notes.length, 1);
});

// ---------------------------------------------------------------------------
// Alur 5: Konfigurasi keamanan saat NODE_ENV tidak di-set (fail-closed)
// ---------------------------------------------------------------------------

const BE_ROOT = new URL("../../", import.meta.url);
const STRIP = [
  "NODE_ENV", "CONSENT_ENCRYPTION_KEY", "SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY", "FONNTE_WEBHOOK_SECRET", "FONNTE_TOKEN", "CRON_SECRET",
  "VERCEL_ENV",
];
const DUMMY_SUPABASE = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_dummy" };

/** Runs a module script in a child process with no be/.env (cwd = tmp) and the listed vars removed. */
function runIsolated(script, extraEnv = {}) {
  const env = { ...process.env };
  for (const key of STRIP) delete env[key];
  Object.assign(env, extraEnv);
  return execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: os.tmpdir(), env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

const FORGE_SCRIPT = `
  import crypto from "node:crypto";
  const { verifyGuestCapabilityToken } = await import(${JSON.stringify(new URL("src/services/consent.service.js", BE_ROOT).href)});
  const devKey = Buffer.from("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "hex");
  const payload = Buffer.from(JSON.stringify({ purpose: "consent_signing", sub: "x", participantId: "x", consentId: "x", bookingId: "x", exp: Math.floor(Date.now() / 1000) + 600 })).toString("base64url");
  const sig = crypto.createHmac("sha256", devKey).update(payload).digest("base64url");
  console.log(verifyGuestCapabilityToken(payload + "." + sig) ? "ACCEPTED" : "REJECTED");
`;

const DEFAULTS_SCRIPT = `
  const { env } = await import(${JSON.stringify(new URL("src/config/env.js", BE_ROOT).href)});
  const { verifyWebhookSecret } = await import(${JSON.stringify(new URL("src/routes/webhook.routes.js", BE_ROOT).href)});
  console.log(JSON.stringify({ nodeEnv: env.NODE_ENV, webhookWithoutSecret: verifyWebhookSecret({ headers: {}, query: {} }) }));
`;

test("Alur 5a: NODE_ENV=production tanpa CONSENT_ENCRYPTION_KEY gagal start (fail-closed)", () => {
  assert.throws(
    () => runIsolated(FORGE_SCRIPT, { NODE_ENV: "production", ...DUMMY_SUPABASE }),
    /CONSENT_ENCRYPTION_KEY/,
  );
});

test("Alur 5b: tanpa NODE_ENV dan tanpa konfigurasi, backend menolak start (default production)", () => {
  assert.throws(() => runIsolated(FORGE_SCRIPT), /CONSENT_ENCRYPTION_KEY wajib/);
});

test("Alur 5c: tanpa NODE_ENV eksplisit, mode production aktif dan token tamu berkunci dev publik ditolak", () => {
  const key = crypto.randomBytes(32).toString("hex");
  assert.equal(runIsolated(FORGE_SCRIPT, { ...DUMMY_SUPABASE, CONSENT_ENCRYPTION_KEY: key }), "REJECTED");
  const defaults = JSON.parse(runIsolated(DEFAULTS_SCRIPT, { ...DUMMY_SUPABASE, CONSENT_ENCRYPTION_KEY: key }));
  // Production juga berarti cookie tamu Secure dan webhook tanpa secret ditolak.
  assert.deepEqual(defaults, { nodeEnv: "production", webhookWithoutSecret: false });
});

test("Alur 5d: NODE_ENV=development tanpa kunci tidak memakai kunci dev publik", () => {
  assert.equal(runIsolated(FORGE_SCRIPT, { NODE_ENV: "development" }), "REJECTED");
});

test("Alur 5e: deployment production Vercel dengan NODE_ENV=development menolak start", () => {
  assert.throws(
    () => runIsolated(FORGE_SCRIPT, { NODE_ENV: "development", VERCEL_ENV: "production" }),
    /NODE_ENV=production/,
  );
});

// ---------------------------------------------------------------------------
// Alur 6: Webhook Fonnte (QA-16) dan hak eksekusi RPC klaim undangan (QA-15)
// ---------------------------------------------------------------------------

const WEBHOOK_SECRET_SCRIPT = `
  const { verifyWebhookSecret } = await import(${JSON.stringify(new URL("src/routes/webhook.routes.js", BE_ROOT).href)});
  const check = (headers, query) => verifyWebhookSecret({ headers, query });
  console.log(JSON.stringify({
    queryOk: check({}, { secret: "fonnte-secret-123" }),
    queryWrong: check({}, { secret: "fonnte-secret-999" }),
    queryArray: check({}, { secret: ["fonnte-secret-123", "x"] }),
    missing: check({}, {}),
    headerOk: check({ "x-fonnte-secret": "fonnte-secret-123" }, {}),
  }));
`;

test("Alur 6a: secret webhook lewat ?secret= tetap diterima (Fonnte tidak bisa kirim header), salah/kosong ditolak", () => {
  const key = crypto.randomBytes(32).toString("hex");
  const result = JSON.parse(runIsolated(WEBHOOK_SECRET_SCRIPT, {
    ...DUMMY_SUPABASE,
    NODE_ENV: "production",
    CONSENT_ENCRYPTION_KEY: key,
    FONNTE_WEBHOOK_SECRET: "fonnte-secret-123",
  }));
  assert.deepEqual(result, { queryOk: true, queryWrong: false, queryArray: false, missing: false, headerOk: true });
});

test("Alur 6b: migrasi QA-15 mencabut eksekusi RPC klaim undangan dari authenticated", async () => {
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile(new URL("../supabase/migrations/20261207120000_sicare_restrict_claim_invitation_rpc.sql", BE_ROOT), "utf8");
  const statements = sql.replace(/--.*$/gm, "");
  assert.match(
    statements,
    /revoke all on function public\.sicare_claim_consent_invitation\(text, uuid\) from public, anon, authenticated;/,
  );
  assert.match(statements, /grant execute on function public\.sicare_claim_consent_invitation\(text, uuid\) to service_role;/);
  assert.doesNotMatch(statements, /grant[^;]*sicare_claim_consent_invitation[^;]*authenticated/);
});
