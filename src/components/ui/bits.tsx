import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { C } from '@/theme/colors';

import { Icon, type IconName } from './icon';

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View className="mt-2 flex-row items-center justify-between px-1">
      <Text className="text-lg font-bold text-ink">{children}</Text>
      {action}
    </View>
  );
}

const AVATAR_COLORS = [
  ['#F97316', '#E11D48'],
  ['#7C3AED', '#4F46E5'],
  ['#0D9488', '#16A34A'],
  ['#2563EB', '#0891B2'],
  ['#DB2777', '#9333EA'],
  ['#CA8A04', '#EA580C'],
] as const;

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const idx = [...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR_COLORS.length;
  return (
    <LinearGradient
      colors={AVATAR_COLORS[idx]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: 'white', fontWeight: '800', fontSize: size * 0.36 }}>{initials}</Text>
    </LinearGradient>
  );
}

export function Chip({ label, tone = 'neutral', icon }: { label: string; tone?: 'neutral' | 'credit' | 'paid' | 'ai' | 'warn'; icon?: IconName }) {
  const map = {
    neutral: { bg: 'bg-stone-900/5', text: 'text-stone-600', color: C.muted },
    credit: { bg: 'bg-red-500/10', text: 'text-red-600', color: C.credit },
    paid: { bg: 'bg-green-500/10', text: 'text-green-700', color: C.paid },
    ai: { bg: 'bg-violet-500/10', text: 'text-violet-700', color: C.ai },
    warn: { bg: 'bg-amber-500/15', text: 'text-amber-700', color: '#B45309' },
  }[tone];
  return (
    <View className={`flex-row items-center gap-1 self-start rounded-full px-2.5 py-1 ${map.bg}`}>
      {icon ? <Icon name={icon} size={12} color={map.color} /> : null}
      <Text className={`text-xs font-semibold ${map.text}`}>{label}</Text>
    </View>
  );
}

export function IconBubble({ name, colors, size = 44 }: { name: IconName; colors: readonly [string, string, ...string[]]; size?: number }) {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.5} color="white" />
    </LinearGradient>
  );
}

export function EmptyState({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: ReactNode }) {
  return (
    <View className="items-center gap-2 px-6 py-10">
      <IconBubble name={icon} colors={['#F59E0B', '#F97316']} size={64} />
      <Text className="mt-2 text-center text-lg font-bold text-ink">{title}</Text>
      <Text className="text-center text-stone-500">{body}</Text>
      {children}
    </View>
  );
}
