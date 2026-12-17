/**
 * Offline bill understanding.
 *
 * 1. `parseBillText` — a small rule-based parser for typed/spoken bills in Hinglish, Hindi
 *    (Devanagari), Marathi and English. It powers the demo without internet and is the
 *    fallback when Gemini is unavailable.
 * 2. `matchProduct` / `matchCustomer` — fuzzy matching against the shop's own inventory
 *    and khata, also used as a second pass over Gemini's answer.
 */
import type { Customer, Product, Unit } from '@/db/types';

export type ParsedPayMode = 'cash' | 'upi' | 'udhaar' | 'unknown';

export interface ParsedItem {
  name: string;
  productId: string | null;
  qty: number;
  unit: Unit | null;
  pricePaise: number | null;
}

export interface ParsedBill {
  transcript: string;
  customerId: string | null;
  customerName: string | null;
  payMode: ParsedPayMode;
  items: ParsedItem[];
  confidence: number | null;
}

export type MatchProduct = Pick<Product, 'id' | 'name' | 'name_hi' | 'name_mr' | 'aliases' | 'unit'>;
export type MatchCustomer = Pick<Customer, 'id' | 'name' | 'nickname'>;

// ---------------------------------------------------------------- normalisation

const VOWELS: Record<string, string> = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri', ऑ: 'o', ऍ: 'e' };
const MATRAS: Record<string, string> = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॅ': 'e', 'ॉ': 'o' };
const CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', ळ: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
};
const DIGITS: Record<string, string> = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };

/** Rough Devanagari → Latin so "शर्मा जी", "चीनी", "किलो" match "sharma ji", "chini", "kilo". */
export function transliterate(input: string) {
  let out = '';
  const chars = [...input];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      const nextIsMark = next !== undefined && (MATRAS[next] !== undefined || next === '्' || next === '़');
      const wordEnds = next === undefined || !/[ऀ-ॿ]/.test(next);
      if (!nextIsMark && !wordEnds) out += 'a'; // inherent vowel, dropped at word end (schwa deletion)
    } else if (MATRAS[c] !== undefined) out += MATRAS[c];
    else if (VOWELS[c]) out += VOWELS[c];
    else if (c === 'ं' || c === 'ँ') out += 'n';
    else if (DIGITS[c]) out += DIGITS[c];
    else if (c === '्' || c === '़' || c === 'ः') continue;
    else out += c;
  }
  return out;
}

/** lower-case, Latin, single vowels, no punctuation — the form every comparison uses. */
export function fold(s: string) {
  return transliterate(s.toLowerCase())
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/w/g, 'v')
    .replace(/ph/g, 'f')
    .replace(/\s+/g, ' ')
    .trim();
}

const hasWord = (text: string, key: string) => key.length >= 2 && new RegExp(`(^|\\s)${escape(key)}(?=\\s|$|[a-z]{0,6}(\\s|$))`).test(text);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------------------------------------------------------------- matching

function productKeys(p: MatchProduct) {
  let aliases: string[] = [];
  try {
    aliases = JSON.parse(p.aliases || '[]');
  } catch {
    aliases = [];
  }
  const base = p.name.replace(/\(.*?\)/g, '').replace(/\d+\s*(g|kg|ml|l)\b/gi, '');
  return [base, p.name, p.name_hi, p.name_mr, ...aliases]
    .filter((k): k is string => !!k)
    .map(fold)
    .filter((k) => k.length >= 2);
}

/** Best product for a spoken/written item name, or null. */
export function matchProduct(name: string, products: MatchProduct[]) {
  const q = fold(name);
  if (!q) return null;
  let best: { p: MatchProduct; score: number } | null = null;
  for (const p of products) {
    for (const k of productKeys(p)) {
      let score = 0;
      if (q === k) score = 100;
      else if (hasWord(q, k)) score = 60 + k.length;
      else if (k.length >= 4 && hasWord(k, q)) score = 40 + q.length;
      if (score && (!best || score > best.score)) best = { p, score };
    }
  }
  return best?.p ?? null;
}

/** Longest first, so "pooja joshi" is removed before "joshi". */
function customerKeys(c: MatchCustomer) {
  return [c.nickname, c.name, ...c.name.split(' ').filter((w) => w.length >= 4), ...(c.nickname ?? '').split(' ').filter((w) => w.length >= 4)]
    .filter((k): k is string => !!k)
    .map(fold)
    .sort((a, b) => b.length - a.length);
}

