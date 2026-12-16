import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** Real Liquid Glass only exists on iOS 26+. Everything else gets a frosted fallback. */
export const HAS_LIQUID_GLASS =
  Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

interface GlassProps {
  children?: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  /** iOS 26: glass reacts to touch (shimmer / scale) */
  interactive?: boolean;
  /** tints the glass, e.g. brand color for a primary button */
  tint?: string;
  variant?: 'regular' | 'clear';
}

/**
 * Glass surface:
 * - iOS 26+      → native Liquid Glass (expo-glass-effect)
 * - iOS < 26     → UIVisualEffect blur (expo-blur)
 * - web          → CSS backdrop-filter frosted glass
 * - Android      → milky frosted card. No `elevation`: on a translucent view Android draws the
 *                  shadow *through* the surface, which shows up as a grey inner box.
 */
export function Glass({ children, className, style, radius = 24, interactive, tint, variant = 'regular' }: GlassProps) {
  const shape = { borderRadius: radius, overflow: 'hidden' as const };

  if (HAS_LIQUID_GLASS) {
    return (
      <GlassView glassEffectStyle={variant} isInteractive={interactive} tintColor={tint} style={[shape, style]}>
        <View className={className}>{children}</View>
      </GlassView>
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <BlurView intensity={variant === 'clear' ? 25 : 55} tint="systemChromeMaterialLight" style={[shape, styles.border, style]}>
        {tint ? <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.18 }]} /> : null}
        <View className={className}>{children}</View>
      </BlurView>
    );
  }

  return (
    <View
      style={[shape, styles.border, styles.frost, tint ? { backgroundColor: hexA(tint, 0.22) } : null, style]}
      className={`${Platform.OS === 'web' ? 'backdrop-blur-2xl backdrop-saturate-150' : ''} ${className ?? ''}`}>
      {children}
    </View>
  );
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

const styles = StyleSheet.create({
  border: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.75)',
  },
  frost: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.78)',
    ...(Platform.OS === 'web'
      ? { shadowColor: '#7C2D12', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }
      : null),
  },
});
