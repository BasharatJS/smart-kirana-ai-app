# DukaanSaathi AI — Architecture & Build Plan

Smart Kirana & Udhaar Khata Manager. Offline-first Expo app (Android, iOS, web), built as a
portfolio piece that a client can try **in the browser with one click**, without a Play Store listing.

---

## 1. Architecture at a glance

```
┌──────────────────────────── Device (Android / iOS / Browser) ────────────────────────────┐
│  Expo Router screens (NativeWind UI, FlashList)                                          │
│        │ read/write                    │ UI state                                        │
│        ▼                               ▼                                                 │
│  expo-sqlite  (source of truth)     Zustand (language, dataVersion, draft bill)          │
│   tables + triggers + dirty flag                                                         │
│        │                                                                                 │
│  Sync engine (push dirty rows, pull updated_at > lastSync)  ◄── NetInfo online?          │
└────────┼─────────────────────────────────────────────────────────────────────────────────┘
         ▼
┌──────────── Supabase ────────────┐        ┌─────────── Google Gemini ───────────┐
│ Postgres (RLS per shop)          │        │ Structured JSON output              │
│ Auth (phone OTP / email)         │◄──────►│ (called only from Edge Function —   │
│ Edge Function `ai-parse`         │        │  API key never ships in the app)    │
│ demo_snapshots (public read)     │        └─────────────────────────────────────┘
└──────────────────────────────────┘
```

**Key decisions**

| Decision | Why |
|---|---|
| SQLite is the source of truth; cloud is backup | Shop works with zero network; every screen is instant. |
| UUIDs made on device, money in paise, qty as REAL | Offline inserts never clash; no ₹ rounding bugs; "1.5 kilo chini" works. |
| Balances and stock kept by SQLite triggers | Ledger and stock movements are the audit trail; derived totals can't drift. |
| Gemini behind a Supabase Edge Function | A public web demo must never expose an API key. |
| Demo mode with canned AI responses | Portfolio works even if the API quota runs out or there's no backend. |
| Web fallbacks for camera/mic | Browser users get file upload + sample clips instead of a broken screen. |

---

## 2. Feature list

### From your brief
1. **Multilingual Voice-to-Bill** — Hinglish / Marathi / English → editable bill.
2. **Parchi OCR** — photo of handwritten list → items matched to inventory prices.
3. **Udhaar Khata + WhatsApp reminder** — 1-tap polite message in customer's language + UPI link.
4. **Inventory & barcode billing** — scan → add to bill → auto stock deduction.
5. **AI stock insights** — low stock, dead stock, expiry, weekend demand.
6. **PDF receipt** — expo-print → expo-sharing to WhatsApp (A4 + 58mm thermal layout).
7. **Pune Demo Store** — one click, realistic data, works on web.

### Added by me (high impact for a demo)
8. **UPI QR on every receipt and reminder** — `upi://pay?pa=…&am=…` deep link + QR image. Shopkeepers love this.
9. **Galla Band (day-end summary)** — cash vs UPI vs udhaar today, top items, one-tap share to owner's WhatsApp.
10. **Udhaar risk score** — AI flags customers whose dues keep growing / haven't paid in N days.
11. **Supplier bill → stock in** — photo of wholesaler's bill updates stock and cost price (same OCR pipeline as parchi).
12. **Voice questions** — "Maggi kitna bacha hai?", "Patil saheb ka kitna baaki hai?" answered from local DB.
13. **Festival-aware restock** — Ganpati / Diwali / Gudi Padwa calendar boosts predictions (very Pune-specific, good demo story).
14. **3-language UI** — Hinglish / मराठी / English toggle (expo-localization for default).
15. **Guided demo tour** — "Try this" chips on each screen (sample voice clip, sample parchi photo) so a client sees AI in 10 seconds.
16. **App lock** — PIN / fingerprint (expo-local-authentication) because the khata is sensitive.

---

## 3. Milestones

### M1 — Foundation ✅ (done in this commit)
- Expo SDK 58, TypeScript, Expo Router (`src/app`), React Compiler, typed routes.
- NativeWind v4 + Tailwind 3 (brand colors `brand`, `khata`, `ink`).
- expo-sqlite schema v1 with migrations via `PRAGMA user_version` (`src/db/migrations.ts`).
- Web support: wasm asset + COOP/COEP headers (dev in `metro.config.js`, prod in `app.json`).
- Pune demo seed: 10 customers, 28 products, 15 days of bills/udhaar/payments (`src/db/seed/`).
- Supabase cloud schema with RLS + public `demo_snapshots` (`supabase/migrations/0001_init.sql`).
- Verified: typecheck, `expo export --platform web`, demo loads and persists in the browser.

