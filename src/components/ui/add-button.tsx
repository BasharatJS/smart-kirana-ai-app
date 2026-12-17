import { LinearGradient } from 'expo-linear-gradient';

import { Icon } from './icon';
import { Press } from './press';

/** Round "+" button for screen headers (add customer, add product). */
export function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} aria-label={label} role="button">
      <LinearGradient colors={['#FB923C', '#EA580C']} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="plus" size={22} color="white" />
      </LinearGradient>
    </Press>
  );
}
