import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInLeft, SlideOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/language-picker';
import { Avatar } from '@/components/ui/bits';
import { Glass } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { getShop } from '@/db/queries';
import type { ShopProfile } from '@/db/types';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/app-store';
import { useBillDraft } from '@/store/bill-draft';
import { C, GRADIENTS } from '@/theme/colors';

/** Hamburger shown at the top-left of every tab screen. */
export function MenuButton() {
  const setDrawer = useAppStore((s) => s.setDrawer);
  return (
    <Press onPress={() => setDrawer(true)} aria-label="Menu">
      <Glass radius={22} className="h-11 w-11 items-center justify-center" interactive>
        <Icon name="menu" size={22} />
      </Glass>
    </Press>
  );
}

type Item = { icon: IconName; label: string; colors: readonly [string, string]; href?: Href; match?: string; onPress?: () => void };

/**
 * Side drawer, rendered once above the whole navigator so every screen can open it.
 * Plain overlay + Reanimated slide: works the same on iOS, Android and web.
 */
export function AppDrawer() {
  const open = useAppStore((s) => s.drawerOpen);
  const setDrawer = useAppStore((s) => s.setDrawer);
  const dataVersion = useAppStore((s) => s.dataVersion);
  const t = useT();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [shop, setShop] = useState<ShopProfile | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    getShop(db).then((s) => alive && setShop(s ?? null));
    return () => {
      alive = false;
    };
  }, [open, db, dataVersion]);

  // Android hardware back closes the drawer first.
  useEffect(() => {
    if (!open || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setDrawer(false);
      return true;
    });
    return () => sub.remove();
  }, [open, setDrawer]);

  if (!open) return null;

  const close = () => setDrawer(false);
  const go = (item: Item) => {
    close();
    if (item.onPress) item.onPress();
    else if (item.href) router.navigate(item.href);
  };

  const items: Item[] = [
    { icon: 'home', label: t.drawer.dashboard, colors: GRADIENTS.hero as unknown as [string, string], href: '/', match: '/' },
    {
      icon: 'receipt',
      label: t.drawer.newBill,
      colors: ['#F59E0B', '#EA580C'],
      onPress: () => {
        useBillDraft.getState().setSource('manual');
        router.push('/bill/new');
      },
    },
    {
      icon: 'scan',
      label: t.drawer.scan,
      colors: GRADIENTS.stock as unknown as [string, string],
      onPress: () => {
        useBillDraft.getState().setSource('barcode');
        router.push('/bill/new');
        router.push('/scan');
      },
    },
    { icon: 'khata', label: t.drawer.khata, colors: GRADIENTS.khata as unknown as [string, string], href: '/khata', match: '/khata' },
    { icon: 'stock', label: t.drawer.stock, colors: ['#38BDF8', '#2563EB'], href: '/stock', match: '/stock' },
    { icon: 'chart', label: t.ins.title, colors: ['#34D399', '#059669'], href: '/insights', match: '/insights' },
    { icon: 'shield', label: t.legal.privacy, colors: ['#A78BFA', '#7C3AED'], href: '/privacy', match: '/privacy' },
    { icon: 'settings', label: t.drawer.settings, colors: ['#78716C', '#44403C'], href: '/more', match: '/more' },
  ];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, styles.scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} aria-label="Close menu" />
      </Animated.View>

      <Animated.View
        entering={SlideInLeft.duration(260)}
        exiting={SlideOutLeft.duration(220)}
        style={[styles.panel, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <ScrollView contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text className="text-xl font-extrabold tracking-tight text-ink">DukaanSaathi AI</Text>
            <Press onPress={close} aria-label="Close menu">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-stone-900/5">
                <Icon name="close" size={20} />
              </View>
            </Press>
          </View>

          <LinearGradient colors={GRADIENTS.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={shop?.owner_name ?? shop?.name ?? 'D S'} size={48} />
              <View style={{ flex: 1 }}>
                <Text className="text-base font-bold text-white" numberOfLines={1}>
                  {shop?.name ?? 'DukaanSaathi'}
                </Text>
                <Text className="text-xs text-white/85" numberOfLines={1}>
                  {shop ? [shop.owner_name, shop.city].filter(Boolean).join(' · ') : t.drawer.tagline}
                </Text>
              </View>
            </View>
          </LinearGradient>

          <View style={{ gap: 4 }}>
            {items.map((item) => {
              const active = item.match !== undefined && (item.match === '/' ? pathname === '/' : pathname.startsWith(item.match));
              return (
                <Press key={item.label} onPress={() => go(item)} scaleTo={0.98}>
                  <View className={`flex-row items-center gap-3 rounded-2xl px-3 py-2.5 ${active ? 'bg-orange-500/10' : ''}`}>
                    <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.iconBox}>
                      <Icon name={item.icon} size={18} color="white" />
                    </LinearGradient>
                    <Text className={`flex-1 text-[15px] font-semibold ${active ? 'text-orange-700' : 'text-ink'}`}>{item.label}</Text>
                    <Icon name="chevron" size={14} color={C.muted} />
                  </View>
                </Press>
              );
            })}
          </View>

          <View className="gap-2.5 rounded-3xl bg-stone-900/[0.04] p-3.5">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="language" size={16} color={C.deep} />
              <Text className="text-xs font-bold uppercase tracking-wide text-stone-500">{t.drawer.language}</Text>
            </View>
            <LanguagePicker compact />
          </View>

          <Press onPress={() => Linking.openURL('https://www.codewithbasharat.com/projects')} scaleTo={0.98}>
            <View className="flex-row items-center gap-3 rounded-2xl px-3 py-2.5">
              <Icon name="link" size={18} color={C.muted} />
              <Text className="flex-1 text-sm font-semibold text-stone-600">{t.drawer.portfolio}</Text>
            </View>
          </Press>

          <Text className="px-3 text-[11px] leading-4 text-stone-400">{t.drawer.footer} · v1.0.0</Text>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(28,25,23,0.45)' },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '84%',
    maxWidth: 340,
    backgroundColor: '#FFFBF5',
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  hero: { borderRadius: 22, padding: 14 },
  iconBox: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