### M2 — App shell & core data screens ✅ (UI done; repos for bill creation move to M3)
- Done: native tabs (iOS Liquid Glass / Android Material 3), floating glass tab bar on web, glass UI kit
  (`src/components/ui`), desktop "phone frame" for the portfolio, Home dashboard with 7-day chart and
  rule-based AI insights, Khata list + customer ledger + payment entry + WhatsApp/UPI reminder,
  Stock list with filters, Bill hub UI, More (language, Supabase status, demo controls).
- Tabs: **Home** (dashboard) · **Bill** · **Khata** · **Stock** · **More**.
- Repositories (`src/db/repos/*.ts`): `createBill()` in one transaction → bill, items, stock movements, udhaar ledger.
- Customer list + detail (ledger timeline, "Payment received" sheet).
- Product list with search, category filter, add/edit product, stock adjust.
- FlashList everywhere; empty states; language toggle.

### M3 — Billing, receipts, WhatsApp ✅
- Done: bill editor (customer pick, alias search, qty stepper, price edit, discount, cash/UPI/udhaar +
  part-payment), atomic `createBill` (bill → items → stock → khata), continuous barcode scanner with
  web demo-barcode chips, receipt screen with UPI QR, PDF share (native) / iframe print (web), WhatsApp
  text receipt. Receipts open from Home recent bills and the customer ledger.
- Manual bill editor (qty stepper, price edit, discount, cash/UPI/udhaar split).
- Barcode scanner (`expo-camera` CameraView `onBarcodeScanned`); web fallback: type/paste barcode.
- PDF receipt (`expo-print` HTML template, A4 + 58mm) → `expo-sharing`; web: download/print.
- WhatsApp reminder: `https://wa.me/91XXXXXXXXXX?text=…` + UPI deep link + QR; templates in 3 languages.

### M4 — AI: Voice-to-Bill & Parchi OCR ✅
- Done: `supabase/functions/ai-parse` (Gemini, JSON schema, model fallback, size + rate limits),
  expo-audio recording on the Bill tab, parchi photo via expo-image-picker (`/parchi`), typed bills,
  offline rule-based parser (`src/lib/bill-parser.ts`: Hinglish/Hindi/Marathi/English, Devanagari
  transliteration, number words, units) used as fallback and for the demo samples, "AI understood"
  banner with unmatched items on the bill editor. Animated splash + new app icon.
- Supabase Edge Function `ai-parse` (Deno): receives audio/image (base64) + inventory/customer name lists, calls Gemini with a **response JSON schema**:
  `{ customer: {name, matched_id?}, items: [{name, qty, unit, matched_product_id?, price?}], payment_mode?, confidence }`.
- Fuzzy match on device using `products.aliases` and `customers.nickname` as a second pass.
- `expo-audio` recorder (web: MediaRecorder; HTTPS needed) → review screen → editable bill.
- Parchi: `expo-camera` takePicture / `expo-image-picker` (web: file input) → same review screen.
- Demo mode: canned responses for the bundled sample clips/photos when there's no backend.

### M5 — Insights & notifications 🟡 (mostly done)
- Done: Insights screen (`/insights`) — Galla Band day-end summary with WhatsApp share, restock list
  from 15-day sales speed with order quantity, explainable Udhaar risk score (limit use, days since last
  payment, growing udhaar), festival plan matched to stock (`src/lib/festivals.ts`, dates checked yearly).
  Also closed M2 gaps: add/edit/remove customer, add/edit/remove product, stock in and stock count fix.
- Left: `expo-notifications` morning alert (needs the APK build to test properly) and Gemini rewriting
  insights in the shopkeeper's language (needs an `ai-parse` update and redeploy).
- Local analytics SQL: 15-day velocity per product, days-of-stock-left, dead stock (no sale in 30 days), expiry within N days.
- Gemini turns the numbers into short Hinglish/Marathi advice ("Aaj Friday hai, weekend ke liye doodh 20% badha lein") cached in `ai_insights`.
- `expo-notifications` local morning alert (native only; web shows in-app banner).
- Udhaar risk score, Galla Band summary, festival calendar.

### M6 — Cloud sync & auth
- Supabase Auth (phone OTP or email magic link); create `shops` row on first login.
- Sync engine: push `dirty = 1` rows (parents first) via upsert, pull `updated_at > last_pull`, last-write-wins, soft deletes.
- Triggered on app foreground + NetInfo reconnect + manual "Backup now". Demo mode never syncs.
- `demo_snapshots`: demo store data fetched from Supabase if available, bundled copy as fallback.

