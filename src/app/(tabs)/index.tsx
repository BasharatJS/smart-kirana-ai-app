import { router } from 'expo-router';

import { LinearGradient } from 'expo-linear-gradient';

import { ActivityIndicator, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Avatar, Chip, EmptyState, IconBubble, SectionTitle } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { getDashboardStats, getInsights, getRecentBills, getSalesByDay, getShop, type Insight } from '@/db/queries';
import { LoadDemoButton } from '@/components/load-demo-button';
import { useDbQuery } from '@/hooks/use-db-query';
import { formatINR } from '@/lib/money';
import { greetingFor, timeAgoFor, useT } from '@/i18n';
import { useAppStore } from '@/store/app-store';
import type { Strings } from '@/i18n/strings';

import { C, GRADIENTS } from '@/theme/colors';

export default function Home() {
  const t = useT();
  const lang = useAppStore((s) => s.uiLang);
  const { data } = useDbQuery(async (db) => {
    const [stats, week, insights, recent, shop] = await Promise.all([
      getDashboardStats(db),
      getSalesByDay(db, 7),
      getInsights(db, t),
      getRecentBills(db, 5),
      getShop(db),
    ]);
    return { stats, week, insights, recent, shop };
  }, [lang]);

  if (!data) {
    return (
      <Screen title="DukaanSaathi" menu>
        <ActivityIndicator color={C.marigold} />
      </Screen>
    );
  }

  const { stats, week, insights, recent, shop } = data;
  const isEmpty = stats.products === 0 && stats.customers === 0;
  const owner = shop?.owner_name?.split(' ')[0];

  return (
    <Screen
      menu
      subtitle={`${owner ? t.greet.withName(greetingFor(t), owner) : greetingFor(t)} 🙏`}
      title={shop?.name ? shortShop(shop.name) : 'DukaanSaathi'}
      right={shop ? <Avatar name={shop.owner_name ?? shop.name} size={46} /> : null}>
      {stats.demoMode ? <Chip label={t.common.demoBadge} tone="ai" icon="sparkles" /> : null}

      {isEmpty ? (
        <Glass>
          <EmptyState icon="store" title={t.home.emptyTitle} body={t.home.emptyBody}>
            <LoadDemoButton />
          </EmptyState>
        </Glass>
      ) : (
        <>
          <Animated.View entering={FadeInDown.duration(500)}>
            <HeroCard today={stats.todaySalesPaise} yesterday={stats.yesterdaySalesPaise} bills={stats.todayBills} week={week} t={t} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(80).duration(500)} style={{ flexDirection: 'row', gap: 12 }}>
            <QuickAction icon="mic" label={t.home.voiceBill} colors={GRADIENTS.hero} onPress={() => router.push('/bill')} />
            <QuickAction icon="scan" label={t.home.scan} colors={GRADIENTS.stock} onPress={() => router.push('/scan')} />
            <QuickAction icon="parchi" label={t.home.parchi} colors={GRADIENTS.ai} onPress={() => router.push('/parchi')} />
            <QuickAction icon="whatsapp" label={t.home.udhaar} colors={GRADIENTS.khata} onPress={() => router.push('/khata')} />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(140).duration(500)} style={{ flexDirection: 'row', gap: 12 }}>
            <StatCard
              icon="rupee"
              colors={GRADIENTS.khata}
              label={t.home.totalUdhaar}
              value={formatINR(stats.totalUdhaarPaise)}
              hint={t.home.customers(stats.udhaarCustomers)}
              tone={C.credit}
              onPress={() => router.push('/khata')}
            />
            <StatCard
              icon="warning"
              colors={['#F59E0B', '#D97706']}
              label={t.home.lowStock}
              value={String(stats.lowStock)}
              hint={t.home.ofProducts(stats.products)}
              tone={stats.lowStock ? '#B45309' : C.ink}
              onPress={() => router.push('/stock')}
            />
          </Animated.View>

          {insights.length ? (
            <>
              <SectionTitle action={<Press onPress={() => router.push('/insights')} aria-label={t.ins.seeAll}><Chip label={t.ins.seeAll} tone="ai" icon="sparkles" /></Press>}>{t.home.tips}</SectionTitle>
              {insights.slice(0, 4).map((ins, i) => (
                <Animated.View key={ins.id} entering={FadeInDown.delay(200 + i * 60).duration(450)}>
                  <InsightCard insight={ins} />
                </Animated.View>
              ))}
            </>
          ) : null}

          <SectionTitle action={<Press onPress={() => router.push('/bill/new')}><Chip label={t.home.newBill} tone="warn" icon="plus" /></Press>}>{t.home.recentBills}</SectionTitle>
          <Glass className="px-4 py-1">
            {recent.map((b, i) => (
              <Press key={b.id} scaleTo={0.98} onPress={() => router.push({ pathname: '/bill/[id]', params: { id: b.id } })}>
              <View className={`flex-row items-center gap-3 py-3 ${i ? 'border-t border-stone-900/5' : ''}`}>
                <IconBubble name={SOURCE_ICON[b.source] ?? 'receipt'} colors={['#FDBA74', '#F97316']} size={38} />
                <View className="flex-1">
                  <Text className="font-semibold text-ink" numberOfLines={1}>
                    {b.customer_name ?? t.common.walkIn}
                  </Text>
                  <Text className="text-xs text-stone-500">
                    {t.home.billMeta(b.bill_no, b.item_count, timeAgoFor(t, b.created_at))}
                  </Text>
                </View>
                <View className="items-end gap-1">
                  <Text className="font-bold text-ink">{formatINR(b.total_paise)}</Text>
                  <Chip label={(t.common[b.payment_mode as 'cash'] ?? b.payment_mode).toUpperCase()} tone={b.payment_mode === 'udhaar' ? 'credit' : 'paid'} />
                </View>
              </View>
              </Press>
            ))}
          </Glass>
        </>
      )}
    </Screen>
  );
}

