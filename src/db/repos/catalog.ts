import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '@/lib/id';

import type { Customer, Lang, Product, Unit } from '../types';

// ---------------------------------------------------------------- customers

export interface CustomerInput {
  name: string;
  nickname: string | null;
  phone: string | null;
  area: string | null;
  language: Lang;
  creditLimitPaise: number;
}

/** Creates or updates a customer. Balance is never written here — only the ledger triggers change it. */
export async function saveCustomer(db: SQLiteDatabase, input: CustomerInput, id?: string): Promise<string> {
  const now = Date.now();
  if (id) {
    await db.runAsync(
      `UPDATE customers SET name = ?, nickname = ?, phone = ?, area = ?, language = ?, credit_limit_paise = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
      [input.name, input.nickname, input.phone, input.area, input.language, input.creditLimitPaise, now, id]
    );
    return id;
  }
  const newCustomerId = newId();
  await db.runAsync(
    `INSERT INTO customers (id, name, nickname, phone, area, language, credit_limit_paise, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newCustomerId, input.name, input.nickname, input.phone, input.area, input.language, input.creditLimitPaise, now, now]
  );
  return newCustomerId;
}

/**
 * Removes a customer whose khata is settled. Personal details are erased (not just hidden),
 * while old bills keep pointing at the anonymised row so the shop's accounts stay correct.
 */
export async function removeCustomer(db: SQLiteDatabase, id: string): Promise<boolean> {
  const c = await db.getFirstAsync<Pick<Customer, 'balance_paise'>>(`SELECT balance_paise FROM customers WHERE id = ?`, [id]);
  if (!c || c.balance_paise > 0) return false;
  const now = Date.now();
  await db.runAsync(
    `UPDATE customers SET name = 'Removed customer', nickname = NULL, phone = NULL, area = NULL, deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
    [now, now, id]
  );
  return true;
}

// ---------------------------------------------------------------- products

export interface ProductInput {
  name: string;
  nameHi: string | null;
  aliases: string[];
  category: string;
  unit: Unit;
  pricePaise: number;
  costPaise: number | null;
  lowStockAt: number;
  barcode: string | null;
  expiryDate: string | null;
}

export class DuplicateBarcodeError extends Error {}

export async function saveProduct(db: SQLiteDatabase, input: ProductInput, id?: string): Promise<string> {
  if (input.barcode) {
    const clash = await db.getFirstAsync<{ id: string }>(`SELECT id FROM products WHERE barcode = ? AND id != ?`, [input.barcode, id ?? '']);
    if (clash) throw new DuplicateBarcodeError(input.barcode);
  }
  const now = Date.now();
  const aliases = JSON.stringify(input.aliases);
  if (id) {
    await db.runAsync(
      `UPDATE products SET name = ?, name_hi = ?, aliases = ?, category = ?, unit = ?, price_paise = ?, cost_paise = ?, low_stock_at = ?,
              barcode = ?, expiry_date = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
      [input.name, input.nameHi, aliases, input.category, input.unit, input.pricePaise, input.costPaise, input.lowStockAt, input.barcode, input.expiryDate, now, id]
    );
    return id;
  }
  const productId = newId();
  await db.runAsync(
    `INSERT INTO products (id, name, name_hi, aliases, category, unit, price_paise, cost_paise, low_stock_at, barcode, expiry_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [productId, input.name, input.nameHi, aliases, input.category, input.unit, input.pricePaise, input.costPaise, input.lowStockAt, input.barcode, input.expiryDate, now, now]
  );
  return productId;
}

export function getProduct(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Product>(`SELECT * FROM products WHERE id = ? AND deleted_at IS NULL`, [id]);
}

/** Every stock change goes through stock_movements; the trigger updates products.stock_qty. */
export async function moveStock(db: SQLiteDatabase, productId: string, delta: number, reason: 'purchase' | 'adjust') {
  if (!delta) return;
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO stock_movements (id, product_id, delta, reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [newId(), productId, delta, reason, now, now]
  );
}

export async function removeProduct(db: SQLiteDatabase, id: string) {
  const now = Date.now();
  await db.runAsync(`UPDATE products SET deleted_at = ?, barcode = NULL, updated_at = ?, dirty = 1 WHERE id = ?`, [now, now, id]);
}
