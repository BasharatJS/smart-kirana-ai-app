import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '@/lib/id';

import type { Customer, LedgerEntry, Product, ShopProfile } from './types';

const DAY = 86_400_000;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

// ---------------------------------------------------------------- dashboard

export interface DashboardStats {
  customers: number;
  products: number;
  todaySalesPaise: number;
  todayBills: number;
  yesterdaySalesPaise: number;
  totalUdhaarPaise: number;
  udhaarCustomers: number;
  lowStock: number;
  demoMode: boolean;
}

export async function getDashboardStats(db: SQLiteDatabase): Promise<DashboardStats> {
  const today = startOfToday();
  const row = await db.getFirstAsync<{
    customers: number;
    products: number;
    today: number | null;
    today_bills: number;
    yesterday: number | null;
    udhaar: number | null;
    udhaar_customers: number;
    low: number;
    demo: string | null;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL) AS customers,
       (SELECT COUNT(*) FROM products WHERE deleted_at IS NULL) AS products,
       (SELECT SUM(total_paise) FROM bills WHERE status = 'final' AND deleted_at IS NULL AND created_at >= $today) AS today,
       (SELECT COUNT(*) FROM bills WHERE status = 'final' AND deleted_at IS NULL AND created_at >= $today) AS today_bills,
       (SELECT SUM(total_paise) FROM bills WHERE status = 'final' AND deleted_at IS NULL AND created_at >= $yesterday AND created_at < $today) AS yesterday,
       (SELECT SUM(balance_paise) FROM customers WHERE balance_paise > 0 AND deleted_at IS NULL) AS udhaar,
       (SELECT COUNT(*) FROM customers WHERE balance_paise > 0 AND deleted_at IS NULL) AS udhaar_customers,
       (SELECT COUNT(*) FROM products WHERE deleted_at IS NULL AND stock_qty <= low_stock_at) AS low,
       (SELECT value FROM settings WHERE key = 'demo_mode') AS demo`,
    { $today: today, $yesterday: today - DAY }
  );

  return {
    customers: row?.customers ?? 0,
    products: row?.products ?? 0,
    todaySalesPaise: row?.today ?? 0,
    todayBills: row?.today_bills ?? 0,
    yesterdaySalesPaise: row?.yesterday ?? 0,
    totalUdhaarPaise: row?.udhaar ?? 0,
    udhaarCustomers: row?.udhaar_customers ?? 0,
    lowStock: row?.low ?? 0,
    demoMode: row?.demo === '1',
  };
}

export interface DaySales {
  day: number; // start-of-day epoch ms
  totalPaise: number;
}

/** Sales for the last `days` days including today, oldest first, zero-filled. */
export async function getSalesByDay(db: SQLiteDatabase, days = 7): Promise<DaySales[]> {
  const today = startOfToday();
  const from = today - (days - 1) * DAY;
  const rows = await db.getAllAsync<{ created_at: number; total_paise: number }>(
    `SELECT created_at, total_paise FROM bills WHERE status = 'final' AND deleted_at IS NULL AND created_at >= ?`,
    [from]
  );
  const out: DaySales[] = Array.from({ length: days }, (_, i) => ({ day: from + i * DAY, totalPaise: 0 }));
  for (const r of rows) {
    // local-time bucketing (DST-safe enough for India, which has none)
    const d = new Date(r.created_at);
    d.setHours(0, 0, 0, 0);
    const idx = Math.round((d.getTime() - from) / DAY);
    if (out[idx]) out[idx].totalPaise += r.total_paise;
  }
  return out;
}

export interface RecentBill {
  id: string;
  bill_no: number;
  total_paise: number;
  payment_mode: string;
  source: string;
  created_at: number;
  customer_name: string | null;
  item_count: number;
}

export function getRecentBills(db: SQLiteDatabase, limit = 5) {
  return db.getAllAsync<RecentBill>(
    `SELECT b.id, b.bill_no, b.total_paise, b.payment_mode, b.source, b.created_at,
            COALESCE(c.nickname, c.name) AS customer_name,
            (SELECT COUNT(*) FROM bill_items i WHERE i.bill_id = b.id) AS item_count
       FROM bills b LEFT JOIN customers c ON c.id = b.customer_id
      WHERE b.status = 'final' AND b.deleted_at IS NULL
      ORDER BY b.created_at DESC LIMIT ?`,
    [limit]
  );
}

// ---------------------------------------------------------------- insights (local, offline)

export interface Insight {
  id: string;
  kind: 'restock' | 'dead_stock' | 'expiry' | 'udhaar_risk' | 'weekend';
  title: string;
  body: string;
}

/**
 * Rule-based insights computed on device so they work offline and in the demo.
 * Gemini later rewrites these in the shopkeeper's language (Milestone 5).
 */
export async function getInsights(db: SQLiteDatabase): Promise<Insight[]> {
  const since = Date.now() - 15 * DAY;
  const products = await db.getAllAsync<{
    id: string;
    name: string;
    unit: string;
    stock_qty: number;
    low_stock_at: number;
    expiry_date: string | null;
    sold: number | null;
  }>(
    `SELECT p.id, p.name, p.unit, p.stock_qty, p.low_stock_at, p.expiry_date,
            (SELECT -SUM(m.delta) FROM stock_movements m WHERE m.product_id = p.id AND m.reason = 'sale' AND m.created_at >= ?) AS sold
       FROM products p WHERE p.deleted_at IS NULL`,
    [since]
  );

  const out: Insight[] = [];
  const perDay = (sold: number | null) => (sold ?? 0) / 15;

  // Restock: fewer than 2 days of stock left at current velocity
  const restock = products
    .filter((p) => perDay(p.sold) > 0 && p.stock_qty / perDay(p.sold) < 2)
    .sort((a, b) => a.stock_qty / perDay(a.sold) - b.stock_qty / perDay(b.sold))
    .slice(0, 3);
  for (const p of restock) {
    const days = p.stock_qty / perDay(p.sold);
    out.push({
      id: `restock-${p.id}`,
      kind: 'restock',
      title: `${p.name} khatam hone wala hai`,
      body: `Sirf ${fmtQty(p.stock_qty)} ${p.unit} bacha — ${days < 1 ? 'aaj hi' : 'kal tak'} khatam. Roz ~${fmtQty(perDay(p.sold))} ${p.unit} bikta hai.`,
    });
  }

  // Weekend boost
  const dow = new Date().getDay();
  if (dow === 5 || dow === 6) {
    const fast = [...products].sort((a, b) => (b.sold ?? 0) - (a.sold ?? 0)).slice(0, 2);
    if (fast.length) {
      out.push({
        id: 'weekend',
        kind: 'weekend',
        title: dow === 5 ? 'Kal Saturday hai' : 'Aaj Saturday hai',
        body: `Weekend pe bikri ~30% badhti hai. ${fast.map((p) => p.name).join(' aur ')} ka stock 20% badha lein.`,
      });
    }
  }

  // Expiry within 30 days
  const soon = Date.now() + 30 * DAY;
  for (const p of products) {
    if (!p.expiry_date || p.stock_qty <= 0) continue;
    const exp = new Date(p.expiry_date).getTime();
    if (exp <= soon && perDay(p.sold) * ((exp - Date.now()) / DAY) < p.stock_qty * 0.5) {
      const days = Math.max(0, Math.ceil((exp - Date.now()) / DAY));
      out.push({
        id: `expiry-${p.id}`,
        kind: 'expiry',
        title: `${p.name} ${days} din mein expire`,
        body: `${fmtQty(p.stock_qty)} ${p.unit} pada hai. Combo offer ya discount laga dein.`,
      });
    }
  }

  // Dead stock: nothing sold in 15 days
  const dead = products.filter((p) => !p.sold && p.stock_qty > 0);
  if (dead.length) {
    out.push({
      id: 'dead',
      kind: 'dead_stock',
      title: `${dead.length} item 15 din se nahi bike`,
      body: `${dead.map((p) => p.name).slice(0, 3).join(', ')} — inpar discount lagayein ya wapas karein.`,
    });
  }

  // Udhaar risk: biggest balance over credit limit
  const risky = await db.getFirstAsync<{ name: string; nickname: string | null; balance_paise: number; credit_limit_paise: number }>(
    `SELECT name, nickname, balance_paise, credit_limit_paise FROM customers
      WHERE deleted_at IS NULL AND credit_limit_paise > 0 AND balance_paise > credit_limit_paise * 0.8
      ORDER BY balance_paise * 1.0 / credit_limit_paise DESC LIMIT 1`
  );
  if (risky) {
    out.push({
      id: 'udhaar-risk',
      kind: 'udhaar_risk',
      title: `${risky.nickname ?? risky.name} ka udhaar limit ke paas`,
      body: `₹${Math.round(risky.balance_paise / 100).toLocaleString('en-IN')} baaki, limit ₹${Math.round(risky.credit_limit_paise / 100).toLocaleString('en-IN')}. Aaj reminder bhejein.`,
    });
  }

  return out;
}

const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// ---------------------------------------------------------------- khata

export function listCustomers(db: SQLiteDatabase, search = '') {
  const q = `%${search.trim()}%`;
  return db.getAllAsync<Customer>(
    `SELECT * FROM customers
      WHERE deleted_at IS NULL AND (name LIKE ? OR IFNULL(nickname,'') LIKE ? OR IFNULL(phone,'') LIKE ?)
      ORDER BY balance_paise DESC, name COLLATE NOCASE`,
    [q, q, q]
  );
}

export function getCustomer(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Customer>(`SELECT * FROM customers WHERE id = ?`, [id]);
}

export function getLedger(db: SQLiteDatabase, customerId: string) {
  return db.getAllAsync<LedgerEntry & { bill_no: number | null }>(
    `SELECT l.*, b.bill_no FROM ledger_entries l LEFT JOIN bills b ON b.id = l.bill_id
      WHERE l.customer_id = ? AND l.deleted_at IS NULL ORDER BY l.created_at DESC`,
    [customerId]
  );
}

export async function recordPayment(db: SQLiteDatabase, customerId: string, amountPaise: number, mode: 'cash' | 'upi') {
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO ledger_entries (id, customer_id, type, amount_paise, mode, created_at, updated_at) VALUES (?, ?, 'payment', ?, ?, ?, ?)`,
    [newId(), customerId, amountPaise, mode, now, now]
  );
}

