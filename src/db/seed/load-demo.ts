import type { SQLiteDatabase, SQLiteStatement } from 'expo-sqlite';

import { newId } from '@/lib/id';
import { toPaise } from '@/lib/money';

import { SYNCED_TABLES } from '../migrations';
import { DEMO_CUSTOMERS, DEMO_PRODUCTS, DEMO_SHOP } from './pune-demo-data';

const DAY = 86_400_000;
const HISTORY_DAYS = 15;

/** Small deterministic PRNG so every demo load looks the same (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Removes every row from the synced tables (keeps schema and settings). */
export async function wipeData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const table of [...SYNCED_TABLES].reverse()) {
      await db.runAsync(`DELETE FROM ${table}`);
    }
  });
}

/**
 * Replaces local data with the "Shree Ganesh Kirana, Kothrud" demo store:
 * shop profile, inventory, customers and 15 days of bills / udhaar / payments,
 * so dashboards, AI insights and reminders have something real to show.
 */
export async function loadPuneDemoStore(db: SQLiteDatabase, now = Date.now()): Promise<void> {
  const rand = rng(411038); // Kothrud PIN code
  const start = now - HISTORY_DAYS * DAY;

  await db.withTransactionAsync(async () => {
    for (const table of [...SYNCED_TABLES].reverse()) {
      await db.runAsync(`DELETE FROM ${table}`);
    }

    // Demo rows are never pushed to a real user's cloud backup.
    const dirty = 0;

    await db.runAsync(
      `INSERT INTO shop_profile (id, name, owner_name, phone, upi_id, address, city, language, created_at, updated_at, dirty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newId(), DEMO_SHOP.name, DEMO_SHOP.owner_name, DEMO_SHOP.phone, DEMO_SHOP.upi_id, DEMO_SHOP.address, DEMO_SHOP.city, DEMO_SHOP.language, start, start, dirty]
    );

    // ---- customers
    const customerIds = new Map<string, string>();
    for (const c of DEMO_CUSTOMERS) {
      const id = newId();
      customerIds.set(c.key, id);
      await db.runAsync(
        `INSERT INTO customers (id, name, nickname, phone, area, language, credit_limit_paise, created_at, updated_at, dirty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, c.name, c.nickname ?? null, c.phone, c.area, c.language, toPaise(c.credit_limit), start, start, dirty]
      );
    }

    // ---- products
    const productIds = new Map<string, string>();
    for (const p of DEMO_PRODUCTS) {
      const id = newId();
      productIds.set(p.key, id);
      const expiry = p.expiry_in_days != null ? new Date(now + p.expiry_in_days * DAY).toISOString().slice(0, 10) : null;
      await db.runAsync(
        `INSERT INTO products (id, name, name_hi, name_mr, aliases, brand, category, barcode, unit, mrp_paise, price_paise, cost_paise, low_stock_at, expiry_date, created_at, updated_at, dirty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, p.name, p.name_hi ?? null, p.name_mr ?? null, JSON.stringify(p.aliases), p.brand ?? null, p.category,
          p.barcode ?? null, p.unit, p.mrp != null ? toPaise(p.mrp) : null, toPaise(p.price), toPaise(p.cost),
          p.low_stock_at, expiry, start, start, dirty,
        ]
      );
    }

    // ---- simulate 15 days of sales
    const insBill = await db.prepareAsync(
      `INSERT INTO bills (id, bill_no, customer_id, subtotal_paise, total_paise, paid_paise, payment_mode, source, created_at, updated_at, dirty)
       VALUES ($id, $no, $customer, $total, $total, $paid, $mode, $source, $at, $at, 0)`
    );
    const insItem = await db.prepareAsync(
      `INSERT INTO bill_items (id, bill_id, product_id, name, qty, unit, price_paise, line_total_paise, created_at, updated_at, dirty)
       VALUES ($id, $bill, $product, $name, $qty, $unit, $price, $line, $at, $at, 0)`
    );
    const insMove = await db.prepareAsync(
      `INSERT INTO stock_movements (id, product_id, delta, reason, ref_id, created_at, updated_at, dirty)
       VALUES ($id, $product, $delta, $reason, $ref, $at, $at, 0)`
    );
    const insLedger = await db.prepareAsync(
      `INSERT INTO ledger_entries (id, customer_id, bill_id, type, amount_paise, mode, note, created_at, updated_at, dirty)
       VALUES ($id, $customer, $bill, $type, $amount, $mode, $note, $at, $at, 0)`
    );

    try {
      const sold = new Map<string, number>(); // product key → qty sold in history
      const sales: { key: string; qty: number; billId: string; itemId: string; at: number }[] = [];
      const ledger: { customer: string; bill: string | null; type: 'credit' | 'payment'; amount: number; mode: string | null; note: string | null; at: number }[] = [];
      const bills: { id: string; customer: string | null; total: number; paid: number; mode: string; source: string; at: number }[] = [];
      const items: { id: string; bill: string; key: string; qty: number; at: number }[] = [];

      const sellable = DEMO_PRODUCTS.filter((p) => p.daily_demand > 0);
      const sources = ['manual', 'manual', 'barcode', 'voice', 'parchi'] as const;
      const owed = new Map<string, number>(); // running udhaar per customer (paise)

      for (let d = HISTORY_DAYS; d >= 1; d--) {
        const dayStart = now - d * DAY;
        const weekday = new Date(dayStart).getDay();
        const weekendBoost = weekday === 0 || weekday === 6 ? 1.3 : 1;
        const billsToday = Math.round((10 + rand() * 6) * weekendBoost);

        for (let b = 0; b < billsToday; b++) {
          const at = dayStart + (8 + rand() * 13) * 3_600_000; // 8am–9pm
          const billId = newId();
          const walkIn = rand() < 0.45;
          const cust = walkIn ? null : DEMO_CUSTOMERS[Math.floor(rand() * DEMO_CUSTOMERS.length)];

          // Pick 1–5 lines, weighted by demand.
          const lineCount = 1 + Math.floor(rand() * 5);
          const picked = new Set<string>();
          let total = 0;
          for (let l = 0; l < lineCount; l++) {
            const weights = sellable.map((p) => p.daily_demand);
            let r = rand() * weights.reduce((s, w) => s + w, 0);
            const p = sellable.find((_, i) => (r -= weights[i]) <= 0) ?? sellable[0];
            if (picked.has(p.key)) continue;
            picked.add(p.key);
            const qty = p.unit === 'kg' ? [0.5, 1, 1, 2, 5][Math.floor(rand() * 5)] : 1 + Math.floor(rand() * (p.daily_demand > 5 ? 3 : 2));
            const itemId = newId();
            total += Math.round(toPaise(p.price) * qty);
            items.push({ id: itemId, bill: billId, key: p.key, qty, at });
            sales.push({ key: p.key, qty, billId, itemId, at });
            sold.set(p.key, (sold.get(p.key) ?? 0) + qty);
          }

          let mode: string = rand() < 0.5 ? 'upi' : 'cash';
          let paid = total;
          if (cust && rand() < cust.udhaar_ratio) {
            mode = 'udhaar';
            paid = 0;
            const custId = customerIds.get(cust.key)!;
            ledger.push({ customer: custId, bill: billId, type: 'credit', amount: total, mode: null, note: null, at });
            owed.set(custId, (owed.get(custId) ?? 0) + total);
          }
          bills.push({ id: billId, customer: cust ? customerIds.get(cust.key)! : null, total, paid, mode, source: sources[Math.floor(rand() * sources.length)], at });
        }

        // Periodic part-payments for customers who pay.
        for (const c of DEMO_CUSTOMERS) {
          if (!c.pays_every_days || (HISTORY_DAYS - d) % c.pays_every_days !== c.pays_every_days - 1) continue;
          const custId = customerIds.get(c.key)!;
          const due = owed.get(custId) ?? 0;
          if (due <= 0) continue;
          const amount = Math.round((due * (0.5 + rand() * 0.5)) / 1000) * 1000 || due; // round to ₹10
          const pay = Math.min(amount, due);
          ledger.push({ customer: custId, bill: null, type: 'payment', amount: pay, mode: rand() < 0.6 ? 'upi' : 'cash', note: null, at: dayStart + 19 * 3_600_000 });
          owed.set(custId, due - pay);
        }
      }

      // Opening purchase sized so today's stock equals stock_now.
      for (const p of DEMO_PRODUCTS) {
        const qty = p.stock_now + (sold.get(p.key) ?? 0);
        await insMove.executeAsync({ $id: newId(), $product: productIds.get(p.key)!, $delta: qty, $reason: 'purchase', $ref: null, $at: start - DAY });
      }

      const productByKey = new Map(DEMO_PRODUCTS.map((p) => [p.key, p]));
      bills.sort((a, b) => a.at - b.at);
      let billNo = 1;
      for (const b of bills) {
        await insBill.executeAsync({ $id: b.id, $no: billNo++, $customer: b.customer, $total: b.total, $paid: b.paid, $mode: b.mode, $source: b.source, $at: Math.round(b.at) });
      }
      for (const it of items) {
        const p = productByKey.get(it.key)!;
        const price = toPaise(p.price);
        await insItem.executeAsync({ $id: it.id, $bill: it.bill, $product: productIds.get(it.key)!, $name: p.name, $qty: it.qty, $unit: p.unit, $price: price, $line: Math.round(price * it.qty), $at: Math.round(it.at) });
      }
      for (const s of sales) {
        await insMove.executeAsync({ $id: newId(), $product: productIds.get(s.key)!, $delta: -s.qty, $reason: 'sale', $ref: s.itemId, $at: Math.round(s.at) });
      }
      ledger.sort((a, b) => a.at - b.at);
      for (const e of ledger) {
        await insLedger.executeAsync({ $id: newId(), $customer: e.customer, $bill: e.bill, $type: e.type, $amount: e.amount, $mode: e.mode, $note: e.note, $at: Math.round(e.at) });
      }
    } finally {
      await Promise.all([insBill, insItem, insMove, insLedger].map((s: SQLiteStatement) => s.finalizeAsync()));
    }

    // Triggers marked derived rows dirty; demo data stays local.
    await db.runAsync('UPDATE customers SET dirty = 0');
    await db.runAsync('UPDATE products SET dirty = 0');
    await db.runAsync(`INSERT OR REPLACE INTO settings (key, value) VALUES ('demo_mode', '1')`);
  });
}