export function matchCustomer(text: string, customers: MatchCustomer[]) {
  const q = fold(text);
  let best: { c: MatchCustomer; len: number } | null = null;
  for (const c of customers) {
    for (const k of customerKeys(c)) {
      if (k.length >= 3 && hasWord(q, k) && (!best || k.length > best.len)) best = { c, len: k.length };
    }
  }
  return best?.c ?? null;
}

// ---------------------------------------------------------------- rule-based parser

const NUMBER_WORDS: Record<string, number> = {
  ek: 1, one: 1, do: 2, don: 2, two: 2, tin: 3, three: 3, char: 4, four: 4, panch: 5, pach: 5, five: 5,
  chhe: 6, che: 6, saha: 6, six: 6, sat: 7, seven: 7, ath: 8, eight: 8, nau: 9, nine: 9, das: 10, daha: 10, ten: 10,
  dedh: 1.5, didh: 1.5, dhai: 2.5, adich: 2.5, adhich: 2.5, adha: 0.5, ardha: 0.5, half: 0.5, pav: 0.25, quarter: 0.25,
};

const UNIT_WORDS: Record<string, Unit> = {
  kg: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kgs: 'kg',
  g: 'g', gm: 'g', gram: 'g', grams: 'g', gms: 'g',
  l: 'l', ltr: 'l', litre: 'l', liter: 'l', litres: 'l',
  ml: 'ml',
  packet: 'pack', paket: 'pack', pack: 'pack', packets: 'pack', puda: 'pack',
  dozen: 'dozen', darjan: 'dozen',
  pc: 'pc', piece: 'pc', pieces: 'pc', nag: 'pc',
};

const SPLIT = /,|;|\n|\s(?:aur|and|ani|va|n|tatha|plus)\s|\s\+\s/;

/** Words that carry no item: verbs, postpositions, payment words. */
const FILLER =
  /\b(likh|likho|do|dena|de|dijiye|ghe|lihun|add|for|to|paid|pay|by|via|ke|ki|ka|ko|mein|me|madhe|khate|khata|ji|saheb|sahebanchya|chya|la|ne|navavar|navane|udhar|udhaar|upi|cash|gpay|phonepe|paytm|nakad|please|plz|bhai|kaku|kaka|mama|the|a|an|of|bill|banao|bana)\b/g;

function payModeOf(text: string): ParsedPayMode {
  if (/\b(udhar|udhaar|khat|khate|khata|likh|likha|navavar|navane|credit|baki|baaki)/.test(text)) return 'udhaar';
  if (/\b(upi|gpay|google pay|phonepe|fonpe|paytm|online)\b/.test(text)) return 'upi';
  if (/\b(cash|nakad|nagad|rokh|rokda)\b/.test(text)) return 'cash';
  return 'unknown';
}

function qtyBefore(prefix: string): { qty: number; unit: Unit | null } {
  const tokens = prefix.split(' ').filter(Boolean).slice(-3);
  let qty: number | null = null;
  let unit: Unit | null = null;
  for (const raw of tokens) {
    const glued = raw.match(/^(\d+(?:\.\d+)?)([a-z]+)$/); // "500g", "2kg"
    if (glued) {
      qty = Number(glued[1]);
      unit = UNIT_WORDS[glued[2]] ?? unit;
      continue;
    }
    if (/^\d+(\.\d+)?$/.test(raw)) qty = Number(raw);
    else if (NUMBER_WORDS[raw] !== undefined) qty = qty && NUMBER_WORDS[raw] < 1 ? qty + NUMBER_WORDS[raw] : NUMBER_WORDS[raw];
    else if (UNIT_WORDS[raw]) unit = UNIT_WORDS[raw];
  }
  return { qty: qty ?? 1, unit };
}

/** Every product mentioned in a segment, left to right, without overlaps (longest key wins). */
function findProducts(seg: string, products: MatchProduct[]) {
  const found: { p: MatchProduct; at: number; len: number }[] = [];
  for (const p of products) {
    for (const k of productKeys(p)) {
      const re = new RegExp(`(^|\\s)${escape(k)}(?=[a-z]{0,3}(\\s|$))`, 'g');
      for (let m = re.exec(seg); m; m = re.exec(seg)) {
        const at = m.index + m[1].length;
        // "pav kilo gul": a number word followed by a unit is a quantity, not the product "pav"
        const after = seg.slice(at + k.length).trim().split(' ')[0] ?? '';
        if (NUMBER_WORDS[k] !== undefined && UNIT_WORDS[after]) continue;
        found.push({ p, at, len: k.length });
      }
    }
  }
  found.sort((a, b) => b.len - a.len);
  const kept: typeof found = [];
  for (const f of found) {
    if (!kept.some((k) => f.at < k.at + k.len && k.at < f.at + f.len)) kept.push(f);
  }
  return kept.sort((a, b) => a.at - b.at);
}

