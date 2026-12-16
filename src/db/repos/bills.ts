import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '@/lib/id';

import type { Bill, BillItem, BillSource, Customer, PaymentMode, Product, ShopProfile, Unit } from '../types';

export interface NewBillInput {
  customerId: string | null;
  items: { productId: string | null; name: string; unit: Unit; qty: number; pricePaise: number }[];
  discountPaise: number;
  paidPaise: number;
  /** what the customer used for the part paid now */
  payMode: 'cash' | 'upi' | 'udhaar';
  source: BillSource;
  rawInput?: string | null;
}

/**
 * Saves a bill atomically:
 *   bill → bill_items → stock_movements (sale, trigger lowers stock)
 *   → ledger credit for any unpaid part (trigger raises customer balance).
 * Returns the new bill id.
 */
export async function createBill(db: SQLiteDatabase, input: NewBillInput): Promise<string> {
  if (!input.items.length) throw new Error('Bill mein kam se kam ek item chahiye');

  const subtotal = input.items.reduce((s, i) => s + Math.round(i.pricePaise * i.qty), 0);
  const discount = Math.min(Math.max(0, input.discountPaise), subtotal);
  const total = subtotal - discount;
  const paid = Math.min(Math.max(0, input.paidPaise), total);
  const due = total - paid;
  if (due > 0 && !input.customerId) throw new Error('Udhaar ke liye customer chunein');

  const mode: PaymentMode = due === 0 ? (input.payMode === 'udhaar' ? 'cash' : input.payMode) : paid > 0 ? 'mixed' : 'udhaar';
  const billId = newId();
  const now = Date.now();

  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ n: number | null }>('SELECT MAX(bill_no) AS n FROM bills');
    const billNo = (row?.n ?? 0) + 1;

    await db.runAsync(
      `INSERT INTO bills (id, bill_no, customer_id, subtotal_paise, discount_paise, total_paise, paid_paise, payment_mode, source, status, raw_input, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'final', ?, ?, ?)`,
      [billId, billNo, input.customerId, subtotal, discount, total, paid, mode, input.source, input.rawInput ?? null, now, now]
    );

    for (const it of input.items) {
      const itemId = newId();
      await db.runAsync(
        `INSERT INTO bill_items (id, bill_id, product_id, name, qty, unit, price_paise, line_total_paise, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [itemId, billId, it.productId, it.name, it.qty, it.unit, it.pricePaise, Math.round(it.pricePaise * it.qty), now, now]
      );
      if (it.productId) {
        await db.runAsync(
          `INSERT INTO stock_movements (id, product_id, delta, reason, ref_id, created_at, updated_at) VALUES (?, ?, ?, 'sale', ?, ?, ?)`,
          [newId(), it.productId, -it.qty, itemId, now, now]
        );
      }
    }

    if (due > 0 && input.customerId) {
      await db.runAsync(
        `INSERT INTO ledger_entries (id, customer_id, bill_id, type, amount_paise, created_at, updated_at) VALUES (?, ?, ?, 'credit', ?, ?, ?)`,
        [newId(), input.customerId, billId, due, now, now]
      );
    }
  });

  return billId;
}

export interface BillDetail {
  bill: Bill;
  items: BillItem[];
  customer: Customer | null;
  shop: ShopProfile | null;
}

export async function getBillDetail(db: SQLiteDatabase, id: string): Promise<BillDetail | null> {
  const bill = await db.getFirstAsync<Bill>('SELECT * FROM bills WHERE id = ?', [id]);
  if (!bill) return null;
  const [items, customer, shop] = await Promise.all([
    db.getAllAsync<BillItem>('SELECT * FROM bill_items WHERE bill_id = ? AND deleted_at IS NULL ORDER BY created_at, rowid', [id]),
    bill.customer_id ? db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [bill.customer_id]) : Promise.resolve(null),
    db.getFirstAsync<ShopProfile>('SELECT * FROM shop_profile WHERE deleted_at IS NULL LIMIT 1'),
  ]);
  return { bill, items, customer, shop };
}

export function findProductByBarcode(db: SQLiteDatabase, code: string) {
  return db.getFirstAsync<Product>('SELECT * FROM products WHERE barcode = ? AND deleted_at IS NULL', [code.trim()]);
}

export function searchProducts(db: SQLiteDatabase, q: string, limit = 8) {
  const like = `%${q.trim()}%`;
  return db.getAllAsync<Product>(
    `SELECT * FROM products WHERE deleted_at IS NULL AND (name LIKE ? OR aliases LIKE ? OR IFNULL(name_hi,'') LIKE ? OR IFNULL(name_mr,'') LIKE ? OR IFNULL(barcode,'') = ?)
     ORDER BY name COLLATE NOCASE LIMIT ?`,
    [like, like, like, like, q.trim(), limit]
  );
}

/** Products that have a barcode — used as tap-to-scan chips on web / in demo mode. */
export function listBarcodedProducts(db: SQLiteDatabase, limit = 6) {
  return db.getAllAsync<Pick<Product, 'id' | 'name' | 'barcode'>>(
    `SELECT id, name, barcode FROM products WHERE barcode IS NOT NULL AND deleted_at IS NULL ORDER BY stock_qty DESC LIMIT ?`,
    [limit]
  );
}
