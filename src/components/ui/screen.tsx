import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MenuButton } from '@/components/app-drawer';
import { GRADIENTS } from '@/theme/colors';

/** Warm gradient backdrop with soft color blobs — glass needs something colorful behind it. */
export function Backdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={GRADIENTS.page} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.blob, { top: -80, right: -60, backgroundColor: '#FDBA74' }]} />
      <View style={[styles.blob, { top: 260, left: -110, backgroundColor: '#F9A8D4', width: 260, height: 260 }]} />
      <View style={[styles.blob, { bottom: 40, right: -90, backgroundColor: '#C4B5FD', width: 240, height: 240 }]} />
    </View>
  );
}

interface ScreenProps {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  /** set false when the screen renders its own virtualized list */
  scroll?: boolean;
  /** show the hamburger that opens the side drawer (top-level tab screens) */
  menu?: boolean;
}

/** Room for the floating tab bar (native iOS tabs reserve their own space). */
export const TAB_BAR_SPACE = Platform.OS === 'ios' ? 24 : 110;

export function Screen({ title, subtitle, right, children, scroll = true, menu }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const header = <ScreenHeader title={title} subtitle={subtitle} right={right} menu={menu} />;

  return (
    <View className="flex-1">
      <Backdrop />
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + TAB_BAR_SPACE }}
          contentContainerClassName="gap-4 px-4"
          showsVerticalScrollIndicator={false}>
          {header}
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1 px-4" style={{ paddingTop: insets.top + 12 }}>
          {header}
          {children}
        </View>
      )}
    </View>
  );
}

export function ScreenHeader({ title, subtitle, right, menu }: Pick<ScreenProps, 'title' | 'subtitle' | 'right' | 'menu'>) {
  return (
    <View className="mb-1 flex-row items-end justify-between gap-3">
      {menu ? <MenuButton /> : null}
      <View className="flex-1">
        {subtitle ? <Text className="text-sm font-medium text-stone-500">{subtitle}</Text> : null}
        <Text className={`${title.length > 15 ? 'text-[25px]' : 'text-[30px]'} font-extrabold tracking-tight text-ink`} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 999,
    opacity: Platform.OS === 'web' ? 0.55 : 0.35,
    // web gets a real blur; native blobs are just soft translucent circles
    ...(Platform.OS === 'web' ? ({ filter: 'blur(60px)' } as object) : null),
  },
});
