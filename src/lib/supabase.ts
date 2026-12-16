import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import SQLiteStorage from 'expo-sqlite/kv-store';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Supabase is optional: the app is fully usable offline and in demo mode without it.
 * `supabase` is null when the env vars are missing — always check before use.
 */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          // Web uses localStorage (default); native persists the session in SQLite kv-store.
          storage: Platform.OS === 'web' ? undefined : SQLiteStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export const isCloudEnabled = supabase !== null;
