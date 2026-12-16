import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Chip, IconBubble, SectionTitle } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { DEMO_VOICE_SAMPLES } from '@/db/seed/pune-demo-data';
import type { Lang } from '@/db/types';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/app-store';
import { useBillDraft } from '@/store/bill-draft';
import { GRADIENTS } from '@/theme/colors';

const LANGS: { value: Lang; label: string }[] = [
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'mr', label: 'मराठी' },
  { value: 'en', label: 'English' },
];

/**
 * Milestone 2 shell of the billing hub. Recording, Gemini parsing, barcode scan and
 * parchi OCR are wired in Milestones 3–4; the UI is final so the demo already shows the flow.
 */
export default function Bill() {
  const t = useT();
  // voice language starts as the app language; the shopkeeper can switch per bill
  const [lang, setLang] = useState<Lang>(useAppStore.getState().uiLang);
  const [listening, setListening] = useState(false);
  const sample = DEMO_VOICE_SAMPLES.find((s) => s.lang === lang) ?? DEMO_VOICE_SAMPLES[0];

  return (
    <Screen menu subtitle={t.billTab.subtitle} title={t.billTab.title}>
      <Glass className="items-center gap-5 px-5 pb-6 pt-7">
        <MicOrb active={listening} onPress={() => setListening((v) => !v)} />
        <View className="items-center gap-1">
          <Text className="text-lg font-bold text-ink">{listening ? t.billTab.listening : t.billTab.tapAndSpeak}</Text>
          <Text className="text-center text-[13px] text-stone-500">{t.billTab.hint}</Text>
        </View>
        <View className="flex-row gap-2">
          {LANGS.map((l) => (
            <Text
              key={l.value}
              onPress={() => setLang(l.value)}
              className={`overflow-hidden rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${lang === l.value ? 'bg-orange-500 text-white' : 'bg-stone-900/5 text-stone-600'}`}>
              {l.label}
            </Text>
          ))}
        </View>
      </Glass>

      <Glass className="gap-2 p-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t.billTab.sayLike}</Text>
          <Chip label="AI · Gemini" tone="ai" icon="sparkles" />
        </View>
        <Text className="text-[17px] font-semibold italic leading-6 text-ink">“{sample.text}”</Text>
        <View className="mt-1 flex-row flex-wrap gap-2">
          <Chip label={t.billTab.chipCustomer} tone="neutral" />
          <Chip label={t.billTab.chipItems} tone="neutral" />
          <Chip label={t.billTab.chipPrice} tone="neutral" />
        </View>
      </Glass>

      <SectionTitle>{t.billTab.otherWays}</SectionTitle>
      <View className="flex-row gap-3">
        <Method icon="scan" title={t.billTab.barcode} body={t.billTab.barcodeBody} colors={GRADIENTS.stock} liveLabel={t.common.live} onPress={() => {
            useBillDraft.getState().setSource('barcode');
            router.push('/bill/new');
            router.push('/scan');
          }} />
        <Method icon="parchi" title={t.billTab.parchi} body={t.billTab.parchiBody} colors={GRADIENTS.ai} soon soonLabel={t.common.soon} />
      </View>
      <Method icon="receipt" title={t.billTab.manual} body={t.billTab.manualBody} liveLabel={t.common.live} colors={['#F59E0B', '#EA580C']} wide onPress={() => router.push('/bill/new')} />

      <Glass className="flex-row items-center gap-3 p-4">
        <Icon name="info" size={18} color="#7C3AED" />
        <Text className="flex-1 text-[13px] text-stone-600">{t.billTab.info}</Text>
      </Glass>
    </Screen>
  );
}

function MicOrb({ active, onPress }: { active: boolean; onPress: () => void }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: active ? 900 : 2200, easing: Easing.out(Easing.quad) }), -1, false));
  }, [active, pulse]);

  const ring = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - pulse.get()),
    transform: [{ scale: 1 + pulse.get() * (active ? 0.7 : 0.35) }],
  }));

  return (
    <View className="h-40 w-40 items-center justify-center">
      <Animated.View style={[{ position: 'absolute', width: 132, height: 132, borderRadius: 66, backgroundColor: '#FB923C' }, ring]} />
      <Press onPress={onPress} scaleTo={0.92}>
        <LinearGradient
          colors={active ? ['#E11D48', '#DB2777'] : GRADIENTS.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: 124,
            height: 124,
            borderRadius: 62,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 5,
            borderColor: 'rgba(255,255,255,0.85)',
            shadowColor: '#F97316',
            shadowOpacity: 0.45,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 10 },
          }}>
          <Icon name="mic" size={52} color="white" />
        </LinearGradient>
      </Press>
    </View>
  );
}

function Method({ icon, title, body, colors, wide, soon, soonLabel, liveLabel, onPress }: { icon: IconName; title: string; body: string; colors: readonly [string, string, ...string[]]; wide?: boolean; soon?: boolean; soonLabel?: string; liveLabel?: string; onPress?: () => void }) {
  return (
    <Press className={wide ? '' : 'flex-1'} onPress={onPress} disabled={soon}>
      <Glass className={`gap-3 p-4 ${wide ? 'flex-row items-center' : ''}`} interactive>
        <IconBubble name={icon} colors={colors} size={42} />
        <View className={wide ? 'flex-1' : ''}>
          <Text className="font-bold text-ink">{title}</Text>
          <Text className="text-xs text-stone-500">{body}</Text>
        </View>
        {soon ? <Chip label={soonLabel ?? 'Soon'} tone="warn" /> : <Chip label={liveLabel ?? 'Live'} tone="paid" />}
      </Glass>
    </Press>
  );
}
