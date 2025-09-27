/**
 * db.ts
 * simple local persistence (SQLite) for received events
 */

import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DB_FILE = process.env.DB_FILE || "./data/events.sqlite";

const dir = path.dirname(DB_FILE);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const db = new Database(DB_FILE);

// create table
db.prepare(
  `CREATE TABLE IF NOT EXISTS purchase_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id TEXT UNIQUE,
    merchant_id TEXT,
    product_id TEXT,
    display_name TEXT,
    amount REAL,
    currency TEXT,
    received_at INTEGER,
    payload TEXT
  )`
).run();

export type PurchaseEventRow = {
  id: number;
  event_id: string | null;
  merchant_id: string | null;
  product_id: string | null;
  display_name: string | null;
  amount: number | null;
  currency: string | null;
  received_at: number;
  payload: string;
};

export function upsertEvent({
  event_id,
  merchant_id,
  product_id,
  display_name,
  amount,
  currency,
  payload
}: {
  event_id: string;
  merchant_id?: string;
  product_id?: string;
  display_name?: string;
  amount?: number | null;
  currency?: string | null;
  payload: object;
}) {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO purchase_events
      (event_id, merchant_id, product_id, display_name, amount, currency, received_at, payload)
      VALUES (@event_id, @merchant_id, @product_id, @display_name, @amount, @currency, @received_at, @payload)`
  );

  stmt.run({
    event_id,
    merchant_id: merchant_id || null,
    product_id: product_id || null,
    display_name: display_name || null,
    amount: amount ?? null,
    currency: currency ?? null,
    received_at: Date.now(),
    payload: JSON.stringify(payload)
  });

  return db.prepare("SELECT * FROM purchase_events WHERE event_id = ?").get(event_id) as PurchaseEventRow | undefined;
}

export function getRecentEvents(merchant_id: string | undefined, limit = 10) {
  if (!merchant_id) {
    return db.prepare("SELECT * FROM purchase_events ORDER BY received_at DESC LIMIT ?").all(limit) as PurchaseEventRow[];
  }
  return db.prepare("SELECT * FROM purchase_events WHERE merchant_id = ? ORDER BY received_at DESC LIMIT ?").all(merchant_id, limit) as PurchaseEventRow[];
}
