import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, TextInput, View, type TextInputProps } from 'react-native';

import { GRADIENTS, C } from '@/theme/colors';

import { Icon, type IconName } from './icon';
import { Press } from './press';

/** Label + rounded input, used by the customer and product forms. */
export function Field({ label, hint, error, ...input }: { label: string; hint?: string; error?: string | null } & TextInputProps) {
  return (
    <View className="gap-1.5">
      <Text className="text-[13px] font-semibold text-stone-600">{label}</Text>
      <TextInput
        placeholderTextColor="#A8A29E"
        className={`rounded-2xl border bg-white/70 px-4 py-3 text-base text-ink ${error ? 'border-red-400' : 'border-stone-900/10'}`}
        style={{ outlineStyle: 'none' } as object}
        {...input}
      />
      {error ? <Text className="text-xs font-medium text-red-600">{error}</Text> : hint ? <Text className="text-xs text-stone-500">{hint}</Text> : null}
    </View>
  );
}

export function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View className="gap-1.5">
      <Text className="text-[13px] font-semibold text-stone-600">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Press key={o.value} onPress={() => onChange(o.value)} aria-label={o.label} aria-selected={on}>
              <View className={`rounded-full border px-3.5 py-2 ${on ? 'border-orange-500 bg-orange-500' : 'border-stone-900/10 bg-white/70'}`}>
                <Text className={`text-sm font-semibold ${on ? 'text-white' : 'text-stone-700'}`}>{o.label}</Text>
              </View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

export function PrimaryButton({ label, icon = 'check', onPress, busy, colors = GRADIENTS.hero }: { label: string; icon?: IconName; onPress: () => void; busy?: boolean; colors?: readonly [string, string, ...string[]] }) {
  return (
    <Press onPress={onPress} disabled={busy}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 18, paddingVertical: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
        {busy ? <ActivityIndicator color="white" /> : <Icon name={icon} size={18} color="white" />}
        <Text className="text-base font-bold text-white">{label}</Text>
      </LinearGradient>
    </Press>
  );
}

/**
 * A destructive action that asks first, inline — Alert.alert does nothing on web,
 * and a second explicit tap is a clearer consent than a system dialog anyway.
 */
export function ConfirmAction({ label, body, confirmLabel, cancelLabel, onConfirm, disabled, disabledNote }: {
  label: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => Promise<void> | void;
  disabled?: boolean;
  disabledNote?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking) {
    return (
      <View className="gap-1.5">
        <Press onPress={() => setAsking(true)} disabled={disabled}>
          <View className={`flex-row items-center justify-center gap-2 rounded-2xl border border-red-500/30 py-3 ${disabled ? 'opacity-40' : ''}`}>
            <Icon name="trash" size={16} color={C.credit} />
            <Text className="font-semibold text-red-600">{label}</Text>
          </View>
        </Press>
        {disabled && disabledNote ? <Text className="text-center text-xs text-stone-500">{disabledNote}</Text> : null}
      </View>
    );
  }
  return (
    <View className="gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-4" aria-live="polite">
      <Text className="font-bold text-red-700">{label}?</Text>
      <Text className="text-[13px] leading-5 text-stone-600">{body}</Text>
      <View className="flex-row gap-2">
        <Press onPress={() => setAsking(false)} className="flex-1">
          <View className="items-center rounded-xl bg-stone-900/5 py-3">
            <Text className="font-semibold text-stone-700">{cancelLabel}</Text>
          </View>
        </Press>
        <Press
          className="flex-1"
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
              setAsking(false);
            }
          }}>
          <View className="items-center rounded-xl bg-red-600 py-3">
            {busy ? <ActivityIndicator color="white" /> : <Text className="font-bold text-white">{confirmLabel}</Text>}
          </View>
        </Press>
      </View>
    </View>
  );
}

/** Pushed-screen scaffold: backdrop + scroll + top bar, with keyboard-friendly padding. */
export function FormSection({ children }: { children: ReactNode }) {
  return <View className="gap-4 rounded-3xl border border-white/60 bg-white/55 p-4">{children}</View>;
}
