import { Linking, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/ui/glass';
import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Backdrop } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { useT } from '@/i18n';
import { PRIVACY_CONTACT_URL, PRIVACY_POLICY } from '@/lib/privacy-policy';
import { C } from '@/theme/colors';

export default function Privacy() {
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1">
      <Backdrop />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }}
        contentContainerClassName="gap-4 px-4"
        showsVerticalScrollIndicator={false}>
        <TopBar subtitle={t.legal.privacySub} title={t.legal.privacy} fallback="/more" />
        <Glass className="gap-1 p-4">
          <Text className="text-xs font-semibold text-stone-500">{t.legal.updated}</Text>
          <Text className="font-semibold text-green-700">{t.legal.noTracking}</Text>
          {t.legal.englishNote ? <Text className="text-xs text-stone-500">{t.legal.englishNote}</Text> : null}
        </Glass>
        {PRIVACY_POLICY.map((s) => (
          <Glass key={s.heading} className="gap-2 p-4">
            <Text className="text-base font-extrabold text-ink" role="heading">
              {s.heading}
            </Text>
            {s.body.map((p, i) => (
              <Text key={i} className="text-[14px] leading-6 text-stone-700">
                {p}
              </Text>
            ))}
          </Glass>
        ))}
        <Press onPress={() => Linking.openURL(PRIVACY_CONTACT_URL)}>
          <Glass className="flex-row items-center gap-3 p-4">
            <Icon name="link" size={18} color={C.ink} />
            <Text className="flex-1 font-semibold text-ink">codewithbasharat.com</Text>
            <Icon name="chevron" size={16} color={C.muted} />
          </Glass>
        </Press>
      </ScrollView>
    </View>
  );
}
