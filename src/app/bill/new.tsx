import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Chip, IconBubble, SectionTitle } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Backdrop } from '@/components/ui/screen';
import { SearchField, Segmented } from '@/components/ui/search-field';
import { TopBar } from '@/components/ui/top-bar';
import { listCustomers } from '@/db/queries';
import { createBill, searchProducts } from '@/db/repos/bills';
import { useDbQuery } from '@/hooks/use-db-query';
import { formatINR, toPaise } from '@/lib/money';
import { useProductName, useT } from '@/i18n';
import { useAppStore } from '@/store/app-store';
import { draftTotals, qtyStep, useBillDraft, type DraftItem, type DraftPayMode } from '@/store/bill-draft';
import { C, GRADIENTS } from '@/theme/colors';

const NO_INPUT_OUTLINE = { outlineStyle: 'none' } as object;

export default function NewBill() {
  const t = useT();
  const pname = useProductName();
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const bumpData = useAppStore((s) => s.bumpData);
  const draft = useBillDraft();
  const totals = draftTotals(draft);
  const [query, setQuery] = useState('');
  const [pickCustomer, setPickCustomer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: results } = useDbQuery((d) => (query.trim() ? searchProducts(d, query) : Promise.resolve([])), [query]);
  const { data: customers } = useDbQuery((d) => listCustomers(d), []);
  const customer = customers?.find((c) => c.id === draft.customerId) ?? null;

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const id = await createBill(db, {
        customerId: draft.customerId,
        items: draft.items.map((i) => ({ productId: i.productId, name: i.name, unit: i.unit, qty: i.qty, pricePaise: i.pricePaise })),
        discountPaise: draft.discountPaise,
        paidPaise: totals.paid,
        payMode: draft.payMode,
        source: draft.source,
        rawInput: draft.rawInput,
      });
      draft.reset();
      bumpData();
      router.replace({ pathname: '/bill/[id]', params: { id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1">
      <Backdrop />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 140 }}
        contentContainerClassName="gap-4 px-4"
        showsVerticalScrollIndicator={false}>
        <TopBar
          subtitle={draft.source === 'barcode' ? t.newBill.subtitleBarcode : draft.source === 'voice' ? t.billTab.title : draft.source === 'parchi' ? t.ai.parchiTitle : t.newBill.subtitle}
          title={t.newBill.title}
          fallback="/bill"
          right={
            <Press onPress={() => router.push('/scan')}>
              <LinearGradient colors={GRADIENTS.stock} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="scan" size={18} color="white" />
                <Text className="font-bold text-white">{t.newBill.scan}</Text>
              </LinearGradient>
            </Press>
          }
        />

        {draft.aiNote ? (
          <Animated.View entering={FadeIn.duration(300)}>
            <Glass className="gap-2 p-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon name="sparkles" size={16} color="#7C3AED" />
                  <Text className="font-bold text-violet-700">{t.ai.understood}</Text>
                </View>
                <View className="flex-row gap-1.5">
                  {draft.aiNote.confidence !== null ? <Chip label={t.ai.confidence(Math.round(draft.aiNote.confidence * 100))} tone="paid" /> : null}
                  <Chip label={draft.aiNote.engine === 'gemini' ? t.ai.gemini : t.ai.offline} tone="ai" />
                </View>
              </View>
              {draft.aiNote.transcript ? <Text className="text-[15px] italic leading-6 text-ink">“{draft.aiNote.transcript}”</Text> : null}
              {draft.aiNote.unmatched.length ? (
                <View className="gap-1.5">
                  <Text className="text-xs font-semibold text-amber-700">{t.ai.unmatched}</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {draft.aiNote.unmatched.map((name) => (
                      <Press key={name} onPress={() => setQuery(name)}>
                        <Chip label={name} tone="warn" icon="search" />
                      </Press>
                    ))}
                  </View>
                </View>
              ) : null}
            </Glass>
          </Animated.View>
        ) : null}

        {/* Customer */}
        <Press onPress={() => setPickCustomer((v) => !v)} scaleTo={0.98}>
          <Glass className="flex-row items-center gap-3 p-3.5" interactive>
            {customer ? <Avatar name={customer.name} size={40} /> : <IconBubble name="person" colors={['#A8A29E', '#78716C']} size={40} />}
            <View className="flex-1">
              <Text className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t.newBill.customer}</Text>
              <Text className="text-base font-bold text-ink">{customer ? (customer.nickname ?? customer.name) : t.common.walkIn}</Text>
            </View>
            {customer && customer.balance_paise > 0 ? <Chip label={t.newBill.due(formatINR(customer.balance_paise))} tone="credit" /> : null}
            <Icon name="chevron" size={16} color={C.muted} />
          </Glass>
        </Press>

        {pickCustomer ? (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <Glass className="p-2">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 4 }}>
                <CustomerChip
                  label={t.newBill.walkIn}
                  active={!draft.customerId}
                  onPress={() => {
                    draft.setCustomer(null);
                    setPickCustomer(false);
                  }}
                />
                {customers?.map((c) => (
                  <CustomerChip
                    key={c.id}
                    label={c.nickname ?? c.name}
                    active={draft.customerId === c.id}
                    onPress={() => {
                      draft.setCustomer(c.id);
                      setPickCustomer(false);
                    }}
                  />
                ))}
              </ScrollView>
            </Glass>
          </Animated.View>
        ) : null}

        {/* Add items */}
        <SearchField value={query} onChangeText={setQuery} placeholder={t.newBill.search} />
        {results && results.length ? (
          <Glass className="px-3 py-1">
            {results.map((p, i) => (
              <Press
                key={p.id}
                scaleTo={0.98}
                onPress={() => {
                  draft.addProduct(p);
                  setQuery('');
                }}>
                <View className={`flex-row items-center gap-3 py-2.5 ${i ? 'border-t border-stone-900/5' : ''}`}>
                  <View className="flex-1">
                    <Text className="font-semibold text-ink">{pname(p)}</Text>
                    <Text className="text-xs text-stone-500">
                      {formatINR(p.price_paise)}/{p.unit} · {t.newBill.stockShort(fmt(p.stock_qty))}
                    </Text>
                  </View>
                  <Icon name="plus" size={20} color={C.marigold} />
                </View>
              </Press>
            ))}
          </Glass>
        ) : null}

        {/* Items */}
        <SectionTitle action={draft.items.length ? <Chip label={t.newBill.itemsCount(draft.items.length)} /> : null}>{t.newBill.items}</SectionTitle>
        {draft.items.length === 0 ? (
          <Glass className="items-center gap-2 p-6">
            <IconBubble name="receipt" colors={['#FDBA74', '#F97316']} size={48} />
            <Text className="text-center text-stone-500">{t.newBill.emptyItems}</Text>
          </Glass>
        ) : (
          draft.items.map((it) => (
            <Animated.View key={it.key} entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} layout={LinearTransition}>
              <ItemRow item={it} onlyStock={t.newBill.onlyStock} />
            </Animated.View>
          ))
        )}

        {/* Totals + payment */}
        {draft.items.length ? (
          <Glass className="gap-3 p-4">
            <Line label={t.newBill.subtotal} value={formatINR(totals.subtotal)} />
            <View className="flex-row items-center justify-between">
              <Text className="text-stone-600">{t.newBill.discount}</Text>
              <View className="flex-row items-center gap-1">
                <Text className="text-stone-400">₹</Text>
                <TextInput
                  value={draft.discountPaise ? String(draft.discountPaise / 100) : ''}
                  onChangeText={(t) => draft.setDiscount(toPaise(Number(t.replace(/[^0-9.]/g, '')) || 0))}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  className="min-w-16 rounded-lg bg-stone-900/5 px-2 py-1 text-right font-semibold text-ink"
                  style={NO_INPUT_OUTLINE}
                />
              </View>
            </View>
            <View className="h-px bg-stone-900/10" />
            <View className="flex-row items-end justify-between">
              <Text className="text-base font-bold text-ink">{t.newBill.total}</Text>
              <Text className="text-3xl font-extrabold text-ink">{formatINR(totals.total)}</Text>
            </View>

            <Segmented<DraftPayMode>
              value={draft.payMode}
              onChange={(m) => {
                if (m === 'udhaar' && !draft.customerId) {
                  setPickCustomer(true);
                  setError(t.newBill.needCustomer);
                  return;
                }
                setError(null);
                draft.setPayMode(m);
              }}
              options={[
                { value: 'cash', label: t.common.cash },
                { value: 'upi', label: t.common.upi },
                { value: 'udhaar', label: t.common.udhaar },
              ]}
            />

            {draft.payMode === 'udhaar' ? (
              <View className="gap-2 rounded-2xl bg-red-500/5 p-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-stone-600">{t.newBill.paidNow}</Text>
                  <TextInput
                    value={draft.paidNowPaise ? String(draft.paidNowPaise / 100) : ''}
                    onChangeText={(t) => draft.setPaidNow(toPaise(Number(t.replace(/[^0-9.]/g, '')) || 0))}
                    keyboardType="decimal-pad"
                    placeholder="₹0"
                    className="min-w-20 rounded-lg bg-white px-2 py-1 text-right font-semibold text-ink"
                    style={NO_INPUT_OUTLINE}
                  />
                </View>
                <Line label={t.newBill.toKhata} value={formatINR(totals.udhaar)} tone="credit" />
              </View>
            ) : null}
          </Glass>
        ) : null}

        {error ? <Text className="text-center font-semibold text-red-600">{error}</Text> : null}
      </ScrollView>

      {/* Sticky save bar */}
      {draft.items.length ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 16 }}>
          <Press onPress={save} disabled={saving}>
            <LinearGradient colors={GRADIENTS.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 22, paddingVertical: 16, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text className="text-xs font-semibold text-white/80">{totals.udhaar > 0 ? t.newBill.udhaarAmt(formatINR(totals.udhaar)) : t.common[draft.payMode].toUpperCase()}</Text>
                <Text className="text-xl font-extrabold text-white">{formatINR(totals.total)}</Text>
              </View>
              <View className="flex-row items-center gap-2">
                {saving ? <ActivityIndicator color="white" /> : <Icon name="check" size={20} color="white" />}
                <Text className="text-base font-bold text-white">{t.newBill.save}</Text>
              </View>
            </LinearGradient>
          </Press>
        </View>
      ) : null}
    </View>
  );
}

