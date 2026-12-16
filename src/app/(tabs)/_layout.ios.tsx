import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/i18n';
import { C } from '@/theme/colors';

/**
 * Native tab bar:
 * - iOS 26: system Liquid Glass tab bar that shrinks on scroll
 * Android and web use _layout.tsx (custom floating glass bar with the raised mic).
 */
export default function TabsLayout() {
  const t = useT();
  return (
    <NativeTabs
      minimizeBehavior="onScrollDown"
      tintColor={C.marigold}
      indicatorColor="#FFEDD5"
      labelStyle={{ selected: { color: C.deep } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t.tabs.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="khata">
        <NativeTabs.Trigger.Label>{t.tabs.khata}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'book.closed', selected: 'book.closed.fill' }} md="menu_book" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="bill">
        <NativeTabs.Trigger.Label>{t.tabs.bill}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'mic.circle', selected: 'mic.circle.fill' }} md="mic" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="stock">
        <NativeTabs.Trigger.Label>{t.tabs.stock}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }} md="inventory_2" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>{t.tabs.more}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'ellipsis.circle', selected: 'ellipsis.circle.fill' }} md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
