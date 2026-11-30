import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HttpError } from "../../src/lib/http.js";
import { registerSchema } from "../../src/validators/auth.validator.js";
import { clientBiodataSchema } from "../../src/validators/profile.validator.js";
import {
  biodataToConsentIdentity,
  getClientBiodata,
  hasBiodataInput,
  loadDetailsForPrefill,
  saveClientBiodata,
} from "../../src/services/clientBiodata.service.js";
import { saveRegistrationBiodata } from "../../src/services/auth.service.js";
import { prefillParticipantFromProfile } from "../../src/controllers/consent.controller.js";

/** Minimal Supabase-like client that records calls and serves one row per table. */
function recordingClient({ rows = {}, errors = {} } = {}) {
  const calls = [];
  return {
    calls,
    from(table) {
      const call = { table, op: "select", filters: {} };
      calls.push(call);
      const result = () => {
        if (errors[table]) return { data: null, error: errors[table] };
        return { data: call.op === "select" ? rows[table] ?? null : null, error: null };
      };
      const builder = {
        select(columns) { call.columns = columns; return builder; },
        eq(column, value) { call.filters[column] = value; return builder; },
        maybeSingle() { return Promise.resolve(result()); },
        upsert(payload, options) { call.op = "upsert"; call.payload = payload; call.options = options; return builder; },
        update(payload) { call.op = "update"; call.payload = payload; return builder; },
        then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
      };
      return builder;
    },
  };
}

test("biodata schema normalizes blanks to null and validates dates", () => {
  const parsed = clientBiodataSchema.parse({ birthplace: "  Manado ", religion: "  ", date_of_birth: "2004-02-29" });
  assert.equal(parsed.birthplace, "Manado");
  assert.equal(parsed.religion, null);
  assert.equal(parsed.date_of_birth, "2004-02-29");

  assert.equal(clientBiodataSchema.safeParse({ date_of_birth: "2003-02-29" }).success, false, "non-existent date");
  assert.equal(clientBiodataSchema.safeParse({ date_of_birth: "29-02-2004" }).success, false, "wrong format");
  assert.equal(clientBiodataSchema.safeParse({ date_of_birth: "2999-01-01" }).success, false, "future date");
  assert.equal(clientBiodataSchema.safeParse({ gender: "Laki-laki" }).success, false, "profile gender values only");
  assert.equal(clientBiodataSchema.safeParse({ nik: "123" }).success, false, "unknown fields rejected");
  assert.equal(clientBiodataSchema.safeParse({ address: "x".repeat(301) }).success, false, "address max 300");
});

test("register payload accepts optional biodata", () => {
  const base = {
    email: "24013037@unikadelasalle.ac.id",
    password: "Sicare#2026",
    full_name: "Klien Uji",
  };
  assert.equal(registerSchema.safeParse(base).success, true);
  const withBiodata = registerSchema.parse({
    ...base,
    biodata: { gender: "female", birthplace: "Tomohon", date_of_birth: "2005-01-10", address: "Jl. Uji 1" },
  });
  assert.equal(withBiodata.biodata.gender, "female");
  assert.equal(registerSchema.safeParse({ ...base, biodata: { religion: "x".repeat(51) } }).success, false);
});

test("hasBiodataInput treats null as an intentional clear but ignores undefined", () => {
  assert.equal(hasBiodataInput({}), false);
  assert.equal(hasBiodataInput({ religion: undefined }), false);
  assert.equal(hasBiodataInput({ religion: null }), true);
  assert.equal(hasBiodataInput({ gender: "male" }), true);
});

test("saveClientBiodata upserts only submitted detail fields and stores gender on the profile", async () => {
  const client = recordingClient();
  const written = await saveClientBiodata(client, "user-1", {
    birthplace: "Manado",
    religion: null,
    gender: "male",
  });

  assert.deepEqual(written, ["birthplace", "religion", "gender"]);
  const upsert = client.calls.find((call) => call.op === "upsert");
  assert.equal(upsert.table, "client_profile");
  assert.deepEqual(upsert.payload, { profile_id: "user-1", birthplace: "Manado", religion: null });
  assert.deepEqual(upsert.options, { onConflict: "profile_id" });
  const update = client.calls.find((call) => call.op === "update");
  assert.equal(update.table, "profiles");
  assert.deepEqual(update.payload, { gender: "male" });
  assert.deepEqual(update.filters, { id: "user-1" });
});

test("missing biodata table surfaces as BIODATA_NOT_AVAILABLE", async () => {
  const client = recordingClient({ errors: { client_profile: { code: "PGRST205" } } });
  await assert.rejects(
    () => saveClientBiodata(client, "user-1", { address: "Jl. Uji" }),
    (error) => error instanceof HttpError && error.status === 503 && error.code === "BIODATA_NOT_AVAILABLE",
  );
});