export function getShop(db: SQLiteDatabase) {
  return db.getFirstAsync<ShopProfile>(`SELECT * FROM shop_profile WHERE deleted_at IS NULL LIMIT 1`);
}

// ---------------------------------------------------------------- stock

export type StockFilter = 'all' | 'low' | 'expiring' | 'dead';
export type ProductRow = Product & { sold_15d: number; days_to_expiry: number | null };

export function listProducts(db: SQLiteDatabase, filter: StockFilter, search = '') {
  const q = `%${search.trim()}%`;
  const where = {
    all: '1=1',
    low: 'p.stock_qty <= p.low_stock_at',
    expiring: `p.expiry_date IS NOT NULL AND p.expiry_date <= date('now', '+30 day')`,
    dead: 'sold_15d = 0 AND p.stock_qty > 0',
  }[filter];
  return db.getAllAsync<ProductRow>(
    `SELECT * FROM (
       SELECT p.*, CAST(ROUND(julianday(p.expiry_date) - julianday(date('now', 'localtime'))) AS INTEGER) AS days_to_expiry,
              IFNULL((SELECT -SUM(m.delta) FROM stock_movements m
                            WHERE m.product_id = p.id AND m.reason = 'sale' AND m.created_at >= ?), 0) AS sold_15d
         FROM products p
        WHERE p.deleted_at IS NULL AND (p.name LIKE ? OR p.aliases LIKE ? OR IFNULL(p.barcode,'') LIKE ?)
     ) p
     WHERE ${where}
     ORDER BY (p.stock_qty <= p.low_stock_at) DESC, p.name COLLATE NOCASE`,
    [Date.now() - 15 * DAY, q, q, q]
  );
}
