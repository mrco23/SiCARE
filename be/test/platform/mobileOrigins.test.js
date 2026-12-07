import assert from "node:assert/strict";
import { after, before, test } from "node:test";

// Diatur sebelum app/env dimuat; dotenv tidak menimpa variabel yang sudah ada.
// node --test menjalankan tiap file pada proses terpisah, jadi nilai ini tidak bocor ke tes lain.
process.env.FRONTEND_ORIGINS = "http://localhost:5173";
process.env.MOBILE_ORIGINS = "https://localhost, capacitor://localhost";
process.env.APP_BASE_URL = "https://sicare.example";

const { env } = await import("../../src/config/env.js");
const { default: app } = await import("../../app.js");
const { getTrustedConfirmationCallbackUrl, getTrustedPasswordResetUrl } = await import(
  "../../src/services/auth.service.js"
);

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

test("MOBILE_ORIGINS is parsed separately from FRONTEND_ORIGINS and merged only for CORS", () => {
  assert.deepEqual(env.frontendOrigins, ["http://localhost:5173"]);
  assert.deepEqual(env.mobileOrigins, ["https://localhost", "capacitor://localhost"]);
  assert.deepEqual(env.corsOrigins, ["http://localhost:5173", "https://localhost", "capacitor://localhost"]);
});

test("mobile WebView origins get credentialed CORS like web origins", async () => {
  for (const origin of ["https://localhost", "capacitor://localhost", "http://localhost:5173"]) {
    const preflight = await fetch(`${baseUrl}/api/v1/consents/guest/me/sign`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,authorization",
      },
    });
    assert.equal(preflight.status, 204, origin);
    assert.equal(preflight.headers.get("access-control-allow-origin"), origin, origin);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true", origin);
  }

  const untrusted = await fetch(`${baseUrl}/api/v1/health`, { headers: { Origin: "http://localhost" } });
  assert.equal(untrusted.status, 403);
});

test("mobile origins are never used as the base URL of email links", () => {
  const fromMobile = { headers: { origin: "https://localhost" } };
  assert.equal(getTrustedConfirmationCallbackUrl(fromMobile), "https://sicare.example/auth/confirmed");
  assert.equal(getTrustedPasswordResetUrl(fromMobile), "https://sicare.example/auth/reset-password");

  const fromWeb = { headers: { origin: "http://localhost:5173" } };
  assert.equal(getTrustedConfirmationCallbackUrl(fromWeb), "http://localhost:5173/auth/confirmed");
});
