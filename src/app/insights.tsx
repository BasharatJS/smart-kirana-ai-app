import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, IconBubble, SectionTitle } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Backdrop } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { getFestivalPlan, getGallaBand, getRestockList, getUdhaarRisk, type GallaBand } from '@/db/insights';
import { getShop } from '@/db/queries';
import { useDbQuery } from '@/hooks/use-db-query';
import { useProductName, useT } from '@/i18n';
import type { Strings } from '@/i18n/strings';
import { formatINR } from '@/lib/money';
import { useAppStore } from '@/store/app-store';
import { C, GRADIENTS } from '@/theme/colors';

const fmtQty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function Insights() {
  const t = useT();
  const T = t.ins;
  const insets = useSafeAreaInsets();
  const lang = useAppStore((s) => s.uiLang);
  const pname = useProductName();
  const { data } = useDbQuery(async (db) => ({
    galla: await getGallaBand(db),
    restock: await getRestockList(db),
    risk: await getUdhaarRisk(db),
    festival: await getFestivalPlan(db),
    shop: await getShop(db),
  }));

  return (
    <View className="flex-1">
      <Backdrop />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }}
        contentContainerClassName="gap-4 px-4"
        showsVerticalScrollIndicator={false}>
        <TopBar subtitle={T.subtitle} title={T.title} />
        {data ? (
          <>
            <GallaCard g={data.galla} shop={data.shop?.name ?? 'Dukaan'} t={t} />

            <SectionTitle>{T.restock}</SectionTitle>
            <Glass className="px-4 py-1">
              {data.restock.length ? (
                data.restock.map((r, i) => (
                  <Press key={r.id} scaleTo={0.98} onPress={() => router.push({ pathname: '/product/edit', params: { id: r.id } })}>
                    <View className={`flex-row items-center gap-3 py-3 ${i ? 'border-t border-stone-900/5' : ''}`}>
                      <View className="flex-1">
                        <Text className="font-semibold text-ink" numberOfLines={1}>
                          {pname(r)}
                        </Text>
                        <Text className="text-xs text-stone-500">{T.order(fmtQty(r.orderQty), r.unit)}</Text>
                      </View>
                      <Chip label={T.daysLeft(r.daysLeft)} tone={r.daysLeft < 1 ? 'credit' : 'warn'} />
                    </View>
                  </Press>
                ))
              ) : (
                <Text className="py-4 text-center text-stone-500">{T.restockEmpty}</Text>
              )}
            </Glass>

            <SectionTitle>{T.risk}</SectionTitle>
            <Glass className="px-4 py-1">
              {data.risk.length ? (
                data.risk.map((r, i) => (
                  <Press key={r.id} scaleTo={0.98} onPress={() => router.push({ pathname: '/customer/[id]', params: { id: r.id } })}>
                    <View className={`flex-row items-center gap-3 py-3 ${i ? 'border-t border-stone-900/5' : ''}`}>
                      <RiskMeter score={r.score} level={r.level} />
                      <View className="flex-1">
                        <Text className="font-semibold text-ink" numberOfLines={1}>
                          {r.name}
                        </Text>
                        <Text className="text-xs text-stone-500">
                          {T.riskWhy(r.daysSincePaid, r.limitPaise > 0 ? Math.round((r.balancePaise / r.limitPaise) * 100) : null)}
                        </Text>
                      </View>
                      <View className="items-end gap-1">
                        <Text className="font-bold text-red-600">{formatINR(r.balancePaise)}</Text>
                        <Chip label={T.level[r.level]} tone={r.level === 'high' ? 'credit' : r.level === 'medium' ? 'warn' : 'paid'} />
                      </View>
                    </View>
                  </Press>
                ))
              ) : (
                <Text className="py-4 text-center text-stone-500">{T.riskEmpty}</Text>
              )}
            </Glass>

            <SectionTitle>{T.festival}</SectionTitle>
            <Glass className="gap-3 p-4">
              {data.festival ? (
                <>
                  <View className="flex-row items-center gap-3">
                    <IconBubble name="calendar" colors={['#FB923C', '#C2410C']} size={40} />
                    <Text className="flex-1 text-base font-bold text-ink">
                      {T.festivalIn(lang === 'hi' ? data.festival.festival.name.hi : data.festival.festival.name.en, data.festival.festival.inDays)}
                    </Text>
                  </View>
                  <Text className="text-[13px] text-stone-600">{T.festivalBody}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {data.festival.items.map((it) => (
                      <Chip
                        key={it.word}
                        label={it.product ? `${it.product.name} · ${T.inStock(fmtQty(Math.max(0, it.product.stock)), it.product.unit)}` : `${it.word} · ${T.notStocked}`}
                        tone={it.product ? 'paid' : 'neutral'}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <Text className="text-center text-stone-500">{T.noFestival}</Text>
              )}
            </Glass>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function GallaCard({ g, shop, t }: { g: GallaBand; shop: string; t: Strings }) {
  const T = t.ins;
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const rows: [string, number][] = [
    [T.cash, g.cashPaise],
    [T.upi, g.upiPaise],
    [T.udhaarGiven, g.udhaarGivenPaise],
    [T.collected, g.udhaarCollectedPaise],
  ];
  const share = () => {
    const lines = [
      `${T.sales}: ${formatINR(g.salesPaise)} (${T.bills(g.bills)})`,
      ...rows.map(([k, v]) => `${k}: ${formatINR(v)}`),
      ...(g.topItems.length ? [`${T.topItems}: ${g.topItems.map((i) => i.name).join(', ')}`] : []),
    ];
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(T.shareText(shop, date, lines))}`);
  };

  return (
    <LinearGradient colors={GRADIENTS.stock} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 20, gap: 14 }}>
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-sm font-semibold text-white/85">{T.gallaSub}</Text>
          <Text className="text-xl font-extrabold text-white">{T.galla}</Text>
        </View>
        <Icon name="chart" size={26} color="white" />
      </View>
      <View>
        <Text className="text-4xl font-extrabold text-white">{formatINR(g.salesPaise)}</Text>
        <Text className="text-xs font-medium text-white/85">{g.bills ? T.bills(g.bills) : T.noSales}</Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {rows.map(([k, v]) => (
          <View key={k} className="min-w-[46%] flex-1 rounded-2xl bg-white/15 px-3 py-2.5">
            <Text className="text-[11px] font-semibold text-white/80">{k}</Text>
            <Text className="text-base font-bold text-white">{formatINR(v)}</Text>
          </View>
        ))}
      </View>
      {g.topItems.length ? (
        <Text className="text-xs text-white/90">
          {T.topItems}: {g.topItems.map((i) => i.name).join(', ')}
        </Text>
      ) : null}
      <Press onPress={share} disabled={!g.bills && !g.udhaarCollectedPaise}>
        <View className="flex-row items-center justify-center gap-2 rounded-2xl bg-white py-3">
          <Icon name="whatsapp" size={18} color={C.paid} />
          <Text className="font-bold text-green-700">{T.share}</Text>
        </View>
      </Press>
    </LinearGradient>
  );
}

function RiskMeter({ score, level }: { score: number; level: 'high' | 'medium' | 'low' }) {
  const color = level === 'high' ? '#DC2626' : level === 'medium' ? '#D97706' : '#16A34A';
  return (
    <View className="h-11 w-11 items-center justify-center rounded-full" style={{ borderWidth: 3, borderColor: color }} aria-label={`Risk ${score} of 100`}>
      <Text className="text-sm font-extrabold" style={{ color }}>
        {score}
      </Text>
    </View>
  );
}
