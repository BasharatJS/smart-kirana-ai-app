import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadDemoButton } from '@/components/load-demo-button';
import { Avatar, Chip, EmptyState } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Backdrop, ScreenHeader, TAB_BAR_SPACE } from '@/components/ui/screen';
import { SearchField } from '@/components/ui/search-field';
import { getShop, listCustomers } from '@/db/queries';
import type { Customer } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import { formatINR } from '@/lib/money';
import { timeAgo } from '@/lib/time';
import { reminderText, whatsappLink } from '@/lib/whatsapp';
import { C, GRADIENTS } from '@/theme/colors';

export default function Khata() {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { data } = useDbQuery(async (db) => ({ customers: await listCustomers(db, search), shop: await getShop(db) }), [search]);

  const customers = data?.customers ?? [];
  const total = customers.reduce((s, c) => s + Math.max(0, c.balance_paise), 0);
  const due = customers.filter((c) => c.balance_paise > 0).length;

  const header = (
    <View className="gap-4 pb-3">
      <ScreenHeader subtitle="Udhaar" title="Khata" />
      <LinearGradient colors={GRADIENTS.khata} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 18 }}>
        <Text className="text-sm font-semibold text-white/85">Kul baaki udhaar</Text>
        <Text className="mt-1 text-4xl font-extrabold text-white">{formatINR(total)}</Text>
        <Text className="mt-1 text-xs font-medium text-white/85">
          {due} customers se lena hai · {customers.length} total
        </Text>
      </LinearGradient>
      <SearchField value={search} onChangeText={setSearch} placeholder="Naam, nickname ya phone…" />
    </View>
  );

  return (
    <View className="flex-1">
      <Backdrop />
      <FlashList
        data={customers}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + TAB_BAR_SPACE }}
        ItemSeparatorComponent={() => <View className="h-2.5" />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          data && !search ? (
            <Glass>
              <EmptyState icon="khata" title="Koi customer nahi" body="Demo store load karke udhaar khata dekhiye.">
                <LoadDemoButton />
              </EmptyState>
            </Glass>
          ) : null
        }
        renderItem={({ item }) => <CustomerRow c={item} shopName={data?.shop?.name ?? 'Dukaan'} upi={data?.shop?.upi_id ?? null} />}
      />
    </View>
  );
}

function CustomerRow({ c, shopName, upi }: { c: Customer; shopName: string; upi: string | null }) {
  const owes = c.balance_paise > 0;
  const nearLimit = c.credit_limit_paise > 0 && c.balance_paise > c.credit_limit_paise * 0.8;
  return (
    <Press onPress={() => router.push({ pathname: '/customer/[id]', params: { id: c.id } })} scaleTo={0.98}>
      <Glass className="flex-row items-center gap-3 p-3.5" interactive>
        <Avatar name={c.name} />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-bold text-ink" numberOfLines={1}>
            {c.nickname ?? c.name}
          </Text>
          <Text className="text-xs text-stone-500" numberOfLines={1}>
            {c.nickname ? `${c.name} · ` : ''}
            {c.area}
            {c.last_txn_at ? ` · ${timeAgo(c.last_txn_at)}` : ''}
          </Text>
          {nearLimit ? <Chip label="Limit ke paas" tone="warn" icon="warning" /> : null}
        </View>
        <View className="items-end gap-1.5">
          <Text className={`text-base font-extrabold ${owes ? 'text-red-600' : 'text-green-700'}`}>{owes ? formatINR(c.balance_paise) : 'Saaf ✓'}</Text>
          {owes && c.phone ? (
            <Press
              haptic
              onPress={() =>
                Linking.openURL(
                  whatsappLink(c.phone!, reminderText({ lang: c.language, customer: c.nickname ?? c.name, amountPaise: c.balance_paise, shop: shopName, upi }))
                )
              }>
              <View className="flex-row items-center gap-1 rounded-full bg-green-600 px-2.5 py-1">
                <Icon name="whatsapp" size={12} color="white" />
                <Text className="text-[11px] font-bold text-white">Remind</Text>
              </View>
            </Press>
          ) : null}
        </View>
        <Icon name="chevron" size={16} color={C.muted} />
      </Glass>
    </Press>
  );
}
