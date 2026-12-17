import type { SQLiteDatabase } from 'expo-sqlite';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Customer, Product, Unit } from '@/db/types';
import { matchProduct, parseBillText, toProductQty, type MatchCustomer, type MatchProduct, type ParsedBill, type ParsedPayMode } from '@/lib/bill-parser';
import { toPaise } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/app-store';
import { useBillDraft } from '@/store/bill-draft';

export type AiMode = 'voice' | 'parchi' | 'text';

export interface AiInput {
  mode: AiMode;
  text?: string;
  base64?: string;
  mimeType?: string;
  lang?: string;
}

export interface AiOutcome {
  bill: ParsedBill;
  engine: 'gemini' | 'offline';
  /** set when Gemini was tried and failed (the offline parser may have taken over) */
  error?: string;
}

export const isAiAvailable = supabase !== null;

/** Thrown for voice/photo when the user has not allowed sending data to Gemini. */
export class AiConsentError extends Error {
  constructor() {
    super('AI consent not given');
  }
}

async function inventory(db: SQLiteDatabase) {
  const [products, customers] = await Promise.all([
    db.getAllAsync<MatchProduct & { price_paise: number }>(
      `SELECT id, name, name_hi, name_mr, aliases, unit, price_paise FROM products WHERE deleted_at IS NULL`
    ),
    db.getAllAsync<MatchCustomer>(`SELECT id, name, nickname FROM customers WHERE deleted_at IS NULL`),
  ]);
  return { products, customers };
}

/** Reads a recording/photo uri as base64 on every platform. */
export async function uriToBase64(uri: string) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }
  return new File(uri).base64();
}

interface GeminiReply {
  transcript?: string;
  customer_name?: string | null;
  customer_id?: string | null;
  payment_mode?: ParsedPayMode;
  items?: { name: string; product_id?: string | null; qty: number; unit?: string; price?: number | null }[];
  confidence?: number;
  error?: string;
}

/** Gemini's ids are re-checked against the local DB; names it could not place get a local fuzzy match. */
function fromGemini(r: GeminiReply, products: MatchProduct[], customers: MatchCustomer[]): ParsedBill {
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = (r.items ?? []).map((it) => {
    const p = (it.product_id && byId.get(it.product_id)) || matchProduct(it.name, products);
    const said = (it.unit as Unit | undefined) ?? null;
    const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
    return {
      name: p?.name ?? it.name,
      productId: p?.id ?? null,
      qty: p ? toProductQty(qty, said, p.unit, p.name) : qty,
      unit: p?.unit ?? said,
      pricePaise: it.price ? toPaise(it.price) : null,
    };
  });
  const customer =
    customers.find((c) => c.id === r.customer_id) ??
    (r.customer_name ? customers.find((c) => [c.name, c.nickname].some((n) => n && n.toLowerCase() === r.customer_name!.toLowerCase())) : undefined);
  return {
    transcript: r.transcript ?? '',
    customerId: customer?.id ?? null,
    customerName: customer ? (customer.nickname ?? customer.name) : (r.customer_name ?? null),
    payMode: r.payment_mode ?? 'unknown',
    items,
    confidence: typeof r.confidence === 'number' ? r.confidence : null,
  };
}

/**
 * Understands a bill from voice, a parchi photo or typed text.
 * Gemini (through the `ai-parse` Edge Function) when configured; typed text falls back to
 * the offline parser so the demo always works.
 */
export async function understandBill(db: SQLiteDatabase, input: AiInput): Promise<AiOutcome> {
  const { products, customers } = await inventory(db);
  const offline = (error?: string): AiOutcome => ({ bill: parseBillText(input.text ?? '', products, customers), engine: 'offline', error });

  if (!supabase) {
    if (input.mode === 'text') return offline();
    throw new Error('AI is not configured (Supabase keys missing)');
  }

  // Nothing leaves the phone without consent (checked here, not only in the UI).
  if (useAppStore.getState().aiConsent !== 'yes') {
    if (input.mode === 'text') return offline();
    throw new AiConsentError();
  }

  try {
    const { data, error } = await supabase.functions.invoke<GeminiReply>('ai-parse', {
      body: {
        mode: input.mode,
        text: input.text,
        data: input.base64,
        mimeType: input.mimeType,
        lang: input.lang,
        products: products.map((p) => ({ id: p.id, name: p.name, aliases: [p.name_hi, p.name_mr, p.aliases].filter(Boolean).join(' '), unit: p.unit })),
        customers: customers.map((c) => ({ id: c.id, name: c.name, nickname: c.nickname })),
      },
    });
    if (error) throw new Error(await describeError(error));
    if (!data || data.error) throw new Error(data?.error ?? 'Empty AI reply');
    return { bill: fromGemini(data, products, customers), engine: 'gemini' };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (input.mode === 'text') return offline(msg);
    throw new Error(msg);
  }
}

async function describeError(error: { message: string; context?: unknown }) {
  const ctx = error.context as Response | undefined;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json();
      if (body?.error) return String(body.error);
    } catch {
      /* not JSON */
    }
    if (ctx.status === 404) return 'ai-parse function is not deployed yet';
  }
  if (/failed to send a request|failed to fetch|network/i.test(error.message)) return 'AI server not reachable (is ai-parse deployed?)';
  return error.message;
}

/** Puts a parsed bill into the bill editor draft. Returns how many items were matched. */
export async function applyToDraft(db: SQLiteDatabase, outcome: AiOutcome, source: 'voice' | 'parchi') {
  const { bill } = outcome;
  const draft = useBillDraft.getState();
  draft.reset();
  draft.setSource(source);

  const ids = bill.items.map((i) => i.productId).filter((x): x is string => !!x);
  const rows = ids.length
    ? await db.getAllAsync<Pick<Product, 'id' | 'name' | 'unit' | 'price_paise' | 'stock_qty'>>(
        `SELECT id, name, unit, price_paise, stock_qty FROM products WHERE id IN (${ids.map(() => '?').join(',')})`,
        ids
      )
    : [];
  const byId = new Map(rows.map((r) => [r.id, r]));

  const unmatched: string[] = [];
  for (const it of bill.items) {
    const p = it.productId ? byId.get(it.productId) : undefined;
    if (!p) {
      unmatched.push(it.name);
      continue;
    }
    draft.addProduct(p, Math.round(it.qty * 1000) / 1000);
    if (it.pricePaise) draft.setPrice(p.id, it.pricePaise);
  }

  if (bill.customerId) {
    const exists = await db.getFirstAsync<Pick<Customer, 'id'>>(`SELECT id FROM customers WHERE id = ?`, [bill.customerId]);
    if (exists) draft.setCustomer(bill.customerId);
  }
  const { customerId } = useBillDraft.getState();
  if (bill.payMode === 'udhaar' && customerId) draft.setPayMode('udhaar');
  else if (bill.payMode === 'upi') draft.setPayMode('upi');
  else draft.setPayMode('cash');

  draft.setAiNote({ transcript: bill.transcript, engine: outcome.engine, unmatched, confidence: bill.confidence });
  return bill.items.length - unmatched.length;
}
