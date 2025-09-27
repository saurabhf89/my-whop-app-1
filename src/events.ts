import { Router, Request, Response } from "express";
import { getRecentEvents } from "./db";

const router = Router();

router.get("/recent", (req: Request, res: Response) => {
  const merchant = req.query.merchant as string | undefined;
  const limit = Number(req.query.limit || 10);
  const rows = getRecentEvents(merchant, limit);

  const safe = rows.map((r) => ({
    product_id: r.product_id,
    display_name: r.display_name,
    amount: r.amount,
    currency: r.currency,
    received_at: r.received_at
  }));

  return res.json({ ok: true, events: safe });
});

export default router;
