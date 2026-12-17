import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Linking, Text, TextInput, View } from 'react-native';

import { Avatar, Chip, SectionTitle } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { getCustomer, getLedger, getShop, recordPayment } from '@/db/queries';
import { useDbQuery } from '@/hooks/use-db-query';
import { formatINR, toPaise } from '@/lib/money';
import { timeAgoFor, useT } from '@/i18n';
import { reminderText, upiLink, whatsappLink } from '@/lib/whatsapp';
import { useAppStore } from '@/store/app-store';
import { C, GRADIENTS } from '@/theme/colors';

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const db = useSQLiteContext();
  const bumpData = useAppStore((s) => s.bumpData);
  const [amount, setAmount] = useState('');
  const { data } = useDbQuery(async (d) => ({ c: await getCustomer(d, id), ledger: await getLedger(d, id), shop: await getShop(d) }), [id]);

  const c = data?.c;
  if (!c) return <Screen title="…">{null}</Screen>;

  const shopName = data?.shop?.name ?? 'Dukaan';
  const upi = data?.shop?.upi_id ?? null;
  const owes = c.balance_paise > 0;

  const pay = async (paise: number, mode: 'cash' | 'upi') => {
    if (paise <= 0) return;
    await recordPayment(db, c.id, paise, mode);
    setAmount('');
    bumpData();
  };

  const sendReminder = () => {
    if (!c.phone) return;
    const text = reminderText({ lang: c.language, customer: c.nickname ?? c.name, amountPaise: c.balance_paise, shop: shopName, upi });
    const link = upi ? upiLink({ upiId: upi, payee: shopName, amountPaise: c.balance_paise, note: 'Udhaar payment' }) : '';
    Linking.openURL(whatsappLink(c.phone, link ? `${text}\n${link}` : text));
  };

  return (
    <Screen
      subtitle={c.area ?? t.customer.fallback}
      title={c.nickname ?? c.name}
      right={
        <View className="flex-row gap-2">
          <Press onPress={() => router.push({ pathname: '/customer/edit', params: { id: c.id } })} aria-label={t.forms.editCustomer}>
            <Glass radius={22} className="h-11 w-11 items-center justify-center" interactive>
              <Icon name="edit" size={18} />
            </Glass>
          </Press>
          <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/khata'))}>
            <Glass radius={22} className="h-11 w-11 items-center justify-center" interactive>
              <Icon name="back" size={20} />
            </Glass>
          </Press>
        </View>
      }>
      <LinearGradient colors={owes ? GRADIENTS.khata : GRADIENTS.stock} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 20 }}>
        <View className="flex-row items-center gap-3">
          <Avatar name={c.name} size={52} />
          <View className="flex-1">
            <Text className="text-lg font-bold text-white">{c.name}</Text>
            <Text className="text-xs text-white/80">
              {c.phone} · {t.customer.limit(formatINR(c.credit_limit_paise))}
            </Text>
          </View>
        </View>
        <Text className="mt-4 text-sm font-semibold text-white/85">{owes ? t.customer.due : t.customer.settled}</Text>
        <Text className="text-4xl font-extrabold text-white">{formatINR(Math.max(0, c.balance_paise))}</Text>
      </LinearGradient>

      {owes ? (
        <View className="flex-row gap-3">
          <Press onPress={sendReminder} className="flex-1">
            <View className="flex-row items-center justify-center gap-2 rounded-2xl bg-green-600 py-3.5">
              <Icon name="whatsapp" size={18} color="white" />
              <Text className="font-bold text-white">{t.customer.whatsapp}</Text>
            </View>
          </Press>
          <Press onPress={() => pay(c.balance_paise, 'upi')}>
            <Glass radius={16} className="flex-row items-center gap-2 px-4 py-3.5" interactive>
              <Icon name="check" size={18} color={C.paid} />
              <Text className="font-bold text-green-700">{t.customer.paidFull}</Text>
            </Glass>
          </Press>
        </View>
      ) : null}

      <Glass className="gap-3 p-4">
        <Text className="font-bold text-ink">{t.customer.paymentReceived}</Text>
        <View className="flex-row items-center gap-2">
          <Text className="text-2xl font-bold text-stone-400">₹</Text>
          <TextInput
            value={amount}
            onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#D6D3D1"
            className="flex-1 text-3xl font-extrabold text-ink"
            style={{ outlineStyle: 'none' } as object}
          />
        </View>
        <View className="flex-row gap-2">
          {[100, 500, 1000].map((v) => (
            <Text key={v} onPress={() => setAmount(String(v))} className="rounded-full bg-stone-900/5 px-3 py-1.5 text-sm font-semibold text-stone-700">
              ₹{v}
            </Text>
          ))}
        </View>
        <View className="flex-row gap-2">
          <PayButton label={t.common.cash} icon="cash" onPress={() => pay(toPaise(Number(amount) || 0), 'cash')} />
          <PayButton label="UPI" icon="upi" onPress={() => pay(toPaise(Number(amount) || 0), 'upi')} />
        </View>
      </Glass>

      <SectionTitle>{t.customer.history(data.ledger.length)}</SectionTitle>
      {data.ledger.length ? (
      <Glass className="px-4 py-1">
        {data.ledger.map((e, i) => {
          const credit = e.type === 'credit';
          return (
            <Press key={e.id} scaleTo={0.98} disabled={!e.bill_id} onPress={() => e.bill_id && router.push({ pathname: '/bill/[id]', params: { id: e.bill_id } })}>
            <View className={`flex-row items-center gap-3 py-3 ${i ? 'border-t border-stone-900/5' : ''}`}>
              <View className={`h-9 w-9 items-center justify-center rounded-full ${credit ? 'bg-red-500/10' : 'bg-green-500/10'}`}>
                <Icon name={credit ? 'receipt' : 'check'} size={16} color={credit ? C.credit : C.paid} />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-ink">{credit ? t.customer.creditRow(e.bill_no ?? '—') : t.customer.paymentReceived}</Text>
                <Text className="text-xs text-stone-500">{timeAgoFor(t, e.created_at)}</Text>
              </View>
              <View className="items-end gap-1">
                <Text className={`font-bold ${credit ? 'text-red-600' : 'text-green-700'}`}>
                  {credit ? '+' : '−'}
                  {formatINR(e.amount_paise)}
                </Text>
                {e.mode ? <Chip label={e.mode.toUpperCase()} tone="paid" /> : null}
              </View>
            </View>
            </Press>
          );
        })}
      </Glass>
      ) : null}
    </Screen>
  );
}

function PayButton({ label, icon, onPress }: { label: string; icon: 'cash' | 'upi'; onPress: () => void }) {
  return (
    <Press onPress={onPress} className="flex-1">
      <LinearGradient colors={GRADIENTS.stock} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 14, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={16} color="white" />
        <Text className="font-bold text-white">{label}</Text>
      </LinearGradient>
    </Press>
  );
}
