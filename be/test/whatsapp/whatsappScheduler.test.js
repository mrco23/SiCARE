import assert from "node:assert/strict";
import { test } from "node:test";
import { scanUpcomingSessionsAndEnqueueReminders } from "../../src/workers/whatsapp.scheduler.js";
import { witaMorning } from "../../src/services/whatsappOutbox.service.js";

test("scanUpcomingSessionsAndEnqueueReminders generates H-1 and Day-of reminders for upcoming confirmed sessions", async () => {
  // 10.00 WITA, tiga hari lagi: semua pengingat (H-1 07.00, pagi hari H 07.00, 1 jam sebelum) masih di masa depan.
  const startMs = witaMorning(Date.now() + 3 * 24 * 60 * 60 * 1000, 0).getTime() + 3 * 60 * 60 * 1000;
  const futureDate = new Date(startMs).toISOString();
  const futureEndDate = new Date(startMs + 60 * 60 * 1000).toISOString();

  const sessions = [
    {
      id: "sess-1",
      booking_id: "book-1",
      counselor_id: "counselor-1",
      starts_at: futureDate,
      ends_at: futureEndDate,
      status: "scheduled",
      format: "offline",
      room: "Ruang 102",
      bookings: {
        id: "book-1",
        client_id: "client-1",
        counselor_id: "counselor-1",
        status: "confirmed",
        starts_at: futureDate,
        ends_at: futureEndDate,
      },
    },
  ];

  const enqueuedRows = [];
  const profileLookups = [];
  const mockClient = {
    from(table) {
      if (table === "counseling_sessions") {
        return {
          select() {
            return {
              eq() {
                return {
                  gte() {
                    return {
                      lte() {
                        return {
                          order: async () => ({ data: sessions, error: null }),
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      if (table === "profiles") {
        return {
          select() {
            return {
              in: async (column, ids) => {
                profileLookups.push({ table, column, ids });
                return { data: [{ id: "client-1", full_name: "Mahasiswa A" }], error: null };
              },
            };
          },
        };
      }
      if (table === "counselor_profiles") {
        return {
          select() {
            return {
              in: async (column, ids) => {
                profileLookups.push({ table, column, ids });
                return { data: [{ profile_id: "counselor-1", public_name: "Konselor B" }], error: null };
              },
            };
          },
        };
      }
      if (table === "whatsapp_outbox") {
        const existingCheck = {
          eq: () => existingCheck,
          gte: () => existingCheck,
          lt: () => existingCheck,
          limit: async () => ({ data: [], error: null }),
        };
        return {
          select: () => existingCheck,
          insert(row) {
            enqueuedRows.push(row);
            return {
              select: () => ({
                maybeSingle: async () => ({ data: { id: "rem-" + enqueuedRows.length }, error: null }),
              }),
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const result = await scanUpcomingSessionsAndEnqueueReminders({
    supabaseClient: mockClient,
    lookaheadDays: 7,
  });

  assert.equal(result.scannedSessions, 1);
  // 2 recipients (client + counselor) * 3 reminders (H-1 07.00, pagi hari H 07.00, 1 jam sebelum) = 6
  assert.equal(result.enqueuedReminders, 6);
  assert.equal(enqueuedRows.length, 6);

  const h1Rows = enqueuedRows.filter((r) => r.message_type === "reminder_h1");
  const dayOfRows = enqueuedRows.filter((r) => r.message_type === "reminder_day_of");
  assert.equal(h1Rows.length, 2);
  assert.equal(dayOfRows.length, 2);

  assert.deepEqual(profileLookups, [
    { table: "profiles", column: "id", ids: ["client-1"] },
    { table: "counselor_profiles", column: "profile_id", ids: ["counselor-1"] },
  ]);
  for (const row of enqueuedRows) {
    assert.deepEqual(
      [row.payload.recipient_name, row.payload.partner_name].sort(),
      ["Konselor B", "Mahasiswa A"],
    );
  }
});

test("scanUpcomingSessionsAndEnqueueReminders cancels obsolete reminders for cancelled bookings", async () => {
  const sessions = [
    {
      id: "sess-2",
      booking_id: "book-cancelled",
      counselor_id: "counselor-1",
      starts_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      ends_at: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString(),
      status: "scheduled",
      bookings: {
        id: "book-cancelled",
        client_id: "client-1",
        counselor_id: "counselor-1",
        status: "cancelled", // CANCELLED
      },
    },
  ];

  let cancelCalled = false;
  const mockClient = {
    from(table) {
      if (table === "counseling_sessions") {
        return {
          select() {
            return {
              eq() {
                return {
                  gte() {
                    return {
                      lte() {
                        return {
                          order: async () => ({ data: sessions, error: null }),
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      if (table === "whatsapp_outbox") {
        return {
          update() {
            return {
              eq(col, val) {
                assert.equal(val, "book-cancelled");
                return {
                  in() {
                    return {
                      in() {
                        cancelCalled = true;
                        return {
                          select: async () => ({ data: [{ id: "c1" }], error: null }),
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const result = await scanUpcomingSessionsAndEnqueueReminders({
    supabaseClient: mockClient,
  });

  assert.equal(result.scannedSessions, 1);
  assert.equal(result.enqueuedReminders, 0);
  assert.equal(result.cleanedReminders, 1);
  assert.equal(cancelCalled, true);
});
