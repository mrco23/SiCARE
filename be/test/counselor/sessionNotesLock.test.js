import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { setSupabaseAdminClientForTests } from "../../src/config/supabase.js";
import { counselorSessionReportService } from "../../src/services/counselor/sessionReport.service.js";
import { sessionService } from "../../src/services/session.service.js";

/** Chainable mock: each table returns rows from `tables[name]`; records inserts. */
function mockDb(tables, { insertError = null } = {}) {
  const inserts = [];
  const db = {
    inserts,
    from(table) {
      const rows = tables[table] ?? [];
      const filters = [];
      const query = {
        select: () => query,
        eq: (column, value) => {
          filters.push([column, value]);
          return query;
        },
        in: () => query,
        order: () => query,
        limit: () => query,
        maybeSingle: async () => ({
          data: rows.find((row) => filters.every(([c, v]) => row[c] === v)) ?? null,
          error: null,
        }),
        insert: (row) => {
          inserts.push({ table, row });
          return {
            select: () => ({
              single: async () => (insertError ? { data: null, error: insertError } : { data: row, error: null }),
            }),
            then: (resolve) => resolve({ error: null }),
          };
        },
        upsert: () => {
          throw new Error("notes must not be upserted from the history editor");
        },
      };
      return query;
    },
  };
  return db;
}

const completedSession = {
  id: "11111111-1111-1111-1111-111111111111",
  booking_id: "b-1",
  counselor_id: "counselor-1",
  status: "completed",
};
const input = { counselor_note: "Catatan", client_note: "Untuk klien", follow_up: null };

test("saved session notes are locked (409 SESSION_NOTES_LOCKED)", async () => {
  setSupabaseAdminClientForTests(
    mockDb({
      counseling_sessions: [completedSession],
      session_notes: [{ session_id: completedSession.id }],
    }),
  );
  try {
    await assert.rejects(
      counselorSessionReportService.saveNotes("counselor-1", completedSession.id, input),
      (e) => e.status === 409 && e.code === "SESSION_NOTES_LOCKED",
    );
  } finally {
    setSupabaseAdminClientForTests(null);
  }
});

test("a completed session without notes can be filled once; a concurrent duplicate is rejected", async () => {
  const db = mockDb({ counseling_sessions: [completedSession], session_notes: [] });
  setSupabaseAdminClientForTests(db);
  try {
    const saved = await counselorSessionReportService.saveNotes("counselor-1", completedSession.id, input);
    assert.equal(saved.client_note, "Untuk klien");
    assert.ok(db.inserts.some((i) => i.table === "session_notes"));
  } finally {
    setSupabaseAdminClientForTests(null);
  }

  setSupabaseAdminClientForTests(
    mockDb({ counseling_sessions: [completedSession], session_notes: [] }, { insertError: { code: "23505", message: "duplicate" } }),
  );
  try {
    await assert.rejects(
      counselorSessionReportService.saveNotes("counselor-1", completedSession.id, input),
      (e) => e.status === 409 && e.code === "SESSION_NOTES_LOCKED",
    );
  } finally {
    setSupabaseAdminClientForTests(null);
  }
});

test("client session detail includes only client_note and follow_up for completed sessions", async () => {
  const db = mockDb({
    counseling_sessions: [completedSession],
    bookings: [{ id: "b-1", client_id: "client-1", counselor_id: "counselor-1" }],
    session_notes: [
      { session_id: completedSession.id, counselor_note: "RAHASIA", client_note: "Untuk klien", follow_up: "Minggu depan" },
    ],
  });
  setSupabaseAdminClientForTests(db);
  try {
    const detail = await sessionService.getSessionDetail({
      authProfile: { id: "client-1", app_role: "client" },
      sessionId: completedSession.id,
    });
    assert.deepEqual(detail.client_notes, { client_note: "Untuk klien", follow_up: "Minggu depan" });
    assert.doesNotMatch(JSON.stringify(detail), /RAHASIA/);
  } finally {
    setSupabaseAdminClientForTests(null);
  }

  const source = readFileSync(new URL("../../src/services/session.service.js", import.meta.url), "utf8");
  const detailPart = source.slice(source.indexOf("async getSessionDetail"), source.indexOf("async transitionSession"));
  assert.match(detailPart, /\.select\("client_note,follow_up"\)/);
  assert.doesNotMatch(detailPart, /counselor_note/);
});

test("counselor history returns intake answers for the counselor's own bookings", () => {
  const source = readFileSync(new URL("../../src/controllers/counselor/historyCredential.controller.js", import.meta.url), "utf8");
  assert.match(source, /\.from\("booking_intakes"\)/);
  assert.match(source, /b\.counselor_id === req\.auth\.user\.id/);
  assert.match(source, /intake_answers: intakeAnswers/);
});
