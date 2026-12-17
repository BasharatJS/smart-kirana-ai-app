import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

import { LanguagePicker } from '@/components/language-picker';
import { LoadDemoButton } from '@/components/load-demo-button';
import { Avatar, Chip, IconBubble, SectionTitle } from '@/components/ui/bits';
import { ConfirmAction } from '@/components/ui/form';
import { Glass, HAS_LIQUID_GLASS } from '@/components/ui/glass';
import { Icon, type IconName } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { Screen } from '@/components/ui/screen';
import { getDashboardStats, getShop } from '@/db/queries';
import { wipeData } from '@/db/seed/load-demo';
import { useDbQuery } from '@/hooks/use-db-query';
import { supabase } from '@/lib/supabase';
import { useT } from '@/i18n';
import type { Strings } from '@/i18n/strings';
import { useAppStore } from '@/store/app-store';
import { useBillDraft } from '@/store/bill-draft';
import { C } from '@/theme/colors';

type CloudState = 'off' | 'checking' | 'ready' | 'schema-missing' | 'offline';

export default function More() {
  const db = useSQLiteContext();
  const t = useT();
  const bumpData = useAppStore((s) => s.bumpData);
  const aiConsent = useAppStore((s) => s.aiConsent);
  const setAiConsent = useAppStore((s) => s.setAiConsent);
  const [deleted, setDeleted] = useState(false);
  const { data } = useDbQuery(async (d) => ({ shop: await getShop(d), stats: await getDashboardStats(d) }));
  const cloud = useCloudStatus();
  const shop = data?.shop;

  return (
    <Screen menu subtitle={t.more.subtitle} title={t.more.title}>
      <Glass className="flex-row items-center gap-3 p-4">
        <Avatar name={shop?.owner_name ?? shop?.name ?? 'Dukaan'} size={56} />
        <View className="flex-1">
          <Text className="text-lg font-bold text-ink">{shop?.name ?? t.more.setupShop}</Text>
          <Text className="text-xs text-stone-500">{shop ? `${shop.owner_name} · ${shop.city}` : t.more.exploreHint}</Text>
          {shop?.upi_id ? <Chip label={shop.upi_id} tone="paid" icon="upi" /> : null}
        </View>
      </Glass>

      <SectionTitle>{t.more.language}</SectionTitle>
      <Glass className="p-3">
        <LanguagePicker />
      </Glass>

      <SectionTitle>{t.more.cloud}</SectionTitle>
      <Row icon="cloud" colors={['#38BDF8', '#2563EB']} title="Supabase" body={cloudLabel(t, cloud)} right={<Chip label={cloud === 'ready' ? t.more.connected : cloud === 'checking' ? '…' : t.more.setup} tone={cloud === 'ready' ? 'paid' : 'warn'} />} />
      <Row icon="lock" colors={['#A78BFA', '#7C3AED']} title={t.more.loginSync} body={t.more.loginSyncBody} right={<Chip label={t.common.soon} tone="warn" />} />

      <SectionTitle>{t.more.portfolio}</SectionTitle>
      <Glass className="gap-1 p-4">
        <Text className="font-bold text-ink">{t.more.demoStore}</Text>
        <Text className="text-[13px] text-stone-500">
          {t.more.demoBody} {data?.stats.demoMode ? t.more.demoLoaded : ''}
        </Text>
        <LoadDemoButton label={data?.stats.demoMode ? t.more.resetDemo : t.common.loadDemo} />
      </Glass>

      <SectionTitle>{t.legal.privacySection}</SectionTitle>
      <Row
        icon="sparkles"
        colors={['#A78BFA', '#7C3AED']}
        title={t.legal.aiSetting}
        body={aiConsent === 'yes' ? t.legal.aiOn : t.legal.aiOff}
        right={
          <Press onPress={() => setAiConsent(aiConsent === 'yes' ? 'no' : 'yes')} aria-label={aiConsent === 'yes' ? t.legal.turnOff : t.legal.turnOn}>
            <Chip label={aiConsent === 'yes' ? t.legal.turnOff : t.legal.turnOn} tone={aiConsent === 'yes' ? 'neutral' : 'ai'} />
          </Press>
        }
      />
      <Press onPress={() => router.push('/privacy')}>
        <Row icon="shield" colors={['#34D399', '#059669']} title={t.legal.privacy} body={t.legal.noTracking} right={<Icon name="chevron" size={16} color={C.muted} />} />
      </Press>
      <Glass className="gap-2 p-4">
        {deleted ? <Text className="text-center font-semibold text-green-700">{t.legal.deleted}</Text> : null}
        <ConfirmAction
          label={t.legal.deleteTitle}
          body={t.legal.deleteBody}
          confirmLabel={t.legal.deleteConfirm}
          cancelLabel={t.forms.cancel}
          onConfirm={async () => {
            await wipeData(db);
            await db.runAsync(`DELETE FROM settings`);
            useBillDraft.getState().reset();
            setAiConsent(null);
            setDeleted(true);
            bumpData();
          }}
        />
      </Glass>

      <SectionTitle>{t.more.about}</SectionTitle>
      <Row icon="sparkles" colors={['#F59E0B', '#E11D48']} title={t.more.uiEngine} body={HAS_LIQUID_GLASS ? t.more.engineLiquid : Platform.OS === 'web' ? t.more.engineWeb : t.more.engineOther(Platform.OS === 'android' ? 'Android' : Platform.OS)} />
      <Press onPress={() => Linking.openURL('https://www.codewithbasharat.com/projects')}>
        <Row icon="person" colors={['#1C1917', '#57534E']} title={t.more.builtBy} body="codewithbasharat.com/projects" right={<Icon name="chevron" size={16} color={C.muted} />} />
      </Press>
      <Text className="mt-2 text-center text-xs text-stone-400">DukaanSaathi AI · v1.0.0 · Expo SDK 58</Text>
    </Screen>
  );
}

function cloudLabel(t: Strings, s: CloudState) {
  const m = t.more;
  return { off: m.cloudOff, checking: m.cloudChecking, ready: m.cloudReady, 'schema-missing': m.cloudSchema, offline: m.cloudOffline }[s];
}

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
