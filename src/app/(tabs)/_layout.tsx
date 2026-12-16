import { LinearGradient } from 'expo-linear-gradient';
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { useT } from '@/i18n';
import { C, GRADIENTS } from '@/theme/colors';

/**
 * Android + web: floating frosted-glass tab bar with a raised mic button in the middle.
 * iOS uses system NativeTabs (Liquid Glass on iOS 26) — see _layout.ios.tsx.
 */
export default function TabsLayout() {
  const t = useT();
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <GlassTabBar>
            <TabTrigger name="index" href="/" asChild>
              <TabButton icon="home" label={t.tabs.home} />
            </TabTrigger>
            <TabTrigger name="khata" href="/khata" asChild>
              <TabButton icon="khata" label={t.tabs.khata} />
            </TabTrigger>
            <TabTrigger name="bill" href="/bill" asChild>
              <MicButton label={t.tabs.bill} />
            </TabTrigger>
            <TabTrigger name="stock" href="/stock" asChild>
              <TabButton icon="stock" label={t.tabs.stock} />
            </TabTrigger>
            <TabTrigger name="more" href="/more" asChild>
              <TabButton icon="more" label={t.tabs.more} />
            </TabTrigger>
        </GlassTabBar>
      </TabList>
    </Tabs>
  );
}

type SlotProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'>;

function TabButton({ icon, label, isFocused, ...props }: SlotProps & { icon: IconName; label: string }) {
  return (
    <Pressable {...props} style={{ alignItems: 'center', flexDirection: 'column', paddingHorizontal: 4, paddingVertical: 4 }}>
      <View className={`items-center rounded-2xl px-3.5 py-1 ${isFocused ? 'bg-orange-500/15' : ''}`}>
        <Icon name={icon} size={24} color={isFocused ? C.deep : C.muted} />
      </View>
      <Text className={`mt-0.5 text-[11px] font-semibold ${isFocused ? 'text-orange-700' : 'text-stone-500'}`}>{label}</Text>
    </Pressable>
  );
}

function MicButton({ isFocused, label, ...props }: SlotProps & { label: string }) {
  return (
    <Pressable {...props} aria-label="Voice bill" style={{ alignItems: 'center', flexDirection: 'column', marginTop: -28 }}>
      <LinearGradient
        colors={GRADIENTS.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: 62,
          height: 62,
          borderRadius: 31,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: isFocused ? '#FFFFFF' : 'rgba(255,255,255,0.8)',
          shadowColor: C.marigold,
          shadowOpacity: 0.5,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
        }}>
        <Icon name="mic" size={28} color="white" />
      </LinearGradient>
      <Text className={`mt-0.5 text-[11px] font-bold ${isFocused ? 'text-orange-700' : 'text-stone-600'}`}>{label}</Text>
    </Pressable>
  );
}

/** Triggers must be direct children of the TabList's child, so the bar wraps `children` itself. */
function GlassTabBar({ children, style, ...props }: TabListProps) {
  const insets = useSafeAreaInsets();
  return (
    <View {...props} style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom, 8) + 8 }}>
      {/* Glass is only the background: it clips (rounded corners), so the raised mic must sit outside it. */}
      <Glass radius={28} style={StyleSheet.absoluteFill} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 8, paddingVertical: 8 }}>
        {children}
      </View>
    </View>
  );
}
