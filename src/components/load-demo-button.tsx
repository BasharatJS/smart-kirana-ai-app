import { LinearGradient } from 'expo-linear-gradient';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Press } from '@/components/ui/press';
import { loadPuneDemoStore } from '@/db/seed/load-demo';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/app-store';
import { GRADIENTS } from '@/theme/colors';

export function LoadDemoButton({ label }: { label?: string }) {
  const t = useT();
  const db = useSQLiteContext();
  const bumpData = useAppStore((s) => s.bumpData);
  const [busy, setBusy] = useState(false);
  return (
    <Press
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          await loadPuneDemoStore(db);
          bumpData();
        } finally {
          setBusy(false);
        }
      }}
      className="mt-4 self-stretch">
      <LinearGradient colors={GRADIENTS.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 18, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {busy ? <ActivityIndicator color="white" /> : <Icon name="download" size={18} color="white" />}
        <Text className="text-base font-bold text-white">{busy ? t.common.loading : (label ?? t.common.loadDemo)}</Text>
      </LinearGradient>
    </Press>
  );
}
