import { create } from 'zustand';

import type { BillSource, Product, Unit } from '@/db/types';

export interface DraftItem {
  key: string; // product id, or a temp key for items not in inventory
  productId: string | null;
  name: string;
  unit: Unit;
  qty: number;
  pricePaise: number;
  stockQty: number | null;
}

export type DraftPayMode = 'cash' | 'upi' | 'udhaar';

/** What the AI (or offline parser) understood — shown as a banner on the bill editor. */
export interface AiNote {
  transcript: string;
  engine: 'gemini' | 'offline';
  unmatched: string[];
  confidence: number | null;
}

interface BillDraft {
  items: DraftItem[];
  customerId: string | null;
  discountPaise: number;
  payMode: DraftPayMode;
  /** with udhaar: amount paid right now (rest goes to the khata) */
  paidNowPaise: number;
  source: BillSource;
  rawInput: string | null;
  aiNote: AiNote | null;

  addProduct: (p: Pick<Product, 'id' | 'name' | 'unit' | 'price_paise' | 'stock_qty'>, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  setPrice: (key: string, pricePaise: number) => void;
  remove: (key: string) => void;
  setCustomer: (id: string | null) => void;
  setDiscount: (paise: number) => void;
  setPayMode: (m: DraftPayMode) => void;
  setPaidNow: (paise: number) => void;
  setSource: (s: BillSource) => void;
  setAiNote: (note: AiNote | null) => void;
  reset: () => void;
}

const EMPTY = {
  items: [] as DraftItem[],
  customerId: null,
  discountPaise: 0,
  payMode: 'cash' as DraftPayMode,
  paidNowPaise: 0,
  source: 'manual' as BillSource,
  rawInput: null,
  aiNote: null as AiNote | null,
};

/** Loose items (kg, l) step by half; packaged items by one. */
export const qtyStep = (unit: Unit) => (unit === 'kg' || unit === 'l' ? 0.5 : unit === 'g' || unit === 'ml' ? 100 : 1);

export const useBillDraft = create<BillDraft>((set) => ({
  ...EMPTY,
  addProduct: (p, qty) =>
    set((s) => {
      const existing = s.items.find((i) => i.productId === p.id);
      const step = qty ?? qtyStep(p.unit);
      if (existing) {
        return { items: s.items.map((i) => (i === existing ? { ...i, qty: round(i.qty + step) } : i)) };
      }
      return {
        items: [
          ...s.items,
          { key: p.id, productId: p.id, name: p.name, unit: p.unit, qty: step, pricePaise: p.price_paise, stockQty: p.stock_qty },
        ],
      };
    }),
  setQty: (key, qty) =>
    set((s) => ({ items: qty <= 0 ? s.items.filter((i) => i.key !== key) : s.items.map((i) => (i.key === key ? { ...i, qty: round(qty) } : i)) })),
  setPrice: (key, pricePaise) => set((s) => ({ items: s.items.map((i) => (i.key === key ? { ...i, pricePaise } : i)) })),
  remove: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key) })),
  setCustomer: (customerId) => set((s) => ({ customerId, payMode: !customerId && s.payMode === 'udhaar' ? 'cash' : s.payMode })),
  setDiscount: (discountPaise) => set({ discountPaise: Math.max(0, discountPaise) }),
  setPayMode: (payMode) => set({ payMode, paidNowPaise: 0 }),
  setPaidNow: (paidNowPaise) => set({ paidNowPaise: Math.max(0, paidNowPaise) }),
  setSource: (source) => set({ source }),
  setAiNote: (aiNote) => set({ aiNote, rawInput: aiNote?.transcript ?? null }),
  reset: () => set(EMPTY),
}));

const round = (n: number) => Math.round(n * 1000) / 1000;

export function draftTotals(d: Pick<BillDraft, 'items' | 'discountPaise' | 'payMode' | 'paidNowPaise'>) {
  const subtotal = d.items.reduce((s, i) => s + Math.round(i.pricePaise * i.qty), 0);
  const discount = Math.min(d.discountPaise, subtotal);
  const total = subtotal - discount;
  const paid = d.payMode === 'udhaar' ? Math.min(d.paidNowPaise, total) : total;
  return { subtotal, discount, total, paid, udhaar: total - paid };
}