function ItemRow({ item, onlyStock }: { item: DraftItem; onlyStock: (q: string) => string }) {
  const { setQty, setPrice, remove } = useBillDraft();
  const step = qtyStep(item.unit);
  const overStock = item.stockQty !== null && item.qty > item.stockQty;
  return (
    <Glass className="gap-2 p-3.5">
      <View className="flex-row items-start gap-2">
        <View className="flex-1">
          <Text className="font-bold text-ink">{item.name}</Text>
          <View className="mt-1 flex-row items-center gap-1">
            <Text className="text-xs text-stone-500">₹</Text>
            <TextInput
              value={String(item.pricePaise / 100)}
              onChangeText={(t) => setPrice(item.key, toPaise(Number(t.replace(/[^0-9.]/g, '')) || 0))}
              keyboardType="decimal-pad"
              className="w-16 rounded-md bg-stone-900/5 px-1.5 py-0.5 text-xs font-semibold text-stone-700"
              style={NO_INPUT_OUTLINE}
            />
            <Text className="text-xs text-stone-500">/{item.unit}</Text>
          </View>
        </View>
        <Text className="text-base font-extrabold text-ink">{formatINR(Math.round(item.pricePaise * item.qty))}</Text>
        <Press onPress={() => remove(item.key)} haptic>
          <View className="h-7 w-7 items-center justify-center rounded-full bg-stone-900/5">
            <Icon name="trash" size={14} color={C.muted} />
          </View>
        </Press>
      </View>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center rounded-full bg-orange-500/10">
          <Stepper label="−" onPress={() => setQty(item.key, item.qty - step)} />
          <Text className="min-w-14 text-center text-base font-bold text-ink">
            {fmt(item.qty)} {item.unit}
          </Text>
          <Stepper label="+" onPress={() => setQty(item.key, item.qty + step)} />
        </View>
        {overStock ? <Chip label={onlyStock(fmt(item.stockQty!))} tone="warn" icon="warning" /> : null}
      </View>
    </Glass>
  );
}

function Stepper({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} scaleTo={0.85}>
      <View className="h-9 w-9 items-center justify-center">
        <Text className="text-xl font-bold text-orange-700">{label}</Text>
      </View>
    </Press>
  );
}

function CustomerChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Text onPress={onPress} className={`overflow-hidden rounded-full px-3.5 py-2 text-[13px] font-semibold ${active ? 'bg-orange-500 text-white' : 'bg-stone-900/5 text-stone-700'}`}>
      {label}
    </Text>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: 'credit' }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-stone-600">{label}</Text>
      <Text className={`font-semibold ${tone === 'credit' ? 'text-red-600' : 'text-ink'}`}>{value}</Text>
    </View>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
