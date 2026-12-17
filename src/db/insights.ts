import type { SQLiteDatabase } from 'expo-sqlite';

import { matchProduct, type MatchProduct } from '@/lib/bill-parser';
import { upcomingFestivals, type Festival } from '@/lib/festivals';

import type { Unit } from './types';

const DAY = 86_400_000;
const VELOCITY_DAYS = 15;

function startOfDay(t = Date.now()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// ---------------------------------------------------------------- Galla Band (day-end summary)

export interface GallaBand {
  salesPaise: number;
  bills: number;
  cashPaise: number;
  upiPaise: number;
  udhaarGivenPaise: number;
  udhaarCollectedPaise: number;
  topItems: { name: string; qty: number; unit: string; totalPaise: number }[];
}

export async function getGallaBand(db: SQLiteDatabase, day = Date.now()): Promise<GallaBand> {
  const from = startOfDay(day);
  const to = from + DAY;
  const b = await db.getFirstAsync<{ sales: number | null; bills: number; cash: number | null; upi: number | null; credit: number | null }>(
    `SELECT SUM(total_paise) AS sales, COUNT(*) AS bills,
            SUM(CASE WHEN payment_mode = 'upi' THEN 0 ELSE paid_paise END) AS cash,
            SUM(CASE WHEN payment_mode = 'upi' THEN paid_paise ELSE 0 END) AS upi,
            SUM(total_paise - paid_paise) AS credit
       FROM bills WHERE status = 'final' AND deleted_at IS NULL AND created_at >= ? AND created_at < ?`,
    [from, to]
  );
  // Khata payments received today (not tied to a bill).
  const p = await db.getFirstAsync<{ cash: number | null; upi: number | null; total: number | null }>(
    `SELECT SUM(CASE WHEN IFNULL(mode,'cash') = 'cash' THEN amount_paise ELSE 0 END) AS cash,
            SUM(CASE WHEN mode IN ('upi','bank') THEN amount_paise ELSE 0 END) AS upi,
            SUM(amount_paise) AS total
       FROM ledger_entries WHERE type = 'payment' AND deleted_at IS NULL AND created_at >= ? AND created_at < ?`,
    [from, to]
  );
  const topItems = await db.getAllAsync<{ name: string; qty: number; unit: string; totalPaise: number }>(
    `SELECT i.name, SUM(i.qty) AS qty, i.unit, SUM(i.line_total_paise) AS totalPaise
       FROM bill_items i JOIN bills b ON b.id = i.bill_id
      WHERE b.status = 'final' AND b.deleted_at IS NULL AND i.deleted_at IS NULL AND b.created_at >= ? AND b.created_at < ?
      GROUP BY IFNULL(i.product_id, i.name) ORDER BY totalPaise DESC LIMIT 3`,
    [from, to]
  );
  return {
    salesPaise: b?.sales ?? 0,
    bills: b?.bills ?? 0,
    cashPaise: (b?.cash ?? 0) + (p?.cash ?? 0),
    upiPaise: (b?.upi ?? 0) + (p?.upi ?? 0),
    udhaarGivenPaise: b?.credit ?? 0,
    udhaarCollectedPaise: p?.total ?? 0,
    topItems,
  };
}

// ---------------------------------------------------------------- restock

export interface RestockRow {
  id: string;
  name: string;
  name_hi: string | null;
  name_mr: string | null;
  unit: Unit;
  stock: number;
  perDay: number;
  daysLeft: number;
  /** Enough for about a week at the current speed, in the product's own unit. */
  orderQty: number;
}

export async function getRestockList(db: SQLiteDatabase, withinDays = 7, limit = 8): Promise<RestockRow[]> {
  const rows = await db.getAllAsync<{ id: string; name: string; name_hi: string | null; name_mr: string | null; unit: Unit; stock_qty: number; sold: number | null }>(
    `SELECT p.id, p.name, p.name_hi, p.name_mr, p.unit, p.stock_qty,
            (SELECT -SUM(m.delta) FROM stock_movements m WHERE m.product_id = p.id AND m.reason = 'sale' AND m.deleted_at IS NULL AND m.created_at >= ?) AS sold
       FROM products p WHERE p.deleted_at IS NULL`,
    [Date.now() - VELOCITY_DAYS * DAY]
  );
  return rows
    .map((r) => {
      const perDay = Math.max(0, r.sold ?? 0) / VELOCITY_DAYS;
      const stock = Math.max(0, r.stock_qty);
      const daysLeft = perDay > 0 ? stock / perDay : Infinity;
      const loose = r.unit === 'kg' || r.unit === 'l';
      const need = perDay * 7 - stock;
      const orderQty = loose ? Math.max(0.5, Math.ceil(need * 2) / 2) : Math.max(1, Math.ceil(need));
      return { id: r.id, name: r.name, name_hi: r.name_hi, name_mr: r.name_mr, unit: r.unit, stock, perDay, daysLeft, orderQty };
    })
    .filter((r) => r.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, limit);
}

// ---------------------------------------------------------------- udhaar risk

export interface RiskRow {
  id: string;
  name: string;
  balancePaise: number;
  limitPaise: number;
  /** Days since the customer last paid anything (or since their first udhaar, if never). */
  daysSincePaid: number;
  /** 0–100: how likely this udhaar is to keep growing unpaid. */
  score: number;
  level: 'high' | 'medium' | 'low';
}

/**
 * Simple, explainable score — the shopkeeper should be able to see why someone is flagged:
 * 45 pts how close they are to their limit, 35 pts how long since they last paid,
 * 20 pts if their udhaar grew in the last 15 days.
 */
export async function getUdhaarRisk(db: SQLiteDatabase, limit = 5): Promise<RiskRow[]> {
  const now = Date.now();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    nickname: string | null;
    balance_paise: number;
    credit_limit_paise: number;
    last_paid: number | null;
    first_credit: number | null;
    net15: number | null;
  }>(
    `SELECT c.id, c.name, c.nickname, c.balance_paise, c.credit_limit_paise,
            (SELECT MAX(created_at) FROM ledger_entries WHERE customer_id = c.id AND type = 'payment' AND deleted_at IS NULL) AS last_paid,
            (SELECT MIN(created_at) FROM ledger_entries WHERE customer_id = c.id AND type = 'credit' AND deleted_at IS NULL) AS first_credit,
            (SELECT SUM(CASE type WHEN 'credit' THEN amount_paise ELSE -amount_paise END) FROM ledger_entries
              WHERE customer_id = c.id AND deleted_at IS NULL AND created_at >= ?) AS net15
       FROM customers c WHERE c.deleted_at IS NULL AND c.balance_paise > 0`,
    [now - 15 * DAY]
  );
  return rows
    .map((r) => {
      const ref = r.last_paid ?? r.first_credit ?? now;
      const daysSincePaid = Math.max(0, Math.floor((now - ref) / DAY));
      const limitBase = r.credit_limit_paise > 0 ? r.credit_limit_paise : 200_000; // ₹2,000 when no limit is set
      const usage = Math.min(1, r.balance_paise / limitBase);
      const score = Math.round(usage * 45 + Math.min(1, daysSincePaid / 30) * 35 + ((r.net15 ?? 0) > 0 ? 20 : 0));
      const level: RiskRow['level'] = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
      return { id: r.id, name: r.nickname ?? r.name, balancePaise: r.balance_paise, limitPaise: r.credit_limit_paise, daysSincePaid, score, level };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ---------------------------------------------------------------- festival plan

export interface FestivalPlan {
  festival: Festival & { inDays: number };
  items: { word: string; product: { id: string; name: string; unit: Unit; stock: number } | null }[];
}

export async function getFestivalPlan(db: SQLiteDatabase, now = Date.now()): Promise<FestivalPlan | null> {
  const next = upcomingFestivals(now, 30)[0];
  if (!next) return null;
  const products = await db.getAllAsync<MatchProduct & { stock_qty: number }>(
    `SELECT id, name, name_hi, name_mr, aliases, unit, stock_qty FROM products WHERE deleted_at IS NULL`
  );
  const items = next.items.map((word) => {
    const p = matchProduct(word, products) as (MatchProduct & { stock_qty: number }) | null;
    return { word, product: p ? { id: p.id, name: p.name, unit: p.unit, stock: p.stock_qty } : null };
  });
  return { festival: next, items };
}
