import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { IconBubble } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Press } from '@/components/ui/press';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/app-store';

/**
 * Asks before any voice note or photo goes to Gemini (DPDP: notice + consent before processing).
 * Shown until the user chooses; "Not now" keeps typed bills working on the device.
 */
export function AiConsentCard() {
  const t = useT();
  const setAiConsent = useAppStore((s) => s.setAiConsent);
  return (
    <Glass className="gap-3 p-4">
      <View className="flex-row items-center gap-3">
        <IconBubble name="shield" colors={['#A78BFA', '#7C3AED']} size={40} />
        <Text className="flex-1 text-base font-bold text-ink">{t.legal.aiTitle}</Text>
      </View>
      <Text className="text-[13px] leading-5 text-stone-600">{t.legal.aiBody}</Text>
      <Text onPress={() => router.push('/privacy')} className="text-[13px] font-semibold text-violet-700 underline">
        {t.legal.privacy}
      </Text>
      <View className="flex-row gap-2">
        <Press onPress={() => setAiConsent('no')} className="flex-1">
          <View className="items-center rounded-xl bg-stone-900/5 py-3">
            <Text className="font-semibold text-stone-700">{t.legal.aiDeny}</Text>
          </View>
        </Press>
        <Press onPress={() => setAiConsent('yes')} className="flex-1">
          <View className="items-center rounded-xl bg-violet-600 py-3">
            <Text className="font-bold text-white">{t.legal.aiAllow}</Text>
          </View>
        </Press>
      </View>
    </Glass>
  );
}
