import { Text, View } from 'react-native';

import { Press } from '@/components/ui/press';
import { UI_LANGS } from '@/i18n';
import { useAppStore } from '@/store/app-store';

/** App UI language switch (English default, हिंदी, Hinglish). Saved on the device. */
export function LanguagePicker({ compact }: { compact?: boolean }) {
  const lang = useAppStore((s) => s.uiLang);
  const setUiLang = useAppStore((s) => s.setUiLang);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {UI_LANGS.map((l) => {
        const on = lang === l.value;
        return (
          <Press key={l.value} onPress={() => setUiLang(l.value)} haptic aria-label={l.label}>
            <View className={`rounded-full ${compact ? 'px-3 py-1.5' : 'px-4 py-2'} ${on ? 'bg-orange-500' : 'bg-stone-900/5'}`}>
              <Text className={`${compact ? 'text-[13px]' : 'text-sm'} font-semibold ${on ? 'text-white' : 'text-stone-600'}`}>{l.label}</Text>
            </View>
          </Press>
        );
      })}
    </View>
  );
}
