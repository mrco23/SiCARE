import crypto from "node:crypto";
import { Router } from "express";
import { env } from "../config/env.js";
import { asyncHandler } from "../lib/http.js";
import { webhookController } from "../controllers/webhook.controller.js";

const router = Router();

/**
 * Constant-time string comparison to prevent timing attacks on webhook secret verification.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
export function timingSafeEqualString(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies webhook secret if configured.
 * Checks header (x-fonnte-secret, x-webhook-secret, authorization) or query param ?secret=
 *
 * The query param must stay (QA-16, reviewed 2026-12-07): Fonnte takes only a webhook URL per
 * device and documents no custom headers or request signing (docs.fonnte.com/webhook-url,
 * /webhook-update-message-status), so `?secret=` in the configured URL is the only way it can
 * authenticate. The cost is that the secret can appear in platform request logs; a leaked secret
 * only lets someone change the status of outbox rows whose provider message ID they already know.
 * Rotate FONNTE_WEBHOOK_SECRET (and the URL in Fonnte) if it leaks.
 * @param {import("express").Request} request
 * @returns {boolean}
 */
export function verifyWebhookSecret(request) {
  const configuredSecret = env.FONNTE_WEBHOOK_SECRET;
  // Without a configured secret only non-production environments accept status callbacks;
  // production fails closed so nobody can forge delivery statuses.
  if (!configuredSecret) return env.NODE_ENV !== "production";

  const incomingSecret =
    request.headers["x-fonnte-secret"] ||
    request.headers["x-webhook-secret"] ||
    request.headers.authorization?.replace(/^Bearer\s+/i, "") ||
    request.query.secret;

  if (!incomingSecret || typeof incomingSecret !== "string") return false;
  return timingSafeEqualString(incomingSecret, configuredSecret);
}

router.post("/fonnte/message-status", asyncHandler(webhookController.handleFonnteStatus));

export default router;