const SOURCE_ICON: Record<string, IconName> = { voice: 'mic', barcode: 'scan', parchi: 'parchi', manual: 'receipt' };

function shortShop(name: string) {
  return name.replace(/\s+Stores?$/i, '');
}

function HeroCard({ today, yesterday, bills, week, t }: { today: number; yesterday: number; bills: number; week: { day: number; totalPaise: number }[]; t: Strings }) {
  const max = Math.max(1, ...week.map((d) => d.totalPaise));
  const change = yesterday ? Math.round(((today - yesterday) / yesterday) * 100) : null;
  return (
    <LinearGradient colors={GRADIENTS.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 20, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: -40, top: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.12)' }} />
      <Text className="text-sm font-semibold text-white/80">{t.home.todaySales}</Text>
      <Text className="mt-1 text-[40px] font-extrabold tracking-tight text-white">{formatINR(today)}</Text>
      <View className="mt-1 flex-row items-center gap-2">
        {change !== null ? (
          <View className="flex-row items-center gap-1 rounded-full bg-white/20 px-2.5 py-1">
            <Icon name="trendUp" size={12} color="white" />
            <Text className="text-xs font-bold text-white">
              {t.home.vsYesterday(`${change >= 0 ? '+' : ''}${change}%`)}
            </Text>
          </View>
        ) : null}
        <Text className="text-xs font-medium text-white/80">{t.home.bills(bills)}</Text>
      </View>

      <View className="mt-5 h-20 flex-row items-end justify-between gap-2">
        {week.map((d, i) => {
          const last = i === week.length - 1;
          return (
            <View key={d.day} className="flex-1 items-center gap-1">
              <View
                style={{
                  width: '100%',
                  height: Math.max(6, (d.totalPaise / max) * 60),
                  borderRadius: 8,
                  backgroundColor: last ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
                }}
              />
              <Text className={`text-[10px] font-semibold ${last ? 'text-white' : 'text-white/70'}`}>{t.time.week[new Date(d.day).getDay()]}</Text>
            </View>
          );
        })}
      </View>
    </LinearGradient>
  );
}

function QuickAction({ icon, label, colors, onPress }: { icon: IconName; label: string; colors: readonly [string, string, ...string[]]; onPress: () => void }) {
  return (
    <Press onPress={onPress} className="flex-1">
      <Glass radius={22} className="items-center gap-2 py-3" interactive>
        <IconBubble name={icon} colors={colors} size={42} />
        <Text className="text-xs font-semibold text-ink">{label}</Text>
      </Glass>
    </Press>
  );
}

function StatCard(props: { icon: IconName; colors: readonly [string, string, ...string[]]; label: string; value: string; hint: string; tone: string; onPress: () => void }) {
  return (
    <Press onPress={props.onPress} className="flex-1">
      <Glass className="gap-3 p-4" interactive>
        <IconBubble name={props.icon} colors={props.colors} size={36} />
        <View>
          <Text className="text-xs font-semibold uppercase tracking-wide text-stone-500">{props.label}</Text>
          <Text className="mt-0.5 text-2xl font-extrabold" style={{ color: props.tone }}>
            {props.value}
          </Text>
          <Text className="text-xs text-stone-500">{props.hint}</Text>
        </View>
      </Glass>
    </Press>
  );
}

const INSIGHT_STYLE: Record<Insight['kind'], { icon: IconName; colors: readonly [string, string] }> = {
  restock: { icon: 'warning', colors: ['#F59E0B', '#EA580C'] },
  weekend: { icon: 'trendUp', colors: ['#7C3AED', '#4F46E5'] },
  expiry: { icon: 'clock', colors: ['#E11D48', '#DB2777'] },
  dead_stock: { icon: 'snow', colors: ['#0891B2', '#2563EB'] },
  udhaar_risk: { icon: 'rupee', colors: ['#DC2626', '#F97316'] },
};

function InsightCard({ insight }: { insight: Insight }) {
  const s = INSIGHT_STYLE[insight.kind];
  return (
    <Glass className="flex-row gap-3 p-4">
      <IconBubble name={s.icon} colors={s.colors} size={40} />
      <View className="flex-1">
        <Text className="font-bold text-ink">{insight.title}</Text>
        <Text className="mt-0.5 text-[13px] leading-5 text-stone-600">{insight.body}</Text>
      </View>
    </Glass>
  );
}
