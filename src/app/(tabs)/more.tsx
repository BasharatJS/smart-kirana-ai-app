import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

import { LoadDemoButton } from '@/components/load-demo-button';
import { Avatar, Chip, IconBubble, SectionTitle } from '@/components/ui/bits';
import { Glass, HAS_LIQUID_GLASS } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { getDashboardStats, getShop } from '@/db/queries';
import { wipeData } from '@/db/seed/load-demo';
import type { Lang } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/app-store';
import { C } from '@/theme/colors';

const LANGS: { value: Lang; label: string }[] = [
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'mr', label: 'मराठी' },
  { value: 'en', label: 'English' },
];

type CloudState = 'off' | 'checking' | 'ready' | 'schema-missing' | 'offline';

export default function More() {
  const db = useSQLiteContext();
  const { language, setLanguage, bumpData } = useAppStore();
  const { data } = useDbQuery(async (d) => ({ shop: await getShop(d), stats: await getDashboardStats(d) }));
  const cloud = useCloudStatus();
  const shop = data?.shop;

  return (
    <Screen subtitle="Settings" title="More">
      <Glass className="flex-row items-center gap-3 p-4">
        <Avatar name={shop?.owner_name ?? shop?.name ?? 'Dukaan'} size={56} />
        <View className="flex-1">
          <Text className="text-lg font-bold text-ink">{shop?.name ?? 'Apni dukaan set karein'}</Text>
          <Text className="text-xs text-stone-500">{shop ? `${shop.owner_name} · ${shop.city}` : 'Demo store load karke dekhiye'}</Text>
          {shop?.upi_id ? <Chip label={shop.upi_id} tone="paid" icon="upi" /> : null}
        </View>
      </Glass>

      <SectionTitle>Bhasha</SectionTitle>
      <Glass className="flex-row flex-wrap gap-2 p-3">
        {LANGS.map((l) => (
          <Text
            key={l.value}
            onPress={() => setLanguage(l.value)}
            className={`overflow-hidden rounded-full px-4 py-2 text-sm font-semibold ${language === l.value ? 'bg-orange-500 text-white' : 'bg-stone-900/5 text-stone-600'}`}>
            {l.label}
          </Text>
        ))}
      </Glass>

      <SectionTitle>Cloud backup</SectionTitle>
      <Row icon="cloud" colors={['#38BDF8', '#2563EB']} title="Supabase" body={CLOUD_LABEL[cloud]} right={<Chip label={cloud === 'ready' ? 'Connected' : cloud === 'checking' ? '…' : 'Setup'} tone={cloud === 'ready' ? 'paid' : 'warn'} />} />
      <Row icon="lock" colors={['#A78BFA', '#7C3AED']} title="Login & sync" body="Phone OTP login aur auto-backup agle update mein" right={<Chip label="Jaldi" tone="warn" />} />

      <SectionTitle>Portfolio demo</SectionTitle>
      <Glass className="gap-1 p-4">
        <Text className="font-bold text-ink">Pune Demo Store</Text>
        <Text className="text-[13px] text-stone-500">
          Shree Ganesh Kirana, Kothrud — 10 customers, 28 products, 15 din ki bikri. {data?.stats.demoMode ? 'Abhi loaded hai.' : ''}
        </Text>
        <LoadDemoButton label={data?.stats.demoMode ? 'Demo reset karein' : 'Load Pune Demo Store'} />
        <Press
          onPress={async () => {
            await wipeData(db);
            await db.runAsync(`DELETE FROM settings WHERE key = 'demo_mode'`);
            bumpData();
          }}
          className="mt-2">
          <View className="flex-row items-center justify-center gap-2 rounded-2xl border border-red-500/30 py-3">
            <Icon name="trash" size={16} color={C.credit} />
            <Text className="font-semibold text-red-600">Saara data hatayein</Text>
          </View>
        </Press>
      </Glass>

      <SectionTitle>About</SectionTitle>
      <Row icon="sparkles" colors={['#F59E0B', '#E11D48']} title="UI engine" body={HAS_LIQUID_GLASS ? 'iOS Liquid Glass (native)' : Platform.OS === 'web' ? 'Web frosted glass' : `${Platform.OS} frosted glass`} />
      <Press onPress={() => Linking.openURL('https://www.codewithbasharat.com/projects')}>
        <Row icon="person" colors={['#1C1917', '#57534E']} title="Built by CodeWithBasharat" body="codewithbasharat.com/projects" right={<Icon name="chevron" size={16} color={C.muted} />} />
      </Press>
      <Text className="mt-2 text-center text-xs text-stone-400">DukaanSaathi AI · v1.0.0 · Expo SDK 58</Text>
    </Screen>
  );
}

const CLOUD_LABEL: Record<CloudState, string> = {
  off: 'Keys set nahi — sirf offline mode',
  checking: 'Check kar rahe hain…',
  ready: 'Database ready',
  'schema-missing': 'Connected, par tables abhi banana baaki hai',
  offline: 'Internet nahi — data phone mein safe hai',
};

function useCloudStatus(): CloudState {
  const [state, setState] = useState<CloudState>(supabase ? 'checking' : 'off');
  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('demo_snapshots')
      .select('id')
      .limit(1)
      .then(({ error, status }) => setState(!error && status < 400 ? 'ready' : status === 0 || /fetch|network/i.test(error?.message ?? '') ? 'offline' : 'schema-missing'));
  }, []);
  return state;
}

function Row({ icon, colors, title, body, right }: { icon: IconName; colors: readonly [string, string]; title: string; body: string; right?: React.ReactNode }) {
  return (
    <Glass className="flex-row items-center gap-3 p-3.5">
      <IconBubble name={icon} colors={colors} size={38} />
      <View className="flex-1">
        <Text className="font-semibold text-ink">{title}</Text>
        <Text className="text-xs text-stone-500">{body}</Text>
      </View>
      {right}
    </Glass>
  );
}
