import { Text, TextInput } from 'react-native';

import { C } from '@/theme/colors';

import { Glass } from './glass';
import { Icon } from './icon';

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <Glass radius={18} className="flex-row items-center gap-2 px-4">
      <Icon name="search" size={18} color={C.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A8A29E"
        className="flex-1 py-3 text-base text-ink"
        style={{ outlineStyle: 'none' } as object}
        autoCorrect={false}
        returnKeyType="search"
      />
    </Glass>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <Glass radius={16} className="flex-row p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Text
            key={o.value}
            onPress={() => onChange(o.value)}
            role="tab"
            aria-selected={on}
            className={`flex-1 overflow-hidden rounded-xl py-2 text-center text-[13px] font-semibold ${on ? 'bg-white text-orange-700 shadow-sm' : 'text-stone-500'}`}>
            {o.label}
          </Text>
        );
      })}
    </Glass>
  );
}
