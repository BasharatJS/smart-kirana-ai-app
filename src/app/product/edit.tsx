import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices, ConfirmAction, Field, FormSection, PrimaryButton } from '@/components/ui/form';
import { Press } from '@/components/ui/press';
import { Backdrop } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { DuplicateBarcodeError, getProduct, moveStock, removeProduct, saveProduct } from '@/db/repos/catalog';
import type { Product, Unit } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import { useT } from '@/i18n';
import type { Strings } from '@/i18n/strings';
import { toPaise } from '@/lib/money';
import { useAppStore } from '@/store/app-store';

const UNITS: Unit[] = ['pc', 'pack', 'kg', 'g', 'l', 'ml', 'dozen'];
const CATEGORIES = ['staples', 'dairy', 'bakery', 'snacks', 'beverages', 'personal_care', 'household', 'vegetables', 'pooja', 'general'];

/** Add a product (no id) or edit one (`?id=`), including stock in and stock correction. */
export default function ProductEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useDbQuery(async (db) => (id ? await getProduct(db, id) : null), [id ?? '']);
  if (id && data === undefined) return <Backdrop />;
  return <ProductForm key={id ?? 'new'} initial={data ?? null} />;
}

const rupees = (paise: number | null | undefined) => (paise ? String(paise / 100) : '');
const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, ''));

