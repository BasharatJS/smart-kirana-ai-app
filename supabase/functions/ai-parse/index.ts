// Supabase Edge Function: ai-parse
// Turns a spoken bill (audio), a handwritten parchi (image) or typed text into structured JSON
// using Gemini. The Gemini key lives ONLY here, as a function secret — never in the app.
//
// Deploy:   npx supabase functions deploy ai-parse --no-verify-jwt --project-ref <ref>
// Secrets:  npx supabase secrets set GEMINI_API_KEY=... [GEMINI_MODEL=...] --project-ref <ref>

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_MEDIA_BASE64 = 7_000_000; // ~5 MB of media
const MAX_LIST = 400;
// Newest first; a model id that is unavailable for this key falls through to the next one.
const MODELS = [Deno.env.get('GEMINI_MODEL'), 'gemini-3.5-flash-lite', 'gemini-2.5-flash'].filter(Boolean) as string[];

// Tiny per-instance rate limit so a public demo can't burn the Gemini quota in a loop.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 12;
}

interface Body {
  mode: 'voice' | 'parchi' | 'text';
  mimeType?: string;
  data?: string; // base64 media for voice/parchi
  text?: string; // for mode=text
  lang?: string;
  products?: { id: string; name: string; aliases?: string | null; unit: string }[];
  customers?: { id: string; name: string; nickname?: string | null }[];
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    transcript: { type: 'STRING', description: 'What was said / written, verbatim, in the original language' },
    customer_name: { type: 'STRING', nullable: true },
    customer_id: { type: 'STRING', nullable: true, description: 'id from the customer list if confidently matched' },
    payment_mode: { type: 'STRING', enum: ['cash', 'upi', 'udhaar', 'unknown'] },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'item as said/written' },
          product_id: { type: 'STRING', nullable: true, description: 'id from the product list if matched' },
          qty: { type: 'NUMBER' },
          unit: { type: 'STRING', enum: ['kg', 'g', 'l', 'ml', 'pc', 'pack', 'dozen'] },
          price: { type: 'NUMBER', nullable: true, description: 'unit price in rupees only if explicitly stated' },
        },
        required: ['name', 'qty', 'unit'],
      },
    },
    confidence: { type: 'NUMBER', description: '0..1' },
  },
  required: ['transcript', 'items', 'payment_mode', 'confidence'],
};

function prompt(b: Body) {
  const products = (b.products ?? []).slice(0, MAX_LIST).map((p) => `${p.id} | ${p.name} | ${p.aliases ?? ''} | ${p.unit}`).join('\n');
  const customers = (b.customers ?? []).slice(0, MAX_LIST).map((c) => `${c.id} | ${c.name} | ${c.nickname ?? ''}`).join('\n');
  const source =
    b.mode === 'voice'
      ? 'The audio is an Indian kirana shopkeeper speaking a bill (Hindi, Hinglish, Marathi or English, possibly mixed).'
      : b.mode === 'parchi'
        ? 'The image is a handwritten shopping list / parchi from an Indian kirana store (Hindi, Marathi, English or mixed script).'
        : 'The text is a bill typed by an Indian kirana shopkeeper.';
  return `${source}
Extract the bill. Rules:
- Match every item to the PRODUCTS list (by name, brand, Hindi/Marathi alias, e.g. chini/sakhar = sugar, doodh = milk) and fill product_id when sure. Unknown items keep product_id null.
- Quantities: "dedh" = 1.5, "dhai/adich" = 2.5, "paav" = 0.25, "aadha" = 0.5, "ek/do/teen" = 1/2/3, Marathi "don" = 2. Grams to kg only if the product unit is kg (500 g -> 0.5 kg).
- If no unit is said, use the product's unit; default qty 1.
- "khate mein / udhaar / likh do / naavavar" means payment_mode "udhaar". "UPI/GPay/PhonePe" means "upi". "cash/nakad" means "cash". Otherwise "unknown".
- Match the customer to the CUSTOMERS list (name or nickname like "Sharma ji", "Patil saheb") and fill customer_id when sure.
- Never invent items that were not said/written.

PRODUCTS (id | name | aliases | unit):
${products || '(none)'}

CUSTOMERS (id | name | nickname):
${customers || '(none)'}
${b.mode === 'text' ? `\nTEXT:\n${b.text}` : ''}`;
}

async function callGemini(b: Body, key: string) {
  const parts: unknown[] = [{ text: prompt(b) }];
  if (b.mode !== 'text') parts.push({ inline_data: { mime_type: b.mimeType, data: b.data } });

  let lastError = '';
  for (const model of MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.1 },
      }),
    });
    if (res.status === 404 || res.status === 400) {
      lastError = `${model}: ${res.status} ${(await res.text()).slice(0, 300)}`;
      continue; // model not available for this key / region — try the next one
    }
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const json = await res.json();
    const text: string = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0) throw new Error('Gemini returned no JSON');
    return { model, result: JSON.parse(text.slice(start, end + 1)) };
  }
  throw new Error(`No Gemini model available. ${lastError}`);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return reply(503, { error: 'GEMINI_API_KEY secret is not set' });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'anon';
  if (limited(ip)) return reply(429, { error: 'Too many requests, try again in a minute' });

  let b: Body;
  try {
    b = await req.json();
  } catch {
    return reply(400, { error: 'Invalid JSON' });
  }
  if (!['voice', 'parchi', 'text'].includes(b.mode)) return reply(400, { error: 'mode must be voice, parchi or text' });
  if (b.mode === 'text' && !b.text?.trim()) return reply(400, { error: 'text is empty' });
  if (b.mode !== 'text') {
    if (!b.data || !b.mimeType) return reply(400, { error: 'data and mimeType are required' });
    if (b.data.length > MAX_MEDIA_BASE64) return reply(413, { error: 'Media too large' });
    if (!/^(audio|image)\//.test(b.mimeType)) return reply(400, { error: 'Unsupported mimeType' });
  }
  if (b.text && b.text.length > 2000) return reply(413, { error: 'Text too long' });

  try {
    const { model, result } = await callGemini(b, key);
    return reply(200, { ...result, model });
  } catch (e) {
    return reply(502, { error: e instanceof Error ? e.message : String(e) });
  }
});
