import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Offline-first schema for DukaanSaathi AI.
 *
 * Conventions
 * - Money is stored as INTEGER paise (₹12.50 → 1250) to avoid float errors.
 * - Quantities are REAL (1.5 kg chini is normal in a kirana).
 * - Synced tables use TEXT UUID ids (generated on device), plus
 *   created_at / updated_at (epoch ms), deleted_at (soft delete) and
 *   dirty = 1 until the row has been pushed to Supabase.
 * - Derived values (customer balance, product stock) are kept in sync by
 *   triggers so every screen can read them without aggregating.
 *
 * Add a new migration by appending to MIGRATIONS; never edit a shipped one.
 */

const SYNC_COLUMNS = `
  created_at INTEGER NOT NULL DEFAULT (CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)),
  updated_at INTEGER NOT NULL DEFAULT (CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)),
  deleted_at INTEGER,
  dirty INTEGER NOT NULL DEFAULT 1
`;

const MIGRATIONS: string[] = [
  // v1 — core khata, inventory and billing
  `
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shop_profile (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    owner_name TEXT,
    phone TEXT,
    upi_id TEXT,
    address TEXT,
    city TEXT,
    gstin TEXT,
    language TEXT NOT NULL DEFAULT 'hinglish' CHECK (language IN ('hinglish','hi','mr','en')),
    ${SYNC_COLUMNS}
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    nickname TEXT,                       -- "Patil saheb", "Deshmukh kaku" — what the shopkeeper says aloud
    phone TEXT,
    area TEXT,
    language TEXT NOT NULL DEFAULT 'hinglish' CHECK (language IN ('hinglish','hi','mr','en')),
    credit_limit_paise INTEGER NOT NULL DEFAULT 0,
    balance_paise INTEGER NOT NULL DEFAULT 0,  -- maintained by ledger triggers; > 0 means customer owes the shop
    last_txn_at INTEGER,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name COLLATE NOCASE);
  CREATE INDEX IF NOT EXISTS idx_customers_balance ON customers(balance_paise DESC);

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    name_hi TEXT,
    name_mr TEXT,
    aliases TEXT NOT NULL DEFAULT '[]',  -- JSON array: ["chini","sakhar","sugar"] used for voice/parchi matching
    brand TEXT,
    category TEXT NOT NULL DEFAULT 'general',
    barcode TEXT UNIQUE,
    unit TEXT NOT NULL DEFAULT 'pc' CHECK (unit IN ('pc','kg','g','l','ml','pack','dozen')),
    mrp_paise INTEGER,
    price_paise INTEGER NOT NULL,        -- selling price per unit
    cost_paise INTEGER,                  -- purchase price per unit (for profit)
    stock_qty REAL NOT NULL DEFAULT 0,   -- maintained by stock_movements trigger
    low_stock_at REAL NOT NULL DEFAULT 5,
    expiry_date TEXT,                    -- ISO date of the nearest-expiring batch
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_products_name ON products(name COLLATE NOCASE);
  CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

  CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY NOT NULL,
    bill_no INTEGER NOT NULL,            -- human-readable running number per shop
    customer_id TEXT REFERENCES customers(id),
    subtotal_paise INTEGER NOT NULL DEFAULT 0,
    discount_paise INTEGER NOT NULL DEFAULT 0,
    total_paise INTEGER NOT NULL DEFAULT 0,
    paid_paise INTEGER NOT NULL DEFAULT 0,  -- total - paid goes to udhaar
    payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash','upi','udhaar','mixed')),
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','voice','parchi','barcode')),
    status TEXT NOT NULL DEFAULT 'final' CHECK (status IN ('draft','final','void')),
    raw_input TEXT,                      -- transcript / OCR text the bill came from
    note TEXT,
    ${SYNC_COLUMNS}
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_bills_no ON bills(bill_no);
  CREATE INDEX IF NOT EXISTS idx_bills_customer ON bills(customer_id);
  CREATE INDEX IF NOT EXISTS idx_bills_created ON bills(created_at DESC);

  CREATE TABLE IF NOT EXISTS bill_items (
    id TEXT PRIMARY KEY NOT NULL,
    bill_id TEXT NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
    product_id TEXT REFERENCES products(id),  -- NULL when AI found an item not in inventory
    name TEXT NOT NULL,                  -- snapshot of the name at billing time
    qty REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT 'pc',
    price_paise INTEGER NOT NULL,
    line_total_paise INTEGER NOT NULL,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(bill_id);
  CREATE INDEX IF NOT EXISTS idx_bill_items_product ON bill_items(product_id);

  -- Udhaar khata: every credit given and every payment received.
  CREATE TABLE IF NOT EXISTS ledger_entries (
    id TEXT PRIMARY KEY NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    bill_id TEXT REFERENCES bills(id),
    type TEXT NOT NULL CHECK (type IN ('credit','payment')),
    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
    mode TEXT CHECK (mode IS NULL OR mode IN ('cash','upi','bank')),
    note TEXT,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_ledger_customer ON ledger_entries(customer_id, created_at DESC);

  -- Every stock change (sale, purchase, return, manual fix) — source of truth for products.stock_qty.
  CREATE TABLE IF NOT EXISTS stock_movements (
    id TEXT PRIMARY KEY NOT NULL,
    product_id TEXT NOT NULL REFERENCES products(id),
    delta REAL NOT NULL,                 -- negative for sale
    reason TEXT NOT NULL CHECK (reason IN ('sale','purchase','return','adjust','expired')),
    ref_id TEXT,                         -- bill_items.id for sales
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_stock_mov_product ON stock_movements(product_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    channel TEXT NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp','sms')),
    language TEXT NOT NULL DEFAULT 'hinglish',
    amount_paise INTEGER NOT NULL,
    message TEXT NOT NULL,
    ${SYNC_COLUMNS}
  );
  CREATE INDEX IF NOT EXISTS idx_reminders_customer ON reminders(customer_id, created_at DESC);

  -- Cached AI output (restock suggestions, dead stock, daily summary) so it works offline.
  CREATE TABLE IF NOT EXISTS ai_insights (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('restock','dead_stock','expiry','daily_summary','udhaar_risk')),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}',  -- JSON
    dismissed INTEGER NOT NULL DEFAULT 0,
    ${SYNC_COLUMNS}
  );

  -- Derived balance: credit increases what the customer owes, payment reduces it.
  CREATE TRIGGER IF NOT EXISTS trg_ledger_insert AFTER INSERT ON ledger_entries
  WHEN NEW.deleted_at IS NULL
  BEGIN
    UPDATE customers
      SET balance_paise = balance_paise + CASE NEW.type WHEN 'credit' THEN NEW.amount_paise ELSE -NEW.amount_paise END,
          last_txn_at = NEW.created_at,
          updated_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER),
          dirty = 1
      WHERE id = NEW.customer_id;
  END;

  -- Soft-deleting a ledger entry reverses its effect.
  CREATE TRIGGER IF NOT EXISTS trg_ledger_soft_delete AFTER UPDATE OF deleted_at ON ledger_entries
  WHEN OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL
  BEGIN
    UPDATE customers
      SET balance_paise = balance_paise - CASE OLD.type WHEN 'credit' THEN OLD.amount_paise ELSE -OLD.amount_paise END,
          updated_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER),
          dirty = 1
      WHERE id = OLD.customer_id;
  END;

  CREATE TRIGGER IF NOT EXISTS trg_stock_insert AFTER INSERT ON stock_movements
  WHEN NEW.deleted_at IS NULL
  BEGIN
    UPDATE products
      SET stock_qty = stock_qty + NEW.delta,
          updated_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER),
          dirty = 1
      WHERE id = NEW.product_id;
  END;
  `,
];

export const DATABASE_NAME = 'dukaansaathi.db';
export const DATABASE_VERSION = MIGRATIONS.length;

let migrating: Promise<void> = Promise.resolve();

/**
 * Passed to <SQLiteProvider onInit>. Runs pending migrations using PRAGMA user_version.
 * Calls are queued so two providers opening the database together can't start nested transactions.
 */
export function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  const run = migrating.then(() => migrate(db));
  migrating = run.catch(() => {});
  return run;
}

async function migrate(db: SQLiteDatabase): Promise<void> {
  // Must run outside a transaction to take effect.
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;
  if (current >= DATABASE_VERSION) return;

  if (current === 0) {
    await db.execAsync(`PRAGMA journal_mode = 'wal';`);
  }

  while (current < DATABASE_VERSION) {
    const sql = MIGRATIONS[current];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    current += 1;
    await db.execAsync(`PRAGMA user_version = ${current}`);
  }
}

/** Tables wiped by "reset" and pushed by sync, in dependency order (parents first). */
export const SYNCED_TABLES = [
  'shop_profile',
  'customers',
  'products',
  'bills',
  'bill_items',
  'ledger_entries',
  'stock_movements',
  'reminders',
  'ai_insights',
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];
