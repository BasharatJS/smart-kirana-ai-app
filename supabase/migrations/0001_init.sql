-- DukaanSaathi AI — cloud backup schema (mirrors src/db/migrations.ts).
-- Every row belongs to a shop; a shop belongs to an auth user. RLS keeps shops private.
-- Ids are UUIDs generated on the device, so offline rows upsert without clashes.
-- Timestamps are epoch milliseconds (bigint) to match SQLite exactly.

create table public.shops (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  owner_name text,
  phone text,
  upi_id text,
  address text,
  city text,
  gstin text,
  language text not null default 'hinglish',
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);
create index on public.shops(owner_id);

create table public.customers (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  nickname text,
  phone text,
  area text,
  language text not null default 'hinglish',
  credit_limit_paise bigint not null default 0,
  balance_paise bigint not null default 0,
  last_txn_at bigint,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create table public.products (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  name_hi text,
  name_mr text,
  aliases jsonb not null default '[]',
  brand text,
  category text not null default 'general',
  barcode text,
  unit text not null default 'pc',
  mrp_paise bigint,
  price_paise bigint not null,
  cost_paise bigint,
  stock_qty numeric not null default 0,
  low_stock_at numeric not null default 5,
  expiry_date date,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  unique (shop_id, barcode)
);

create table public.bills (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  bill_no integer not null,
  customer_id uuid references public.customers(id),
  subtotal_paise bigint not null default 0,
  discount_paise bigint not null default 0,
  total_paise bigint not null default 0,
  paid_paise bigint not null default 0,
  payment_mode text not null default 'cash',
  source text not null default 'manual',
  status text not null default 'final',
  raw_input text,
  note text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create table public.bill_items (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  bill_id uuid not null references public.bills(id) on delete cascade,
  product_id uuid references public.products(id),
  name text not null,
  qty numeric not null,
  unit text not null default 'pc',
  price_paise bigint not null,
  line_total_paise bigint not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create table public.ledger_entries (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id),
  bill_id uuid references public.bills(id),
  type text not null check (type in ('credit','payment')),
  amount_paise bigint not null check (amount_paise > 0),
  mode text,
  note text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create table public.stock_movements (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid not null references public.products(id),
  delta numeric not null,
  reason text not null,
  ref_id uuid,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create table public.reminders (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id),
  channel text not null default 'whatsapp',
  language text not null default 'hinglish',
  amount_paise bigint not null,
  message text not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create table public.ai_insights (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  payload jsonb not null default '{}',
  dismissed boolean not null default false,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

-- Incremental pull: "give me everything changed since X".
create index on public.customers(shop_id, updated_at);
create index on public.products(shop_id, updated_at);
create index on public.bills(shop_id, updated_at);
create index on public.bill_items(shop_id, updated_at);
create index on public.ledger_entries(shop_id, updated_at);
create index on public.stock_movements(shop_id, updated_at);
create index on public.reminders(shop_id, updated_at);
create index on public.ai_insights(shop_id, updated_at);

-- ---------- Row Level Security
alter table public.shops enable row level security;
create policy "owner manages shop" on public.shops
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create or replace function public.owns_shop(p_shop uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shops where id = p_shop and owner_id = auth.uid());
$$;

do $$
declare t text;
begin
  foreach t in array array['customers','products','bills','bill_items','ledger_entries','stock_movements','reminders','ai_insights']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "shop owner rw" on public.%I for all using (public.owns_shop(shop_id)) with check (public.owns_shop(shop_id))', t);
  end loop;
end $$;

-- ---------- Public, read-only demo snapshot (the "Load Pune Demo Store" data)
-- One JSON document per version, readable by anyone (anon key) — no personal data in it.
create table public.demo_snapshots (
  id text primary key,            -- e.g. 'pune-kothrud-v1'
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.demo_snapshots enable row level security;
create policy "anyone can read demo" on public.demo_snapshots for select using (true);
