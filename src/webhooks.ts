/**
 * webhooks.ts
 * Webhook receiver for Whop.
 * - mounted at /api/webhook/whop (see server.ts)
 * - expects raw body attached at req.rawBody
 * - for dev set WHOP_DISABLE_SIGNATURE_CHECK=true, then you can test with curl
 */

import { Router, Request, Response } from "express";
import crypto from "crypto";
import { upsertEvent } from "./db";

const router = Router();

// header names Whop might use for signatures (we check a few)
const POSSIBLE_SIGNATURE_HEADERS = ["x-whop-signature", "whop-signature", "x-signature"];

function computeHmacHex(secret: string, rawBody: Buffer) {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

router.post("/", async (req: Request, res: Response) => {
  console.log(">>> webhook handler invoked");

  const rawBody = (req as any).rawBody as Buffer | undefined;
  const disableCheck = process.env.WHOP_DISABLE_SIGNATURE_CHECK === "true";

  if (!rawBody) {
    console.log("Missing rawBody - ensure express.raw was mounted for this route");
    return res.status(400).json({ ok: false, error: "Missing raw body" });
  }

  // Signature check (disabled in dev via env)
  if (!disableCheck) {
    const secret = process.env.WHOP_WEBHOOK_SECRET || "";
    if (!secret) {
      console.log("WHOP_WEBHOOK_SECRET not set in env");
      return res.status(500).json({ ok: false, error: "Server misconfigured: missing webhook secret" });
    }
    const sigHeader = POSSIBLE_SIGNATURE_HEADERS.map((h) => req.headers[h]).find(Boolean) as string | undefined;
    if (!sigHeader) {
      console.log("Missing signature header in request");
      return res.status(401).json({ ok: false, error: "Missing signature header" });
    }
    const expected = computeHmacHex(secret, rawBody);
    const ok = sigHeader.length === expected.length && crypto.timingSafeEqual(Buffer.from(sigHeader, "utf8"), Buffer.from(expected, "utf8"));
    if (!ok) {
      console.log("Signature mismatch (expected != incoming)");
      return res.status(401).json({ ok: false, error: "Invalid signature" });
    }
  } else {
    console.log("Signature verification disabled (WHOP_DISABLE_SIGNATURE_CHECK=true)");
  }

  // Parse payload
  let body: any;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
  } catch (err) {
    console.log("Invalid JSON payload", err);
    return res.status(400).json({ ok: false, error: "Invalid JSON" });
  }

  console.log("Event:", body.action || body.type || "n/a");

  // Detect payment success events (defensive)
  const eventName = (body.action || body.type || "").toString().toLowerCase();
  const data = body.data || body.payload || {};

  if (eventName.includes("payment") && eventName.includes("succeed")) {
    // Extract fields defensively
    const event_id = body.id || data.receipt_id || `evt_${Date.now()}`;
    const merchant_id = data.company_id || data.experience_id || null;
    const product_id = data.product_id || data.resource_id || null;
    const display_name = (data.metadata && data.metadata.product_name) || data.product_name || data.resource_name || null;
    const amount_raw = data.amount_after_fees ?? data.final_amount ?? data.amount_paid ?? null;
    const amount = amount_raw != null ? (Number(amount_raw) / 100 || Number(amount_raw)) : null;
    const currency = data.currency || "USD";

    const row = upsertEvent({
      event_id,
      merchant_id: merchant_id || undefined,
      product_id: product_id || undefined,
      display_name: display_name || undefined,
      amount,
      currency,
      payload: body
    });

    console.log("Inserted event:", !!row, row ? { event_id: row.event_id } : {});
    return res.json({ ok: true, stored: !!row });
  }

  // fallback: store raw event for analysis
  const fallbackId = body.id || `evt_fallback_${Date.now()}`;
  upsertEvent({
    event_id: fallbackId,
    merchant_id: (data && (data.company_id || data.experience_id)) || undefined,
    product_id: undefined,
    display_name: `event:${body.action || body.type || "unknown"}`,
    amount: null,
    currency: null,
    payload: body
  });

  return res.json({ ok: true, note: "fallback stored" });
});

export default router;
