import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, ScrollView, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Backdrop } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { useT } from '@/i18n';
import { AiConsentCard } from '@/components/ai-consent-card';
import { applyToDraft, isAiAvailable, understandBill, uriToBase64, type AiInput } from '@/lib/ai';
import { useAppStore } from '@/store/app-store';
import { GRADIENTS } from '@/theme/colors';

/** A handwritten-style list the demo can "read" when the visitor has no parchi to photograph. */
const SAMPLE_PARCHI = ['Joshi kaku', '1 kg sakhar', '2 Parle-G', '3 doodh', '500g toor dal', '1 Tata namak', 'UPI'];

type Phase = { kind: 'idle' } | { kind: 'reading' } | { kind: 'error'; message: string };

export default function Parchi() {
  const t = useT();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const lang = useAppStore((s) => s.uiLang);
  const [photo, setPhoto] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const aiConsent = useAppStore((s) => s.aiConsent);
  const [askConsent, setAskConsent] = useState(false);

  const read = async (input: AiInput) => {
    setPhase({ kind: 'reading' });
    try {
      const outcome = await understandBill(db, { ...input, lang });
      if (!outcome.bill.items.length) {
        setPhase({ kind: 'error', message: t.ai.noItems });
        return;
      }
      await applyToDraft(db, outcome, 'parchi');
      setPhase({ kind: 'idle' });
      router.replace('/bill/new');
    } catch (e) {
      setPhase({ kind: 'error', message: t.ai.failed(e instanceof Error ? e.message : String(e)) });
    }
  };

  const pick = async (from: 'camera' | 'library') => {
    if (aiConsent !== 'yes') {
      setAskConsent(true);
      setPhase({ kind: 'error', message: t.legal.aiNeeded });
      return;
    }
    if (from === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setPhase({ kind: 'error', message: t.ai.cameraDenied });
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true, allowsEditing: false };
    const res = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setPhoto(asset.uri);
    const base64 = asset.base64 ?? (await uriToBase64(asset.uri));
    await read({ mode: 'parchi', base64, mimeType: asset.mimeType ?? 'image/jpeg' });
  };

  const reading = phase.kind === 'reading';

  return (
    <View className="flex-1">
      <Backdrop />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }}
        contentContainerClassName="gap-4 px-4"
        showsVerticalScrollIndicator={false}>
        <TopBar subtitle={t.ai.parchiSubtitle} title={t.ai.parchiTitle} fallback="/bill" />
        {aiConsent === null || (askConsent && aiConsent !== 'yes') ? <AiConsentCard /> : null}

        {/* Photo preview / scanner */}
        <Glass className="items-center gap-4 p-4">
          <View className="h-64 w-full items-center justify-center overflow-hidden rounded-3xl bg-stone-900/90">
            {photo ? (
              <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            ) : (
              <View className="items-center gap-2">
                <Icon name="parchi" size={56} color="rgba(255,255,255,0.85)" />
                <Text className="px-8 text-center text-[13px] text-white/70">{t.ai.tips}</Text>
              </View>
            )}
            <Corners />
            {reading ? <ScanLine /> : null}
          </View>

          {reading ? (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator color="#7C3AED" />
              <Text className="font-semibold text-violet-700">{t.ai.readingParchi}</Text>
            </View>
          ) : (
            <View className="w-full flex-row gap-3">
              {Platform.OS !== 'web' ? <Action icon="camera" label={t.ai.takePhoto} colors={GRADIENTS.ai} onPress={() => pick('camera')} /> : null}
              <Action
                icon="image"
                label={Platform.OS === 'web' ? t.ai.upload : t.ai.pickPhoto}
                colors={GRADIENTS.hero}
                onPress={() => pick('library')}
              />
            </View>
          )}

          {phase.kind === 'error' ? (
            <View className="w-full flex-row items-start gap-2 rounded-2xl bg-red-500/10 p-3">
              <Icon name="warning" size={16} color="#DC2626" />
              <Text className="flex-1 text-[13px] text-red-700">{phase.message}</Text>
            </View>
          ) : null}
          {!isAiAvailable ? <Text className="text-center text-xs text-stone-500">{t.ai.needCloud}</Text> : null}
        </Glass>

        {/* Sample parchi for visitors without one */}
        <Glass className="gap-3 p-4">
          <View className="flex-row items-center justify-between">
            <Text className="font-bold text-ink">{t.ai.sample}</Text>
            <Chip label="DEMO" tone="ai" icon="sparkles" />
          </View>
          <Text className="text-[13px] text-stone-500">{t.ai.sampleHint}</Text>
          <Animated.View entering={FadeIn.duration(400)} style={{ transform: [{ rotate: '-1.5deg' }] }}>
            <View className="rounded-xl bg-[#FFFBEA] px-5 py-4" style={{ borderLeftWidth: 3, borderLeftColor: '#FCA5A5' }}>
              {SAMPLE_PARCHI.map((line, i) => (
                <Text
                  key={line}
                  className={`border-b border-sky-200 py-1 text-[17px] text-[#1E3A8A] ${i === 0 ? 'font-bold' : ''}`}
                  style={{ fontStyle: 'italic', fontFamily: Platform.select({ ios: 'Noteworthy', android: 'casual', default: '"Segoe Print", "Comic Sans MS", cursive' }) }}>
                  {line}
                </Text>
              ))}
            </View>
          </Animated.View>
          <Press onPress={() => read({ mode: 'text', text: SAMPLE_PARCHI.join('\n') })} disabled={reading}>
            <LinearGradient colors={GRADIENTS.ai} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 16, paddingVertical: 13, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
              <Icon name="sparkles" size={16} color="white" />
              <Text className="font-bold text-white">{t.ai.useSample}</Text>
            </LinearGradient>
          </Press>
        </Glass>
      </ScrollView>
    </View>
  );
}

function Action({ icon, label, colors, onPress }: { icon: IconName; label: string; colors: readonly [string, string, ...string[]]; onPress: () => void }) {
  return (
    <Press onPress={onPress} className="flex-1">
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, paddingVertical: 13, alignItems: 'center', gap: 4 }}>
        <Icon name={icon} size={22} color="white" />
        <Text className="text-xs font-bold text-white">{label}</Text>
      </LinearGradient>
    </Press>
  );
}

function Corners() {
  const c = { position: 'absolute' as const, width: 28, height: 28, borderColor: '#FBBF24' };
  return (
    <>
      <View style={[c, { top: 14, left: 14, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 }]} />
      <View style={[c, { top: 14, right: 14, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 }]} />
      <View style={[c, { bottom: 14, left: 14, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 }]} />
      <View style={[c, { bottom: 14, right: 14, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 }]} />
    </>
  );
}

/** Glowing line sweeping over the photo while Gemini reads it. */
function ScanLine() {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [y]);
  const style = useAnimatedStyle(() => ({ top: `${8 + y.get() * 84}%` }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 16, right: 16, height: 3, borderRadius: 2, backgroundColor: '#A78BFA', shadowColor: '#A78BFA', shadowOpacity: 0.9, shadowRadius: 12 }, style]} />
  );
}