### M7 — Polish & ship the portfolio demo
- Splash/icon, dark mode, a11y labels, Hindi/Marathi fonts check.
- Guided tour, "Reset demo" button, sample media bundled.
- Deploy web (EAS Hosting) → verify COOP/COEP headers and SQLite on the live URL.
- Build Android APK (EAS Build `preview` profile) → QR on portfolio.
- Portfolio page: screenshots, 30-second screen recording, "Open Live Demo" button, APK QR.

---

## 4. Project structure

```
src/
  app/                 Expo Router screens only
  components/          UI building blocks
  db/
    migrations.ts      schema + PRAGMA user_version migrations
    types.ts           row types
    queries.ts         read queries (dashboard etc.)
    repos/             (M2) write operations in transactions
    seed/              Pune demo data + loader
  features/            (M3+) voice, parchi, khata, billing, insights
  lib/                 money, ids, supabase client, whatsapp/upi helpers
  store/               Zustand stores (UI state only)
supabase/
  migrations/          Postgres schema + RLS
  functions/ai-parse/  (M4) Gemini proxy
docs/PLAN.md
```

---

## 5. Showing it on the portfolio (no Play Store account)

**Primary: Expo Web on EAS Hosting (Tarika 1).** Client clicks "Open Live Demo" → full app runs in the
browser, Pune demo store loads in one tap. Zero install, works on laptop and phone.

- Open it in a **new tab**, not an iframe: expo-sqlite on web needs cross-origin isolation
  (COOP/COEP), which an iframe inside the portfolio page would not get.
- For a "phone frame" look on the portfolio, use a screenshot/video mockup that links to the live URL.

**Secondary: Android APK + QR (Tarika 2).** `eas build -p android --profile preview` (APK, free Expo
account, no Play Console). Shows real camera barcode scan, mic and notifications for clients who want
to try it on a phone.

**Skip: Expo Snack / Expo Go (Tarika 3).** Snack can't run this project's native modules + SQLite web
headers properly, and Expo Go links expire / need the Expo Go app — bad first impression for a client.

---

## 6. Login / OTP decision

**Use Supabase Auth phone OTP, with MSG91 sending the SMS through Supabase's "Send SMS" auth hook.**

- Firebase Auth would be a second auth system next to Supabase (two user ids, two SDKs, RLS can't use
  `auth.uid()` directly). Its phone auth also needs the paid Blaze plan.
- MSG91 is cheap for Indian numbers and handles the DLT (TRAI) template registration that every
  transactional SMS in India needs. Supabase has no built-in MSG91 provider, so a small Edge Function
  (Send SMS hook) calls MSG91's OTP API.
- For the **portfolio demo** no OTP is needed: "Continue with demo store" stays the default, and
  email OTP (free, built into Supabase) is enough for anyone who wants to try cloud backup. Phone OTP
  via MSG91 is switched on only for a real client deployment, after DLT approval.

## 7. Privacy & security checklist (India DPDP Act)

- AI consent: voice/photo go to Gemini only after "Allow AI" (checked in `src/lib/ai.ts`, not only the UI);
  turn off any time in More → Privacy & data. Typed bills stay on the device without consent.
- Privacy Policy screen (`/privacy`), linked from More, the drawer and the consent card. Add it to the
  signup screen in M6, and give it a public URL (needed for the Play Store listing).
- "Delete all my data" (More) wipes every table, settings and consent, with an explicit confirm step.
  Customers can be removed (personal details erased) once their udhaar is settled.
- No analytics, ads, cookies, pixels or location. Keep it that way, or add a consent screen first.
- Supabase: RLS on every table (owner-only via `owns_shop`), no roles to self-promote, no storage
  buckets. `ai-parse` is public until M6 adds login → then deploy without `--no-verify-jwt` and add
  account deletion (auth user + cloud rows) next to "Delete all my data".
- No payments in the app, so charges/refund policy pages are not needed. Add them if a paid plan comes.

## 8. Supabase setup (one-time)

1. Supabase dashboard → SQL Editor → paste and run `supabase/migrations/0001_init.sql`.
2. Copy `.env.example` to `.env.local` and fill the project URL and publishable key.
3. The More tab shows "Database ready" once the tables exist.
4. AI (M4): get a Gemini API key from Google AI Studio, then from the project folder:
   ```
   npx supabase login
   npx supabase secrets set GEMINI_API_KEY=<your key> --project-ref <ref>
   npx supabase functions deploy ai-parse --no-verify-jwt --project-ref <ref>
   ```
   `<ref>` is the part before `.supabase.co` in the project URL. Optional: `GEMINI_MODEL` secret to
   pin a model. The key stays in Supabase; the app only ever talks to the function.
   `--no-verify-jwt` is needed because the app calls it with the publishable key (no user login
   yet); the function has its own size and per-IP rate limits. Switch to JWT once M6 adds login.
