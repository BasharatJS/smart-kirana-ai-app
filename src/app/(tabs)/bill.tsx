import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, TextInput, View } from 'react-native';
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
import { AiConsentCard } from '@/components/ai-consent-card';
import { applyToDraft, understandBill, uriToBase64, type AiInput } from '@/lib/ai';
import { useBillDraft } from '@/store/bill-draft';
import { GRADIENTS } from '@/theme/colors';

const LANGS: { value: Lang; label: string }[] = [
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'mr', label: 'मराठी' },
  { value: 'en', label: 'English' },
];

const MAX_RECORDING_MS = 30_000;

type Phase = { kind: 'idle' } | { kind: 'recording' } | { kind: 'thinking' } | { kind: 'error'; message: string };

/**
 * Billing hub. Voice: expo-audio records → Gemini (ai-parse Edge Function) → bill editor.
 * Typed text and the sample sentence work offline through the rule-based parser.
 */
export default function Bill() {
  const t = useT();
  // voice language starts as the app language; the shopkeeper can switch per bill
  const [lang, setLang] = useState<Lang>(useAppStore.getState().uiLang);
  const sample = DEMO_VOICE_SAMPLES.find((s) => s.lang === lang) ?? DEMO_VOICE_SAMPLES[0];
  const db = useSQLiteContext();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [typed, setTyped] = useState('');
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const aiConsent = useAppStore((s) => s.aiConsent);
  const [askConsent, setAskConsent] = useState(false);

  const run = async (input: AiInput) => {
    setPhase({ kind: 'thinking' });
    try {
      const outcome = await understandBill(db, { ...input, lang });
      if (!outcome.bill.items.length) {
        setPhase({ kind: 'error', message: t.ai.noItems });
        return;
      }
      await applyToDraft(db, outcome, input.mode === 'parchi' ? 'parchi' : 'voice');
      setPhase({ kind: 'idle' });
      setTyped('');
      router.push('/bill/new');
    } catch (e) {
      setPhase({ kind: 'error', message: t.ai.failed(e instanceof Error ? e.message : String(e)) });
    }
  };

  const startRecording = async () => {
    if (aiConsent !== 'yes') {
      setAskConsent(true);
      setPhase({ kind: 'error', message: t.legal.aiNeeded });
      return;
    }
    const perm = await requestRecordingPermissionsAsync().catch(() => null);
    if (!perm?.granted) {
      setPhase({ kind: 'error', message: Platform.OS === 'web' && !window.isSecureContext ? t.ai.micWeb : t.ai.micDenied });
      return;
    }
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setPhase({ kind: 'recording' });
    // Safety stop so a forgotten recording doesn't run forever.
    autoStop.current = setTimeout(() => stopRef.current?.(), MAX_RECORDING_MS);
  };

  const stopRecording = async () => {
    if (autoStop.current) clearTimeout(autoStop.current);
    autoStop.current = null;
    if (!recorder.isRecording) return;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    const uri = recorder.uri;
    if (!uri) {
      setPhase({ kind: 'error', message: t.ai.noItems });
      return;
    }
    setPhase({ kind: 'thinking' });
    try {
      const base64 = await uriToBase64(uri);
      await run({ mode: 'voice', base64, mimeType: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4' });
    } catch (e) {
      setPhase({ kind: 'error', message: t.ai.failed(e instanceof Error ? e.message : String(e)) });
    }
  };


  useEffect(() => {
    stopRef.current = stopRecording;
  });

  const recording = phase.kind === 'recording';
  const thinking = phase.kind === 'thinking';

  return (
    <Screen menu subtitle={t.billTab.subtitle} title={t.billTab.title}>
      {aiConsent === null || (askConsent && aiConsent !== 'yes') ? <AiConsentCard /> : null}
      <Glass className="items-center gap-5 px-5 pb-6 pt-7">
        <MicOrb active={recording} busy={thinking} onPress={() => (recording ? stopRecording() : thinking ? undefined : startRecording())} />
        <View className="items-center gap-1">
          <Text className="text-center text-lg font-bold text-ink">
            {recording ? t.ai.recording(Math.floor(rec.durationMillis / 1000)) : thinking ? t.ai.thinking : t.billTab.tapAndSpeak}
          </Text>
          <Text className="text-center text-[13px] text-stone-500">{t.billTab.hint}</Text>
        </View>
        {phase.kind === 'error' ? (
          <View className="w-full flex-row items-start gap-2 rounded-2xl bg-red-500/10 p-3">
            <Icon name="warning" size={16} color="#DC2626" />
            <Text className="flex-1 text-[13px] text-red-700">{phase.message}</Text>
          </View>
        ) : null}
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
        <Press onPress={() => run({ mode: 'text', text: sample.text })} disabled={thinking} className="self-start">
          <View className="flex-row items-center gap-1.5 rounded-full bg-violet-600 px-3.5 py-2">
            <Icon name="sparkles" size={14} color="white" />
            <Text className="text-[13px] font-bold text-white">{t.ai.trySample}</Text>
          </View>
        </Press>
        <View className="mt-1 flex-row flex-wrap gap-2">
          <Chip label={t.billTab.chipCustomer} tone="neutral" />
          <Chip label={t.billTab.chipItems} tone="neutral" />
          <Chip label={t.billTab.chipPrice} tone="neutral" />
        </View>
      </Glass>

      <Glass radius={20} className="flex-row items-center gap-2 py-1.5 pl-4 pr-1.5">
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={t.ai.typeHere}
          placeholderTextColor="#A8A29E"
          className="flex-1 py-2 text-[15px] text-ink"
          style={{ outlineStyle: 'none' } as object}
          onSubmitEditing={() => typed.trim() && run({ mode: 'text', text: typed })}
          returnKeyType="go"
        />
        <Press onPress={() => typed.trim() && run({ mode: 'text', text: typed })} disabled={!typed.trim() || thinking}>
          <LinearGradient colors={GRADIENTS.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, opacity: typed.trim() ? 1 : 0.5 }}>
            <Text className="font-bold text-white">{t.ai.make}</Text>
          </LinearGradient>
        </Press>
      </Glass>

      <SectionTitle>{t.billTab.otherWays}</SectionTitle>
      <View className="flex-row gap-3">
        <Method icon="scan" title={t.billTab.barcode} body={t.billTab.barcodeBody} colors={GRADIENTS.stock} liveLabel={t.common.live} onPress={() => {
            useBillDraft.getState().setSource('barcode');
            router.push('/bill/new');
            router.push('/scan');
          }} />
        <Method icon="parchi" title={t.billTab.parchi} body={t.billTab.parchiBody} colors={GRADIENTS.ai} liveLabel={t.common.live} onPress={() => router.push('/parchi')} />
      </View>
      <Method icon="receipt" title={t.billTab.manual} body={t.billTab.manualBody} liveLabel={t.common.live} colors={['#F59E0B', '#EA580C']} wide onPress={() => router.push('/bill/new')} />

      <Glass className="flex-row items-center gap-3 p-4">
        <Icon name="info" size={18} color="#7C3AED" />
        <Text className="flex-1 text-[13px] text-stone-600">{t.billTab.info}</Text>
      </Glass>
    </Screen>
  );
}

function MicOrb({ active, busy, onPress }: { active: boolean; busy?: boolean; onPress: () => void }) {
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
          {busy ? <ActivityIndicator size="large" color="white" /> : <Icon name={active ? 'stop' : 'mic'} size={52} color="white" />}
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
