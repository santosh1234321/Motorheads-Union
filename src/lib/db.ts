import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seed } from "./seed";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "motorheads.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, state TEXT NOT NULL,
  car_road_tax REAL NOT NULL, bike_road_tax REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK (type IN ('car','bike')),
  brand TEXT NOT NULL, model TEXT NOT NULL, variant TEXT NOT NULL,
  body TEXT NOT NULL, fuel TEXT NOT NULL, transmission TEXT NOT NULL,
  ex_showroom INTEGER NOT NULL, tagline TEXT
);
CREATE TABLE IF NOT EXISTS dealers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, city_id TEXT NOT NULL REFERENCES cities(id),
  area TEXT NOT NULL, vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('car','bike')), brands TEXT NOT NULL, rating REAL NOT NULL, deals_closed INTEGER NOT NULL DEFAULT 0,
  email TEXT NOT NULL, address TEXT NOT NULL, hours TEXT NOT NULL, reply_hours INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pools (
  id TEXT PRIMARY KEY, vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
  city_id TEXT NOT NULL REFERENCES cities(id),
  target_size INTEGER NOT NULL, -- preferred group size; more is fine
  min_size INTEGER NOT NULL,    -- dealers may quote once this many buyers have joined
  status TEXT NOT NULL DEFAULT 'forming' CHECK (status IN ('forming','bidding','closed')),
  buy_within_days INTEGER NOT NULL DEFAULT 30, color_flexible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY, pool_id TEXT NOT NULL REFERENCES pools(id),
  name TEXT NOT NULL, token_paid INTEGER NOT NULL DEFAULT 0, finance_ready INTEGER NOT NULL DEFAULT 0,
  opted_quote_id TEXT, joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  -- How close this buyer is to purchasing; lets serious buyers find each other in the group chat.
  intent TEXT NOT NULL DEFAULT 'exploring' CHECK (intent IN ('exploring','serious','ready')),
  -- Same person across pools (one browser = one key in the demo).
  user_key TEXT,
  -- Has an old vehicle to exchange (dealers price the trade-in separately).
  trade_in INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS members_user ON members (user_key);
-- Pool group chat: buyers talking to each other. member_id is NULL for system events.
CREATE TABLE IF NOT EXISTS forum_posts (
  id TEXT PRIMARY KEY, pool_id TEXT NOT NULL REFERENCES pools(id), member_id TEXT REFERENCES members(id),
  kind TEXT NOT NULL DEFAULT 'post' CHECK (kind IN ('post','system')), body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS forum_pool ON forum_posts (pool_id, created_at);
-- "Book together": a proposed day when the group's serious buyers all book with one dealer.
CREATE TABLE IF NOT EXISTS booking_days (
  id TEXT PRIMARY KEY, pool_id TEXT NOT NULL REFERENCES pools(id), day TEXT NOT NULL,
  dealer_id TEXT REFERENCES dealers(id), proposed_by TEXT REFERENCES members(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS booking_rsvps (
  booking_id TEXT NOT NULL REFERENCES booking_days(id), member_id TEXT NOT NULL REFERENCES members(id),
  PRIMARY KEY (booking_id, member_id)
);
CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY, pool_id TEXT NOT NULL REFERENCES pools(id),
  dealer_id TEXT NOT NULL REFERENCES dealers(id), round INTEGER NOT NULL DEFAULT 1,
  raw_text TEXT, line_items TEXT NOT NULL, freebies TEXT NOT NULL DEFAULT '[]',
  waiting_weeks INTEGER, notes TEXT, parsed_by TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, pool_id TEXT NOT NULL REFERENCES pools(id),
  dealer_id TEXT NOT NULL REFERENCES dealers(id), member_id TEXT NOT NULL REFERENCES members(id),
  sender TEXT NOT NULL CHECK (sender IN ('buyer','dealer')),
  kind TEXT NOT NULL DEFAULT 'message' CHECK (kind IN ('message','callback','test_drive')),
  body TEXT NOT NULL, meta TEXT, read_by_dealer INTEGER NOT NULL DEFAULT 0, read_by_buyer INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages (pool_id, dealer_id, member_id, created_at);
`;

declare global {
  var __motorheadsDb: DatabaseSync | undefined;
}

export function db(): DatabaseSync {
  if (!globalThis.__motorheadsDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const conn = new DatabaseSync(DB_FILE);
    conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    conn.exec(SCHEMA);
    const row = conn.prepare("SELECT COUNT(*) AS n FROM vehicles").get() as { n: number };
    if (row.n === 0) seed(conn);
    globalThis.__motorheadsDb = conn;
  }
  return globalThis.__motorheadsDb;
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Rows come back with a null prototype; spread into plain objects for JSON. */
export function all<T>(sql: string, ...params: (string | number | null)[]): T[] {
  return db().prepare(sql).all(...params).map((r) => ({ ...r }) as T);
}

export function one<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
  const r = db().prepare(sql).get(...params);
  return r ? ({ ...r } as T) : undefined;
}

export function run(sql: string, ...params: (string | number | null)[]) {
  return db().prepare(sql).run(...params);
}
