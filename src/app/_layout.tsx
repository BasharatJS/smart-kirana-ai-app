import '../global.css';

import { DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppDrawer } from '@/components/app-drawer';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/db/migrations';
import { C } from '@/theme/colors';

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: C.marigold, background: C.cream },
};

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
      <ThemeProvider value={theme}>
        <StatusBar style="dark" />
        <WebDeviceFrame>
          <View style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.cream } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="customer/[id]" options={{ animation: 'slide_from_right' }} />
            </Stack>
            <AppDrawer />
          </View>
        </WebDeviceFrame>
      </ThemeProvider>
    </SQLiteProvider>
  );
}

/**
 * On a desktop browser the app is shown as a phone-width column on a dark stage,
 * so portfolio visitors see it the way a shopkeeper would. Mobile browsers get full screen.
 */
function WebDeviceFrame({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 700) return <>{children}</>;

  return (
    <View style={styles.stage}>
      <LinearGradient colors={['#1C1917', '#431407', '#1E1B4B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.side}>
        <Text style={styles.brand}>DukaanSaathi AI</Text>
        <Text style={styles.tag}>Smart Kirana & Udhaar Khata — offline-first, AI-powered.</Text>
        <Text style={styles.small}>Expo SDK 58 · Expo Router · SQLite · Supabase · Gemini</Text>
      </View>
      <View style={styles.device}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 56, padding: 24 },
  side: { maxWidth: 320, gap: 12 },
  brand: { color: 'white', fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  tag: { color: '#FED7AA', fontSize: 17, lineHeight: 24 },
  small: { color: '#A8A29E', fontSize: 13, marginTop: 8 },
  device: {
    width: 420,
    height: '100%',
    maxHeight: 880,
    borderRadius: 40,
    overflow: 'hidden',
    borderWidth: 10,
    borderColor: '#0C0A09',
    backgroundColor: C.cream,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 20 },
  },
});
