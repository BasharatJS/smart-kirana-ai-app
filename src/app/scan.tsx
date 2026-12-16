import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { findProductByBarcode, listBarcodedProducts } from '@/db/repos/bills';
import { useDbQuery } from '@/hooks/use-db-query';
import { useProductName, useT } from '@/i18n';
import { formatINR } from '@/lib/money';
import { useBillDraft } from '@/store/bill-draft';
import { C } from '@/theme/colors';

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'qr'] as const;
const SAME_CODE_COOLDOWN_MS = 1500;

/**
 * Continuous barcode scanner: every scan adds the product to the current bill draft.
 * Web and denied-permission cases fall back to typing a code or tapping a demo barcode.
 */
export default function Scan() {
  const t = useT();
  const pname = useProductName();
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState('');
  const [toast, setToast] = useState<{ id: number; text: string; ok: boolean } | null>(null);
  const last = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const addProduct = useBillDraft((s) => s.addProduct);
  const setSource = useBillDraft((s) => s.setSource);
  const count = useBillDraft((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const total = useBillDraft((s) => s.items.reduce((n, i) => n + Math.round(i.pricePaise * i.qty), 0));
  const { data: demoCodes } = useDbQuery((d) => listBarcodedProducts(d, 6));

  const handleCode = async (code: string) => {
    const now = Date.now();
    if (code === last.current.code && now - last.current.at < SAME_CODE_COOLDOWN_MS) return;
    last.current = { code, at: now };

    const p = await findProductByBarcode(db, code);
    if (p) {
      addProduct(p);
      setSource('barcode');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setToast({ id: now, text: `+ ${pname(p)} · ${formatINR(p.price_paise)}`, ok: true });
    } else {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setToast({ id: now, text: t.scan.notFound(code), ok: false });
    }
  };

  const onScanned = (r: BarcodeScanningResult) => {
    handleCode(r.data);
  };

  const granted = permission?.granted;

  return (
    <View className="flex-1 bg-black">
      {granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
          onBarcodeScanned={onScanned}
        />
      ) : null}

      {/* Viewfinder */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <View style={styles.frame}>
          <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4 }]} />
          <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4 }]} />
          <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4 }]} />
          <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4 }]} />
        </View>
        {!granted ? (
          <Text className="mt-6 px-10 text-center text-white/70">
            {Platform.OS === 'web' ? t.scan.hintWeb : t.scan.needPermission}
          </Text>
        ) : null}
      </View>

      {/* Top bar */}
      <View style={{ position: 'absolute', top: insets.top + 12, left: 16, right: 16 }} className="flex-row items-center justify-between">
        <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/bill/new'))}>
          <Glass radius={22} className="h-11 w-11 items-center justify-center" variant="clear">
            <Icon name="back" size={20} color="white" />
          </Glass>
        </Press>
        <Text className="text-lg font-bold text-white">{t.scan.title}</Text>
        {granted && Platform.OS !== 'web' ? (
          <Press onPress={() => setTorch((t) => !t)}>
            <Glass radius={22} className="h-11 w-11 items-center justify-center" variant="clear" tint={torch ? C.saffron : undefined}>
              <Icon name="flash" size={18} color="white" />
            </Glass>
          </Press>
        ) : (
          <View className="w-11" />
        )}
      </View>

      {/* Toast */}
      {toast ? (
        <Animated.View key={toast.id} entering={FadeInUp} exiting={FadeOut} style={{ position: 'absolute', top: insets.top + 72, left: 24, right: 24 }}>
          <View className={`flex-row items-center gap-2 rounded-2xl px-4 py-3 ${toast.ok ? 'bg-green-600' : 'bg-red-600'}`}>
            <Icon name={toast.ok ? 'check' : 'warning'} size={18} color="white" />
            <Text className="flex-1 font-semibold text-white">{toast.text}</Text>
          </View>
        </Animated.View>
      ) : null}

      {/* Bottom sheet */}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 12 }}>
        <View className="gap-3 rounded-[28px] bg-white/95 p-4">
          {!granted && permission?.canAskAgain !== false ? (
            <Press onPress={requestPermission}>
              <View className="flex-row items-center justify-center gap-2 rounded-2xl bg-orange-500 py-3">
                <Icon name="scan" size={18} color="white" />
                <Text className="font-bold text-white">{t.scan.enable}</Text>
              </View>
            </Press>
          ) : null}

          <View className="flex-row items-center gap-2">
            <TextInput
              value={manual}
              onChangeText={setManual}
              onSubmitEditing={() => manual && handleCode(manual)}
              placeholder={t.scan.manual}
              placeholderTextColor="#A8A29E"
              keyboardType="number-pad"
              className="flex-1 rounded-xl bg-white/80 px-3 py-2.5 text-ink"
              style={{ outlineStyle: 'none' } as object}
            />
            <Press onPress={() => manual && handleCode(manual)}>
              <View className="rounded-xl bg-ink px-4 py-2.5">
                <Text className="font-bold text-white">{t.scan.add}</Text>
              </View>
            </Press>
          </View>

          {demoCodes?.length ? (
            <View className="gap-1.5">
              <Text className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t.scan.demo}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {demoCodes.map((p) => (
                  <Text key={p.id} onPress={() => handleCode(p.barcode!)} className="overflow-hidden rounded-full bg-stone-900/5 px-3 py-1.5 text-xs font-semibold text-stone-700">
                    {p.name.split(' ').slice(0, 2).join(' ')}
                  </Text>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <Press onPress={() => router.dismissTo('/bill/new')} disabled={!count}>
            <View className={`flex-row items-center justify-between rounded-2xl px-4 py-3.5 ${count ? 'bg-green-600' : 'bg-stone-400'}`}>
              <Text className="font-bold text-white">{count ? t.scan.summary(fmt(count), formatINR(total)) : t.scan.nothing}</Text>
              <View className="flex-row items-center gap-1">
                <Text className="font-bold text-white">{t.scan.viewBill}</Text>
                <Icon name="chevron" size={16} color="white" />
              </View>
            </View>
          </Press>
        </View>
      </View>
    </View>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

const styles = StyleSheet.create({
  frame: { width: 260, height: 170 },
  corner: { position: 'absolute', width: 36, height: 36, borderColor: '#FBBF24', borderRadius: 6 },
});
