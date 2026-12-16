import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useT } from '@/i18n';

const LOGO = require('../../assets/images/splash-icon.png');
const LOGO_SIZE = 150; // same as the native splash imageWidth, so the hand-off is seamless
const SHOW_MS = 2200;
const EXIT_MS = 420;

/**
 * Animated launch screen. It starts pixel-identical to the static native splash
 * (#F97316 + white logo), hides the native one, then plays: gradient bloom, logo bounce,
 * ripple rings, wordmark, tagline, loader — and zooms away into the app.
 */
export function AnimatedSplash() {
  const t = useT();
  const [done, setDone] = useState(false);

  const bloom = useSharedValue(0);
  const logo = useSharedValue(1);
  const lift = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    bloom.set(withTiming(1, { duration: 700 }));
    logo.set(withSequence(withTiming(0.88, { duration: 220 }), withSpring(1, { damping: 7, stiffness: 140 })));
    lift.set(withDelay(250, withSpring(1, { damping: 14, stiffness: 90 })));
    const leave = setTimeout(() => exit.set(withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.cubic) })), SHOW_MS);
    const finish = setTimeout(() => setDone(true), SHOW_MS + EXIT_MS);
    return () => {
      clearTimeout(leave);
      clearTimeout(finish);
    };
  }, [bloom, logo, lift, exit]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.get() }));
  const bloomStyle = useAnimatedStyle(() => ({ opacity: bloom.get() }));
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -56 * lift.get() }, { scale: logo.get() * (1 + exit.get() * 0.6) }],
  }));

  if (done) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, bloomStyle]}>
        <LinearGradient colors={['#FBBF24', '#F97316', '#E11D48']} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Blob size={320} top={-90} left={-110} color="rgba(255,255,255,0.16)" drift={18} />
        <Blob size={260} bottom={-60} right={-80} color="rgba(190,18,60,0.35)" drift={-22} />
        <Blob size={140} top={140} right={-30} color="rgba(255,255,255,0.12)" drift={12} />
      </Animated.View>

      <View style={styles.center}>
        <Animated.View style={[styles.logoWrap, logoStyle]}>
          <Ripple delay={300} />
          <Ripple delay={1000} />
          <View style={styles.halo} />
          <Image source={LOGO} style={{ width: LOGO_SIZE, height: LOGO_SIZE }} resizeMode="contain" />
        </Animated.View>

        <View style={styles.textBlock}>
          <Animated.View entering={FadeInDown.delay(450).duration(500)} style={styles.wordRow}>
            <Text style={styles.word}>DukaanSaathi</Text>
            <View style={styles.aiPill}>
              <Text style={styles.aiText}>AI</Text>
            </View>
          </Animated.View>
          <Animated.Text entering={FadeInDown.delay(650).duration(500)} style={styles.tagline}>
            {t.drawer.tagline}
          </Animated.Text>
          <Animated.View entering={FadeIn.delay(900).duration(400)} style={styles.dots}>
            <Dot i={0} />
            <Dot i={1} />
            <Dot i={2} />
          </Animated.View>
        </View>
      </View>

      <Animated.Text entering={FadeIn.delay(1000).duration(500)} style={styles.footer}>
        Voice · Parchi · Udhaar · Stock
      </Animated.Text>
    </Animated.View>
  );
}

function Ripple({ delay }: { delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false)));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - p.get()), transform: [{ scale: 0.7 + p.get() * 1.3 }] }));
  return <Animated.View style={[styles.ripple, style]} />;
}

function Dot({ i }: { i: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(i * 140, withRepeat(withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 320 })), -1, false)));
  }, [v, i]);
  const style = useAnimatedStyle(() => ({ opacity: 0.45 + v.get() * 0.55, transform: [{ translateY: -5 * v.get() }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

function Blob({ size, color, drift, ...pos }: { size: number; color: string; drift: number; top?: number; left?: number; right?: number; bottom?: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [v]);
  return <BlobView v={v} drift={drift} style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color, ...pos }} />;
}

function BlobView({ v, drift, style }: { v: SharedValue<number>; drift: number; style: object }) {
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: drift * v.get() }, { translateY: -drift * 0.6 * v.get() }] }));
  return <Animated.View style={[style, anim]} />;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#F97316', zIndex: 1000, elevation: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  logoWrap: { width: LOGO_SIZE, height: LOGO_SIZE, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: LOGO_SIZE * 1.25, height: LOGO_SIZE * 1.25, borderRadius: LOGO_SIZE, backgroundColor: 'rgba(255,255,255,0.14)' },
  ripple: { position: 'absolute', width: LOGO_SIZE * 1.25, height: LOGO_SIZE * 1.25, borderRadius: LOGO_SIZE, borderWidth: 2, borderColor: 'rgba(255,255,255,0.8)' },
  textBlock: { position: 'absolute', top: '50%', marginTop: 52, alignItems: 'center', gap: 6 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { color: 'white', fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  aiPill: { backgroundColor: 'white', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  aiText: { color: '#EA580C', fontSize: 18, fontWeight: '900' },
  tagline: { color: 'rgba(255,255,255,0.9)', fontSize: 15, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 8, marginTop: 18 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: 'white' },
  footer: { position: 'absolute', bottom: 48, alignSelf: 'center', color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600', letterSpacing: 1.5 },
});
