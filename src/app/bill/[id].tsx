import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { QRCode } from '@/components/qr-code';
import { Chip } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { BackButton } from '@/components/ui/top-bar';
import { getBillDetail } from '@/db/repos/bills';
import { useDbQuery } from '@/hooks/use-db-query';
import { useT } from '@/i18n';
import { formatINR } from '@/lib/money';
import { billDue, billUpiLink, printReceipt, receiptText, shareReceiptPdf } from '@/lib/receipt';
import { whatsappLink } from '@/lib/whatsapp';
import { C, GRADIENTS } from '@/theme/colors';

export default function BillReceipt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const { data: d } = useDbQuery((db) => getBillDetail(db, id), [id]);
  const [busy, setBusy] = useState<string | null>(null);

  if (!d) {
    return (
      <Screen title="Bill" right={<BackButton />}>
        <ActivityIndicator color={C.marigold} />
      </Screen>
    );
  }

  const { bill, items, customer, shop } = d;
  const due = billDue(d);
  const link = billUpiLink(d);
  const date = new Date(bill.created_at);

  const run = (key: string, fn: () => Promise<unknown>) => async () => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen subtitle={`${date.toLocaleDateString('en-IN')} · ${bill.source}`} title={t.receipt.title(bill.bill_no)} right={<BackButton />}>
      <Animated.View entering={ZoomIn.duration(350)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Icon name="check" size={20} color={C.paid} />
        <Text className="font-bold text-green-700">{t.receipt.saved}</Text>
      </Animated.View>

      {/* Paper receipt */}
      <Animated.View entering={FadeInDown.duration(450)}>
        <View className="rounded-3xl bg-white px-5 py-5" style={{ shadowColor: '#7C2D12', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 4 }}>
          <Text className="text-center text-lg font-extrabold text-ink">{shop?.name ?? 'DukaanSaathi'}</Text>
          <Text className="text-center text-xs text-stone-500">{[shop?.address, shop?.city].filter(Boolean).join(', ')}</Text>
          <Dashed />
          <View className="flex-row justify-between">
            <Text className="text-xs text-stone-600">{customer ? customer.name : t.common.walkIn}</Text>
            <Text className="text-xs text-stone-600">{date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Text>
          </View>
          <Dashed />
          {items.map((i) => (
            <View key={i.id} className="flex-row justify-between py-1">
              <View className="flex-1 pr-3">
                <Text className="text-[13px] font-semibold text-ink">{i.name}</Text>
                <Text className="text-[11px] text-stone-500">
                  {Number.isInteger(i.qty) ? i.qty : i.qty.toFixed(1)} {i.unit} × {formatINR(i.price_paise)}
                </Text>
              </View>
              <Text className="text-[13px] font-semibold text-ink">{formatINR(i.line_total_paise)}</Text>
            </View>
          ))}
          <Dashed />
          {bill.discount_paise ? <Row label={t.receipt.discount} value={`− ${formatINR(bill.discount_paise)}`} /> : null}
          <View className="flex-row items-end justify-between py-1">
            <Text className="text-base font-bold text-ink">{t.receipt.total}</Text>
            <Text className="text-2xl font-extrabold text-ink">{formatINR(bill.total_paise)}</Text>
          </View>
          <View className="mt-1 flex-row items-center justify-between">
            <Text className="text-xs text-stone-600">{t.receipt.paid(formatINR(bill.paid_paise))}</Text>
            <Chip label={(t.common[bill.payment_mode as 'cash'] ?? bill.payment_mode).toUpperCase()} tone={due > 0 ? 'credit' : 'paid'} />
          </View>
          {due > 0 ? <Row label={t.receipt.toKhata} value={formatINR(due)} tone="credit" /> : null}
        </View>
      </Animated.View>

      {link ? (
        <Glass className="items-center gap-3 p-5">
          <Text className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t.receipt.scanToPay}</Text>
          <View className="rounded-2xl bg-white p-3">
            <QRCode value={link} size={170} />
          </View>
          <Text className="text-lg font-extrabold text-ink">{formatINR(due > 0 ? due : bill.total_paise)}</Text>
          <Chip label={shop?.upi_id ?? ''} tone="paid" icon="upi" />
        </Glass>
      ) : null}

      <View className="flex-row gap-3">
        <Action icon={Platform.OS === 'web' ? 'print' : 'pdf'} label={Platform.OS === 'web' ? t.receipt.printPdf : t.receipt.sharePdf} colors={GRADIENTS.hero} busy={busy === 'pdf'} onPress={run('pdf', () => shareReceiptPdf(d))} />
        {Platform.OS !== 'web' ? <Action icon="print" label={t.receipt.print} colors={GRADIENTS.ai} busy={busy === 'print'} onPress={run('print', () => printReceipt(d))} /> : null}
        {customer?.phone ? (
          <Action icon="whatsapp" label="WhatsApp" colors={['#22C55E', '#15803D']} onPress={() => Linking.openURL(whatsappLink(customer.phone!, receiptText(d)))} />
        ) : null}
      </View>

      <Press onPress={() => router.replace('/bill/new')}>
        <Glass className="flex-row items-center justify-center gap-2 py-4" interactive>
          <Icon name="plus" size={18} color={C.deep} />
          <Text className="font-bold text-orange-700">{t.receipt.newBill}</Text>
        </Glass>
      </Press>
    </Screen>
  );
}

function Dashed() {
  return <View className="my-2.5 border-t border-dashed border-stone-300" />;
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'credit' }) {
  return (
    <View className="flex-row justify-between py-0.5">
      <Text className={`text-[13px] ${tone ? 'font-semibold text-red-600' : 'text-stone-600'}`}>{label}</Text>
      <Text className={`text-[13px] font-semibold ${tone ? 'text-red-600' : 'text-ink'}`}>{value}</Text>
    </View>
  );
}

function Action({ icon, label, colors, onPress, busy }: { icon: IconName; label: string; colors: readonly [string, string, ...string[]]; onPress: () => void; busy?: boolean }) {
  return (
    <Press onPress={onPress} className="flex-1" disabled={busy}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 18, paddingVertical: 14, alignItems: 'center', gap: 4 }}>
        {busy ? <ActivityIndicator color="white" /> : <Icon name={icon} size={22} color="white" />}
        <Text className="text-xs font-bold text-white">{label}</Text>
      </LinearGradient>
    </Press>
  );
}
