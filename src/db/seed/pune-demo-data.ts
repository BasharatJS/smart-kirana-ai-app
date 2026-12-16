import type { Lang, Unit } from '../types';

/**
 * "Shree Ganesh Kirana Stores, Kothrud, Pune" — fictional demo store for the portfolio.
 * Brands are used only as everyday product names; barcodes are demo values, not real GTINs.
 */

export const DEMO_SHOP = {
  name: 'Shree Ganesh Kirana Stores',
  owner_name: 'Sunil Jadhav',
  phone: '9800000000',
  upi_id: 'shreeganesh.demo@upi',
  address: 'Shop 4, Karve Road, near Kothrud Depot',
  city: 'Pune',
  language: 'mr' as Lang,
};

export interface DemoProduct {
  key: string;
  name: string;
  name_hi?: string;
  name_mr?: string;
  aliases: string[];
  brand?: string;
  category: string;
  barcode?: string;
  unit: Unit;
  mrp?: number; // ₹
  price: number; // ₹ selling
  cost: number; // ₹ purchase
  stock_now: number;
  low_stock_at: number;
  expiry_in_days?: number;
  /** average units sold per day — drives generated sales history (0 = dead stock) */
  daily_demand: number;
}

export const DEMO_PRODUCTS: DemoProduct[] = [
  { key: 'sugar', name: 'Sugar (loose)', name_hi: 'चीनी', name_mr: 'साखर', aliases: ['chini', 'sakhar', 'shakkar', 'sugar'], category: 'staples', unit: 'kg', price: 46, cost: 41, stock_now: 60, low_stock_at: 10, daily_demand: 4 },
  { key: 'atta', name: 'Aashirvaad Atta 5kg', name_hi: 'आटा', name_mr: 'पीठ', aliases: ['atta', 'gehu ka atta', 'pith', 'kanik'], brand: 'Aashirvaad', category: 'staples', barcode: '8900000100015', unit: 'pack', mrp: 285, price: 270, cost: 248, stock_now: 20, low_stock_at: 5, daily_demand: 1.5 },
  { key: 'rice', name: 'Kolam Rice (loose)', name_hi: 'चावल', name_mr: 'तांदूळ', aliases: ['chawal', 'tandul', 'rice', 'kolam'], category: 'staples', unit: 'kg', price: 62, cost: 54, stock_now: 80, low_stock_at: 15, daily_demand: 5 },
  { key: 'toor', name: 'Toor Dal', name_hi: 'तूर दाल', name_mr: 'तूरडाळ', aliases: ['toor dal', 'arhar', 'turdal', 'dal'], category: 'staples', unit: 'kg', price: 165, cost: 148, stock_now: 4, low_stock_at: 5, daily_demand: 1.6 },
  { key: 'oil', name: 'Fortune Sunflower Oil 1L', name_hi: 'तेल', name_mr: 'तेल', aliases: ['tel', 'oil', 'fortune', 'sunflower'], brand: 'Fortune', category: 'staples', barcode: '8900000100022', unit: 'pc', mrp: 165, price: 158, cost: 146, stock_now: 30, low_stock_at: 6, daily_demand: 2.2 },
  { key: 'salt', name: 'Tata Salt 1kg', name_hi: 'नमक', name_mr: 'मीठ', aliases: ['namak', 'meeth', 'salt'], brand: 'Tata', category: 'staples', barcode: '8900000100039', unit: 'pc', mrp: 28, price: 28, cost: 24, stock_now: 40, low_stock_at: 8, daily_demand: 1.4 },
  { key: 'poha', name: 'Poha (thick)', name_hi: 'पोहा', name_mr: 'पोहे', aliases: ['poha', 'pohe', 'chivda'], category: 'staples', unit: 'kg', price: 58, cost: 49, stock_now: 30, low_stock_at: 6, daily_demand: 2.5 },
  { key: 'jaggery', name: 'Gul (Jaggery)', name_hi: 'गुड़', name_mr: 'गूळ', aliases: ['gud', 'gul', 'jaggery'], category: 'staples', unit: 'kg', price: 70, cost: 58, stock_now: 15, low_stock_at: 3, daily_demand: 0.6 },
  { key: 'milk', name: 'Amul Taaza Milk 500ml', name_hi: 'दूध', name_mr: 'दूध', aliases: ['doodh', 'dudh', 'milk', 'amul'], brand: 'Amul', category: 'dairy', barcode: '8900000100046', unit: 'pc', mrp: 28, price: 28, cost: 25.5, stock_now: 14, low_stock_at: 20, expiry_in_days: 2, daily_demand: 22 },
  { key: 'curd', name: 'Chitale Dahi 400g', name_hi: 'दही', name_mr: 'दही', aliases: ['dahi', 'curd'], brand: 'Chitale', category: 'dairy', barcode: '8900000100053', unit: 'pc', mrp: 45, price: 45, cost: 39, stock_now: 12, low_stock_at: 6, expiry_in_days: 4, daily_demand: 5 },
  { key: 'butter', name: 'Amul Butter 100g', name_hi: 'मक्खन', name_mr: 'लोणी', aliases: ['butter', 'makhan', 'loni'], brand: 'Amul', category: 'dairy', barcode: '8900000100060', unit: 'pc', mrp: 60, price: 60, cost: 53, stock_now: 14, low_stock_at: 4, expiry_in_days: 60, daily_demand: 1.2 },
  { key: 'bread', name: 'Modern Bread 400g', name_hi: 'ब्रेड', name_mr: 'पाव', aliases: ['bread', 'pav', 'double roti'], brand: 'Modern', category: 'bakery', barcode: '8900000100077', unit: 'pc', mrp: 45, price: 45, cost: 39, stock_now: 5, low_stock_at: 8, expiry_in_days: 3, daily_demand: 9 },
  { key: 'parleg', name: 'Parle-G 250g', aliases: ['parle g', 'biscuit', 'parle'], brand: 'Parle', category: 'snacks', barcode: '8900000100084', unit: 'pc', mrp: 25, price: 25, cost: 21.5, stock_now: 48, low_stock_at: 12, expiry_in_days: 120, daily_demand: 6 },
  { key: 'maggi', name: 'Maggi Masala Noodles 70g', aliases: ['maggi', 'noodles'], brand: 'Nestle', category: 'snacks', barcode: '8900000100091', unit: 'pc', mrp: 14, price: 14, cost: 12, stock_now: 60, low_stock_at: 15, expiry_in_days: 200, daily_demand: 8 },
  { key: 'chivda', name: 'Chitale Bakarwadi 250g', aliases: ['bakarwadi', 'chitale'], brand: 'Chitale', category: 'snacks', barcode: '8900000100107', unit: 'pc', mrp: 110, price: 110, cost: 94, stock_now: 15, low_stock_at: 4, expiry_in_days: 45, daily_demand: 1.3 },
  { key: 'tea', name: 'Tata Tea Gold 250g', name_hi: 'चाय पत्ती', name_mr: 'चहा पावडर', aliases: ['chai patti', 'chaha', 'tea'], brand: 'Tata', category: 'beverages', barcode: '8900000100114', unit: 'pc', mrp: 155, price: 150, cost: 133, stock_now: 3, low_stock_at: 5, daily_demand: 1.8 },
  { key: 'coffee', name: 'Bru Instant Coffee 50g', aliases: ['coffee', 'bru'], brand: 'Bru', category: 'beverages', barcode: '8900000100121', unit: 'pc', mrp: 110, price: 105, cost: 92, stock_now: 10, low_stock_at: 3, daily_demand: 0.5 },
  { key: 'soap', name: 'Lifebuoy Soap 100g', name_hi: 'साबुन', name_mr: 'साबण', aliases: ['sabun', 'saban', 'soap', 'lifebuoy'], brand: 'Lifebuoy', category: 'personal_care', barcode: '8900000100138', unit: 'pc', mrp: 38, price: 36, cost: 30, stock_now: 36, low_stock_at: 8, daily_demand: 2 },
  { key: 'paste', name: 'Colgate Strong Teeth 200g', aliases: ['colgate', 'toothpaste', 'manjan'], brand: 'Colgate', category: 'personal_care', barcode: '8900000100145', unit: 'pc', mrp: 125, price: 118, cost: 102, stock_now: 15, low_stock_at: 4, daily_demand: 0.8 },
  { key: 'surf', name: 'Surf Excel Easy Wash 1kg', aliases: ['surf', 'detergent', 'washing powder'], brand: 'Surf Excel', category: 'household', barcode: '8900000100152', unit: 'pc', mrp: 140, price: 135, cost: 118, stock_now: 16, low_stock_at: 4, daily_demand: 1 },
  { key: 'vim', name: 'Vim Bar 300g', aliases: ['vim', 'bartan sabun'], brand: 'Vim', category: 'household', barcode: '8900000100169', unit: 'pc', mrp: 30, price: 30, cost: 25, stock_now: 24, low_stock_at: 6, daily_demand: 1.2 },
  { key: 'agarbatti', name: 'Cycle Agarbatti', aliases: ['agarbatti', 'udbatti'], brand: 'Cycle', category: 'pooja', barcode: '8900000100176', unit: 'pc', mrp: 50, price: 50, cost: 40, stock_now: 20, low_stock_at: 5, daily_demand: 0.9 },
  { key: 'eggs', name: 'Eggs (tray of 6)', name_hi: 'अंडे', name_mr: 'अंडी', aliases: ['ande', 'andi', 'egg', 'anda'], category: 'dairy', unit: 'pack', price: 42, cost: 36, stock_now: 20, low_stock_at: 6, expiry_in_days: 10, daily_demand: 3 },
  { key: 'onion', name: 'Onion', name_hi: 'प्याज़', name_mr: 'कांदा', aliases: ['pyaz', 'kanda', 'onion'], category: 'vegetables', unit: 'kg', price: 40, cost: 30, stock_now: 50, low_stock_at: 10, daily_demand: 5 },
  { key: 'potato', name: 'Potato', name_hi: 'आलू', name_mr: 'बटाटा', aliases: ['aloo', 'batata', 'potato'], category: 'vegetables', unit: 'kg', price: 35, cost: 26, stock_now: 50, low_stock_at: 10, daily_demand: 4.5 },
  // Slow / dead stock — the AI should flag these.
  { key: 'horlicks', name: 'Horlicks Kesar Badam 500g', aliases: ['horlicks'], brand: 'Horlicks', category: 'beverages', barcode: '8900000100183', unit: 'pc', mrp: 320, price: 310, cost: 272, stock_now: 8, low_stock_at: 2, expiry_in_days: 25, daily_demand: 0 },
  { key: 'pasta', name: 'Imported Penne Pasta 500g', aliases: ['pasta', 'penne'], category: 'snacks', barcode: '8900000100190', unit: 'pc', mrp: 199, price: 189, cost: 150, stock_now: 9, low_stock_at: 2, expiry_in_days: 40, daily_demand: 0 },
  { key: 'ketchup', name: 'Kissan Ketchup 950g', aliases: ['ketchup', 'sauce'], brand: 'Kissan', category: 'snacks', barcode: '8900000100206', unit: 'pc', mrp: 165, price: 160, cost: 138, stock_now: 7, low_stock_at: 2, daily_demand: 0.1 },
];

