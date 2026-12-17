import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadDemoButton } from '@/components/load-demo-button';
import { AddButton } from '@/components/ui/add-button';
import { Chip, EmptyState, IconBubble } from '@/components/ui/bits';
import { Press } from '@/components/ui/press';
import { Glass } from '@/components/ui/glass';
import type { IconName } from '@/components/ui/icon';
import { Backdrop, ScreenHeader, TAB_BAR_SPACE } from '@/components/ui/screen';
import { SearchField, Segmented } from '@/components/ui/search-field';
import { listProducts, type ProductRow, type StockFilter } from '@/db/queries';
import { useDbQuery } from '@/hooks/use-db-query';
import { useProductName, useT } from '@/i18n';
import type { Strings } from '@/i18n/strings';
import { formatINR } from '@/lib/money';


const CATEGORY: Record<string, { icon: IconName; colors: readonly [string, string] }> = {
  staples: { icon: 'stock', colors: ['#F59E0B', '#EA580C'] },
  dairy: { icon: 'snow', colors: ['#38BDF8', '#2563EB'] },
  bakery: { icon: 'store', colors: ['#FBBF24', '#D97706'] },
  snacks: { icon: 'sparkles', colors: ['#F472B6', '#DB2777'] },
  beverages: { icon: 'clock', colors: ['#A78BFA', '#7C3AED'] },
  personal_care: { icon: 'check', colors: ['#2DD4BF', '#0D9488'] },
  household: { icon: 'store', colors: ['#60A5FA', '#4F46E5'] },
  vegetables: { icon: 'trendUp', colors: ['#4ADE80', '#16A34A'] },
  pooja: { icon: 'sparkles', colors: ['#FB923C', '#C2410C'] },
};

export default function Stock() {
  const t = useT();
  const FILTERS: { value: StockFilter; label: string }[] = [
    { value: 'all', label: t.stock.all },
    { value: 'low', label: t.stock.low },
    { value: 'expiring', label: t.stock.expiry },
    { value: 'dead', label: t.stock.dead },
  ];
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const { data } = useDbQuery((db) => listProducts(db, filter, search), [filter, search]);
  const items = data ?? [];
  const value = items.reduce((s, p) => s + (p.cost_paise ?? p.price_paise) * Math.max(0, p.stock_qty), 0);

  const header = (
    <View className="gap-4 pb-3">
      <ScreenHeader menu subtitle={t.stock.subtitle(items.length, formatINR(value))} title={t.stock.title} right={<AddButton label={t.forms.newProduct} onPress={() => router.push('/product/edit')} />} />
      <SearchField value={search} onChangeText={setSearch} placeholder={t.stock.search} />
      <Segmented value={filter} onChange={setFilter} options={FILTERS} />
    </View>
  );

  return (
    <View className="flex-1">
      <Backdrop />
      <FlashList
        data={items}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + TAB_BAR_SPACE }}
        ItemSeparatorComponent={() => <View className="h-2.5" />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          data && filter === 'all' && !search ? (
            <Glass>
              <EmptyState icon="stock" title={t.stock.emptyTitle} body={t.stock.emptyBody}>
                <LoadDemoButton />
              </EmptyState>
            </Glass>
          ) : data ? (
            <Text className="py-10 text-center text-stone-500">{t.stock.noneInFilter}</Text>
          ) : null
        }
        renderItem={({ item }) => <ProductRowView p={item} t={t} />}
      />
    </View>
  );
}

function ProductRowView({ p, t }: { p: ProductRow; t: Strings }) {
  const pname = useProductName();
  const cat = CATEGORY[p.category] ?? CATEGORY.staples;
  const low = p.stock_qty <= p.low_stock_at;
  const full = Math.max(p.low_stock_at * 4, p.stock_qty, 1);
  const pct = Math.min(1, Math.max(0, p.stock_qty) / full);
  const daysToExpiry = p.days_to_expiry;
  const dead = p.sold_15d === 0 && p.stock_qty > 0;
  const qty = Number.isInteger(p.stock_qty) ? p.stock_qty : p.stock_qty.toFixed(1);

  return (
    <Press scaleTo={0.98} onPress={() => router.push({ pathname: '/product/edit', params: { id: p.id } })}>
    <Glass className="gap-3 p-3.5">
      <View className="flex-row items-center gap-3">
        <IconBubble name={cat.icon} colors={cat.colors} size={42} />
        <View className="flex-1">
          <Text className="font-bold text-ink" numberOfLines={1}>
            {pname(p)}
          </Text>
          <Text className="text-xs text-stone-500">
            {formatINR(p.price_paise)}/{p.unit}
             · {t.stock.sold15(Math.round(p.sold_15d))}
          </Text>
        </View>
        <View className="items-end">
          <Text className={`text-lg font-extrabold ${low ? 'text-red-600' : 'text-ink'}`}>{qty}</Text>
          <Text className="text-[11px] text-stone-500">{p.unit}</Text>
        </View>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-stone-900/5">
        <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 99, backgroundColor: low ? '#EF4444' : pct < 0.5 ? '#F59E0B' : '#22C55E' }} />
      </View>
      {low || dead || (daysToExpiry !== null && daysToExpiry <= 30) ? (
        <View className="flex-row flex-wrap gap-2">
          {low ? <Chip label={t.stock.lowChip} tone="credit" icon="warning" /> : null}
          {daysToExpiry !== null && daysToExpiry <= 30 ? <Chip label={t.stock.expiryChip(daysToExpiry)} tone="warn" icon="clock" /> : null}
          {dead ? <Chip label={t.stock.deadChip} tone="ai" icon="snow" /> : null}
        </View>
      ) : null}
    </Glass>
    </Press>
  );
}