function ProductForm({ initial }: { initial: Product | null }) {
  const t = useT();
  const f = t.forms;
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const bumpData = useAppStore((s) => s.bumpData);

  const [name, setName] = useState(initial?.name ?? '');
  const [nameHi, setNameHi] = useState(initial?.name_hi ?? '');
  const [aliases, setAliases] = useState(() => (initial ? (JSON.parse(initial.aliases || '[]') as string[]).join(', ') : ''));
  const [category, setCategory] = useState(initial?.category ?? 'staples');
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? 'pc');
  const [price, setPrice] = useState(rupees(initial?.price_paise));
  const [cost, setCost] = useState(rupees(initial?.cost_paise));
  const [lowAt, setLowAt] = useState(String(initial?.low_stock_at ?? 5));
  const [barcode, setBarcode] = useState(initial?.barcode ?? '');
  const [expiry, setExpiry] = useState(initial?.expiry_date ?? '');
  const [errors, setErrors] = useState<{ name?: string; price?: string; barcode?: string; expiry?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const next = {
      name: name.trim() ? undefined : f.required,
      price: Number(price) > 0 ? undefined : f.badPrice,
      expiry: !expiry.trim() || isIsoDate(expiry.trim()) ? undefined : f.badDate,
    };
    setErrors(next);
    if (next.name || next.price || next.expiry) return;
    setBusy(true);
    try {
      const savedId = await saveProduct(
        db,
        {
          name: name.trim(),
          nameHi: nameHi.trim() || null,
          aliases: aliases.split(/[,،]/).map((a) => a.trim().toLowerCase()).filter(Boolean),
          category,
          unit,
          pricePaise: toPaise(Number(price)),
          costPaise: Number(cost) > 0 ? toPaise(Number(cost)) : null,
          lowStockAt: Math.max(0, Number(lowAt) || 0),
          barcode: barcode.trim() || null,
          expiryDate: expiry.trim() || null,
        },
        initial?.id
      );
      bumpData();
      if (initial) router.back();
      else router.replace({ pathname: '/product/edit', params: { id: savedId } });
    } catch (e) {
      if (e instanceof DuplicateBarcodeError) setErrors({ barcode: f.dupBarcode });
      else throw e;
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1">
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }}
          contentContainerClassName="gap-4 px-4"
          showsVerticalScrollIndicator={false}>
          <TopBar subtitle={t.stock.title} title={initial ? f.editProduct : f.newProduct} fallback="/stock" />

          {initial ? <StockBox product={initial} t={t} onChange={bumpData} /> : null}

          <FormSection>
            <Field label={f.pName} placeholder={f.pNamePh} value={name} onChangeText={setName} error={errors.name} autoFocus={!initial} />
            <Field label={f.pNameHi} value={nameHi} onChangeText={setNameHi} />
            <Field label={f.aliases} placeholder={f.aliasesPh} value={aliases} onChangeText={setAliases} autoCapitalize="none" />
            <Choices label={f.category} value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: f.categories[c] ?? c }))} />
            <Choices label={f.unit} value={unit} onChange={setUnit} options={UNITS.map((u) => ({ value: u, label: u }))} />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Field label={f.price} value={price} onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" error={errors.price} placeholder="0" />
              </View>
              <View className="flex-1">
                <Field label={f.cost} value={cost} onChangeText={(v) => setCost(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0" />
              </View>
            </View>
            <Field label={f.lowAt} value={lowAt} onChangeText={(v) => setLowAt(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" />
            <Field label={f.barcode} value={barcode} onChangeText={(v) => setBarcode(v.replace(/\s/g, ''))} keyboardType="number-pad" error={errors.barcode} />
            <Field label={f.expiry} value={expiry} onChangeText={setExpiry} placeholder="2027-03-31" error={errors.expiry} maxLength={10} />
          </FormSection>

          <PrimaryButton label={f.save} onPress={save} busy={busy} />

          {initial ? (
            <ConfirmAction
              label={f.removeProduct}
              body={f.removeProductBody}
              confirmLabel={f.confirmRemove}
              cancelLabel={f.cancel}
              onConfirm={async () => {
                await removeProduct(db, initial.id);
                bumpData();
                router.dismissTo('/stock');
              }}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Stock in (purchase) and exact-count correction; both are logged as stock movements. */
function StockBox({ product, t, onChange }: { product: Product; t: Strings; onChange: () => void }) {
  const f = t.forms;
  const db = useSQLiteContext();
  const { data } = useDbQuery(async (d) => (await getProduct(d, product.id))?.stock_qty ?? 0, [product.id]);
  const stock = data ?? product.stock_qty;
  const [incoming, setIncoming] = useState('');
  const [exact, setExact] = useState('');

  const apply = async (kind: 'in' | 'exact') => {
    const n = Number(kind === 'in' ? incoming : exact);
    if (!Number.isFinite(n) || (kind === 'in' && n <= 0) || (kind === 'exact' && (exact.trim() === '' || n < 0))) return;
    await moveStock(db, product.id, kind === 'in' ? n : n - stock, kind === 'in' ? 'purchase' : 'adjust');
    setIncoming('');
    setExact('');
    onChange();
  };

  return (
    <FormSection>
      <Text className="text-lg font-extrabold text-ink">{f.stockNow(fmtQty(stock), product.unit)}</Text>
      <QtyRow label={f.stockIn} value={incoming} onChange={setIncoming} button={`+ ${f.add}`} onPress={() => apply('in')} />
      <QtyRow label={f.setExact} value={exact} onChange={setExact} button={f.set} onPress={() => apply('exact')} />
    </FormSection>
  );
}

function QtyRow({ label, value, onChange, button, onPress }: { label: string; value: string; onChange: (v: string) => void; button: string; onPress: () => void }) {
  return (
    <View className="gap-1.5">
      <Text className="text-[13px] font-semibold text-stone-600">{label}</Text>
      <View className="flex-row gap-2">
        <TextInput
          value={value}
          onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor="#A8A29E"
          aria-label={label}
          className="flex-1 rounded-2xl border border-stone-900/10 bg-white/70 px-4 py-3 text-base text-ink"
          style={{ outlineStyle: 'none' } as object}
        />
        <Press onPress={onPress}>
          <View className="h-12 items-center justify-center rounded-2xl bg-emerald-600 px-5">
            <Text className="font-bold text-white">{button}</Text>
          </View>
        </Press>
      </View>
    </View>
  );
}

function isIsoDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}