export interface DemoCustomer {
  key: string;
  name: string;
  nickname?: string;
  phone: string;
  area: string;
  language: Lang;
  credit_limit: number; // ₹
  /** share of this customer's purchases that go on udhaar (0..1) */
  udhaar_ratio: number;
  /** how many days between payments (0 = never pays) */
  pays_every_days: number;
}

// Phone numbers are fictional (98000-xxxxx range) so a demo "Send reminder" never reaches a real person.
export const DEMO_CUSTOMERS: DemoCustomer[] = [
  { key: 'patil', name: 'Rajesh Patil', nickname: 'Patil Saheb', phone: '9800000101', area: 'Kothrud', language: 'mr', credit_limit: 5000, udhaar_ratio: 0.8, pays_every_days: 7 },
  { key: 'deshmukh', name: 'Sunanda Deshmukh', nickname: 'Deshmukh Kaku', phone: '9800000102', area: 'Karve Nagar', language: 'mr', credit_limit: 3000, udhaar_ratio: 0.6, pays_every_days: 10 },
  { key: 'sharma', name: 'Anil Sharma', nickname: 'Sharma ji', phone: '9800000103', area: 'Kothrud', language: 'hinglish', credit_limit: 4000, udhaar_ratio: 0.7, pays_every_days: 15 },
  { key: 'kulkarni', name: 'Madhav Kulkarni', nickname: 'Kulkarni Kaka', phone: '9800000104', area: 'Erandwane', language: 'mr', credit_limit: 2500, udhaar_ratio: 0.3, pays_every_days: 5 },
  { key: 'shaikh', name: 'Imran Shaikh', nickname: 'Imran bhai', phone: '9800000105', area: 'Warje', language: 'hinglish', credit_limit: 2000, udhaar_ratio: 0.9, pays_every_days: 0 },
  { key: 'joshi', name: 'Pooja Joshi', phone: '9800000106', area: 'Paud Road', language: 'en', credit_limit: 1500, udhaar_ratio: 0.2, pays_every_days: 4 },
  { key: 'shinde', name: 'Ganesh Shinde', nickname: 'Shinde Mama', phone: '9800000107', area: 'Kothrud', language: 'mr', credit_limit: 3000, udhaar_ratio: 0.75, pays_every_days: 12 },
  { key: 'gupta', name: 'Ramesh Gupta', nickname: 'Gupta ji', phone: '9800000108', area: 'Karve Nagar', language: 'hi', credit_limit: 3500, udhaar_ratio: 0.5, pays_every_days: 8 },
  { key: 'pawar', name: 'Snehal Pawar', phone: '9800000109', area: 'Bavdhan', language: 'mr', credit_limit: 1000, udhaar_ratio: 0.1, pays_every_days: 3 },
  { key: 'iyer', name: 'Lakshmi Iyer', nickname: 'Iyer Aunty', phone: '9800000110', area: 'Erandwane', language: 'en', credit_limit: 2000, udhaar_ratio: 0.4, pays_every_days: 9 },
];

/** Sample inputs the demo AI screens can replay without a mic, camera or API key. */
export const DEMO_VOICE_SAMPLES = [
  { lang: 'hinglish' as Lang, text: 'Sharma ji ke khate mein 2 kilo chini aur ek Fortune tel likh do' },
  { lang: 'hi' as Lang, text: 'शर्मा जी के खाते में 2 किलो चीनी और एक फॉर्च्यून तेल लिख दो' },
  { lang: 'mr' as Lang, text: 'Patil sahebanchya navavar 2 kilo sakhar ani ek Fortune tel lihun ghe' },
  { lang: 'en' as Lang, text: 'Add 1 Aashirvaad atta, 6 eggs and 2 Maggi for Pooja Joshi, paid by UPI' },
];
