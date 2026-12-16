export type Lang = 'hinglish' | 'hi' | 'mr' | 'en';
export type Unit = 'pc' | 'kg' | 'g' | 'l' | 'ml' | 'pack' | 'dozen';
export type PaymentMode = 'cash' | 'upi' | 'udhaar' | 'mixed';
export type BillSource = 'manual' | 'voice' | 'parchi' | 'barcode';

interface SyncCols {
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
  dirty: 0 | 1;
}

export interface ShopProfile extends SyncCols {
  id: string;
  name: string;
  owner_name: string | null;
  phone: string | null;
  upi_id: string | null;
  address: string | null;
  city: string | null;
  gstin: string | null;
  language: Lang;
}

export interface Customer extends SyncCols {
  id: string;
  name: string;
  nickname: string | null;
  phone: string | null;
  area: string | null;
  language: Lang;
  credit_limit_paise: number;
  balance_paise: number;
  last_txn_at: number | null;
}

export interface Product extends SyncCols {
  id: string;
  name: string;
  name_hi: string | null;
  name_mr: string | null;
  aliases: string; // JSON string[]
  brand: string | null;
  category: string;
  barcode: string | null;
  unit: Unit;
  mrp_paise: number | null;
  price_paise: number;
  cost_paise: number | null;
  stock_qty: number;
  low_stock_at: number;
  expiry_date: string | null;
}

export interface Bill extends SyncCols {
  id: string;
  bill_no: number;
  customer_id: string | null;
  subtotal_paise: number;
  discount_paise: number;
  total_paise: number;
  paid_paise: number;
  payment_mode: PaymentMode;
  source: BillSource;
  status: 'draft' | 'final' | 'void';
  raw_input: string | null;
  note: string | null;
}

export interface BillItem extends SyncCols {
  id: string;
  bill_id: string;
  product_id: string | null;
  name: string;
  qty: number;
  unit: Unit;
  price_paise: number;
  line_total_paise: number;
}

export interface LedgerEntry extends SyncCols {
  id: string;
  customer_id: string;
  bill_id: string | null;
  type: 'credit' | 'payment';
  amount_paise: number;
  mode: 'cash' | 'upi' | 'bank' | null;
  note: string | null;
}