test("getClientBiodata returns every field with nulls for missing values", async () => {
  const client = recordingClient({ rows: { client_profile: { birthplace: "Manado", updated_at: "2026-11-29T00:00:00Z" } } });
  const dto = await getClientBiodata(client, { id: "user-1", gender: "female" });
  assert.deepEqual(dto, {
    gender: "female",
    birthplace: "Manado",
    date_of_birth: null,
    religion: null,
    address: null,
    faculty: null,
    study_program: null,
    education: null,
    updated_at: "2026-11-29T00:00:00Z",
  });
  assert.deepEqual(client.calls[0].filters, { profile_id: "user-1" });
});

test("registration biodata failure does not throw and is reported", async () => {
  assert.deepEqual(await saveRegistrationBiodata(recordingClient(), "u1", undefined), { saved: null });
  assert.deepEqual(await saveRegistrationBiodata(recordingClient(), "u1", { gender: "male" }), { saved: null }, "gender alone is saved with the profile");
  assert.deepEqual(await saveRegistrationBiodata(recordingClient(), "u1", { birthplace: "Manado" }), { saved: true });

  const originalError = console.error;
  console.error = () => {};
  try {
    const failing = recordingClient({ errors: { client_profile: { code: "23514" } } });
    assert.deepEqual(await saveRegistrationBiodata(failing, "u1", { birthplace: "Manado" }), { saved: false });
  } finally {
    console.error = originalError;
  }
});

test("prefill load failure is swallowed so the consent flow continues", async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const failing = recordingClient({ errors: { client_profile: { code: "42P01" } } });
    assert.equal(await loadDetailsForPrefill(failing, "u1"), null);
  } finally {
    console.error = originalError;
  }
});

test("consent prefill uses the signer's own biodata without overwriting entered values", () => {
  const participant = { user_id: "u1", full_name: "Nama Peserta", birthplace: "Bitung", religion: "", address: null, faculty: null };
  const profile = { full_name: "Nama Profil", identity_code: "22013001", gender: "male", phone_e164: "+6281200000000" };
  const details = {
    birthplace: "Manado",
    date_of_birth: "2004-05-06",
    religion: "Katolik",
    address: "Jl. Uji 2",
    faculty: "Teknik",
    study_program: "Teknik Informatika",
    education: "SMA/Sederajat",
  };

  const result = prefillParticipantFromProfile(participant, profile, details);

  assert.equal(result.birthplace, "Bitung", "participant value wins");
  assert.equal(result.religion, "Katolik", "blank participant value is filled");
  assert.equal(result.address, "Jl. Uji 2");
  assert.equal(result.date_of_birth, "2004-05-06");
  assert.equal(result.faculty, "Teknik");
  assert.equal(result.study_program, "Teknik Informatika");
  assert.equal(result.education, "SMA/Sederajat");
  assert.equal(result.gender, "Laki-laki");
  assert.equal(participant.religion, "", "input object is not mutated");
});

test("biodataToConsentIdentity maps gender to consent labels and never guesses", () => {
  assert.equal(biodataToConsentIdentity({ gender: "female" }, null).gender, "Perempuan");
  assert.equal(biodataToConsentIdentity({ gender: null }, null).gender, null);
  assert.equal(biodataToConsentIdentity({ gender: "other" }, null).gender, null);
});

test("client_profile_details migration keeps biodata backend-only", () => {
  const sql = readFileSync(
    new URL("../../../supabase/migrations/20261129120000_sicare_client_profile_details.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /create table if not exists public\.client_profile_details/);
  assert.match(sql, /references public\.profiles \(id\) on delete cascade/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on table public\.client_profile_details from public, anon, authenticated/);
  assert.doesNotMatch(sql, /create policy/i, "no direct client access policy");
  assert.doesNotMatch(sql, /grant [^;]* to (anon|authenticated)/i);
});

test("client_profile rename migration keeps biodata backend-only", () => {
  const sql = readFileSync(
    new URL("../../../supabase/migrations/20261130120000_sicare_rename_client_profile.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /alter table public\.client_profile_details rename to client_profile/);
  assert.match(sql, /alter table public\.client_profile enable row level security/);
  assert.match(sql, /revoke all on table public\.client_profile from public, anon, authenticated/);
  assert.doesNotMatch(sql, /create policy/i, "no direct client access policy");
  assert.doesNotMatch(sql, /grant [^;]* to (anon|authenticated)/i);
});