/** Converts a spoken quantity into the product's own unit (500 g of a kg item → 0.5). */
const BASE: Partial<Record<Unit, { dim: 'w' | 'v'; f: number }>> = {
  g: { dim: 'w', f: 1 },
  kg: { dim: 'w', f: 1000 },
  ml: { dim: 'v', f: 1 },
  l: { dim: 'v', f: 1000 },
};

/** Pack size from a product name: "Aashirvaad Atta 5kg" → 5000 g, "Tata Tea Gold 250g" → 250 g. */
export function packSize(name: string): { dim: 'w' | 'v'; base: number } | null {
  const m = name.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|grams?|l|ltr|litres?|liters?|ml)\b/);
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2];
  const unit: Unit = u.startsWith('k') ? 'kg' : u === 'ml' ? 'ml' : u.startsWith('l') ? 'l' : 'g';
  const b = BASE[unit]!;
  return { dim: b.dim, base: n * b.f };
}

/**
 * Converts what the customer said into the product's own selling unit.
 * Loose items convert g↔kg / ml↔l; packed items divide by the pack size from the name,
 * so "5 kilo atta" with "Aashirvaad Atta 5kg" is 1 pack, not 5.
 */
export function toProductQty(qty: number, said: Unit | null, productUnit: Unit, productName = '') {
  if (!said || said === productUnit) return qty;
  const s = BASE[said];
  const p = BASE[productUnit];
  if (s && p) return s.dim === p.dim ? (qty * s.f) / p.f : qty;
  if (s) {
    const pack = packSize(productName);
    if (pack && pack.dim === s.dim) return Math.max(1, Math.round((qty * s.f) / pack.base));
  }
  if (said === 'dozen' && (productUnit === 'pc' || productUnit === 'pack')) return qty * 12;
  return qty;
}

export function parseBillText(text: string, products: MatchProduct[], customers: MatchCustomer[]): ParsedBill {
  const folded = fold(text);
  const customer = matchCustomer(folded, customers);
  // Split on punctuation/new lines in the raw text first (fold() removes them), then on "aur/and/ani".
  const segments = text
    .split(/[,;\n।]+/)
    .map((part) => {
      let f = fold(part);
      if (customer) for (const k of customerKeys(customer)) f = f.replace(new RegExp(`(^|\\s)${escape(k)}[a-z]*`, 'g'), ' ');
      return f;
    })
    .flatMap((f) => f.split(SPLIT))
    .map((x) => x.trim())
    .filter(Boolean);

  const items: ParsedItem[] = [];
  const add = (item: ParsedItem) => {
    const existing = item.productId ? items.find((i) => i.productId === item.productId) : null;
    if (existing) existing.qty += item.qty;
    else items.push(item);
  };

  for (const seg of segments) {
    const hits = findProducts(seg, products);
    if (!hits.length) {
      const leftover = seg.replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
      if (/[a-z]{3,}/.test(leftover)) {
        const { qty, unit } = qtyBefore(leftover);
        const name = leftover.replace(/(^|\s)[\d.]+[a-z]{0,2}(?=\s|$)/g, ' ').trim();
        if (name.length >= 3) add({ name, productId: null, qty, unit, pricePaise: null });
      }
      continue;
    }
    let prevEnd = 0;
    let prevId: string | null = null;
    for (const h of hits) {
      const between = seg.slice(prevEnd, h.at);
      // "Fortune tel": brand + generic name of the same product, said once
      if (h.p.id === prevId && !/\d/.test(between) && !between.split(' ').some((w) => NUMBER_WORDS[w] !== undefined)) {
        prevEnd = h.at + h.len;
        continue;
      }
      prevId = h.p.id;
      const { qty, unit } = qtyBefore(between);
      add({ name: h.p.name, productId: h.p.id, qty: toProductQty(qty, unit, h.p.unit, h.p.name), unit: h.p.unit, pricePaise: null });
      prevEnd = h.at + h.len;
    }
  }

  return {
    transcript: text.trim(),
    customerId: customer?.id ?? null,
    customerName: customer ? (customer.nickname ?? customer.name) : null,
    payMode: payModeOf(folded),
    items: items.filter((i) => i.productId || i.name.length >= 3),
    confidence: null,
  };
}
