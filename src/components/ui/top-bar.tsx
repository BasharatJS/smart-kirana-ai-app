import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Glass } from './glass';
import { Icon } from './icon';
import { Press } from './press';

export type BackFallback = '/' | '/bill' | '/khata' | '/stock' | '/more';

/** Back button + title row for pushed (non-tab) screens. */
export function BackButton({ fallback = '/' }: { fallback?: BackFallback }) {
  return (
    <Press onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}>
      <Glass radius={22} className="h-11 w-11 items-center justify-center" interactive>
        <Icon name="back" size={20} />
      </Glass>
    </Press>
  );
}

export function TopBar({ title, subtitle, right, fallback }: { title: string; subtitle?: string; right?: ReactNode; fallback?: BackFallback }) {
  return (
    <View className="mb-1 flex-row items-center gap-3">
      <BackButton fallback={fallback} />
      <View className="flex-1">
        {subtitle ? <Text className="text-xs font-medium text-stone-500">{subtitle}</Text> : null}
        <Text className="text-2xl font-extrabold tracking-tight text-ink" numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}
