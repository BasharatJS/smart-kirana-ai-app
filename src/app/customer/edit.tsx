import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices, ConfirmAction, Field, FormSection, PrimaryButton } from '@/components/ui/form';
import { Backdrop } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { getCustomer } from '@/db/queries';
import { removeCustomer, saveCustomer } from '@/db/repos/catalog';
import type { Customer, Lang } from '@/db/types';
import { useDbQuery } from '@/hooks/use-db-query';
import { useT } from '@/i18n';
import { toPaise } from '@/lib/money';
import { useAppStore } from '@/store/app-store';

const LANGS: { value: Lang; label: string }[] = [
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'mr', label: 'मराठी' },
  { value: 'en', label: 'English' },
];

/** Add a customer (no id) or edit one (`?id=`). */
export default function CustomerEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useDbQuery(async (db) => (id ? await getCustomer(db, id) : null), [id ?? '']);
  if (id && data === undefined) return <Backdrop />;
  return <CustomerForm key={id ?? 'new'} initial={data ?? null} />;
}

function CustomerForm({ initial }: { initial: Customer | null }) {
  const t = useT();
  const f = t.forms;
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const bumpData = useAppStore((s) => s.bumpData);

  const [name, setName] = useState(initial?.name ?? '');
  const [nickname, setNickname] = useState(initial?.nickname ?? '');
  const [phone, setPhone] = useState(initial?.phone?.replace(/^\+?91/, '') ?? '');
  const [area, setArea] = useState(initial?.area ?? '');
  const [limit, setLimit] = useState(initial?.credit_limit_paise ? String(initial.credit_limit_paise / 100) : '');
  const [language, setLanguage] = useState<Lang>(initial?.language ?? 'hinglish');
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const digits = phone.replace(/\D/g, '').replace(/^(91)?0*/, '');
    const next = { name: name.trim() ? undefined : f.required, phone: !digits || digits.length === 10 ? undefined : f.badPhone };
    setErrors(next);
    if (next.name || next.phone) return;
    setBusy(true);
    try {
      const savedId = await saveCustomer(
        db,
        {
          name: name.trim(),
          nickname: nickname.trim() || null,
          phone: digits || null,
          area: area.trim() || null,
          language,
          creditLimitPaise: toPaise(Number(limit) || 0),
        },
        initial?.id
      );
      bumpData();
      if (initial) router.back();
      else router.replace({ pathname: '/customer/[id]', params: { id: savedId } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1">
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }}
          contentContainerClassName="gap-4 px-4"
          showsVerticalScrollIndicator={false}>
          <TopBar subtitle={t.khata.title} title={initial ? f.editCustomer : f.newCustomer} fallback="/khata" />
          <FormSection>
            <Field label={f.name} placeholder={f.namePh} value={name} onChangeText={setName} error={errors.name} autoCapitalize="words" autoFocus={!initial} />
            <Field label={f.nickname} placeholder={f.nicknamePh} value={nickname} onChangeText={setNickname} autoCapitalize="words" />
            <Field
              label={f.phone}
              placeholder={f.phonePh}
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))}
              keyboardType="phone-pad"
              maxLength={14}
              error={errors.phone}
              hint={f.phoneConsent}
            />
            <Field label={f.area} placeholder={f.areaPh} value={area} onChangeText={setArea} autoCapitalize="words" />
            <Field label={f.creditLimit} placeholder="2000" value={limit} onChangeText={(v) => setLimit(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" />
            <Choices label={f.language} value={language} options={LANGS} onChange={setLanguage} />
          </FormSection>
          <PrimaryButton label={f.save} onPress={save} busy={busy} />
          {initial ? (
            <ConfirmAction
              label={f.removeCustomer}
              body={f.removeCustomerBody}
              confirmLabel={f.confirmRemove}
              cancelLabel={f.cancel}
              disabled={initial.balance_paise > 0}
              disabledNote={f.removeBlocked}
              onConfirm={async () => {
                if (await removeCustomer(db, initial.id)) {
                  bumpData();
                  router.dismissTo('/khata');
                }
              }}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
