import SQLiteStorage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { UiLang } from '@/i18n/strings';

/**
 * UI/session state only. Business data (customers, bills, stock) lives in SQLite —
 * screens read it with queries, and bump `dataVersion` after writes to refresh.
 * `uiLang` is persisted (SQLite kv-store on device, localStorage on web) so the app reopens in the chosen language.
 */
/** DPDP-style consent for sending voice/photos to Gemini: null until the user chooses. */
export type AiConsent = 'yes' | 'no' | null;

interface AppState {
  uiLang: UiLang;
  aiConsent: AiConsent;
  setAiConsent: (c: AiConsent) => void;
  dataVersion: number;
  drawerOpen: boolean;
  setUiLang: (lang: UiLang) => void;
  bumpData: () => void;
  setDrawer: (open: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      uiLang: 'en',
      aiConsent: null,
      setAiConsent: (aiConsent) => set({ aiConsent }),
      dataVersion: 0,
      drawerOpen: false,
      setUiLang: (uiLang) => set({ uiLang }),
      bumpData: () => set((s) => ({ dataVersion: s.dataVersion + 1 })),
      setDrawer: (drawerOpen) => set({ drawerOpen }),
    }),
    {
      name: 'dukaansaathi-ui',
      storage: createJSONStorage(() => (Platform.OS === 'web' ? window.localStorage : SQLiteStorage)),
      partialize: (s) => ({ uiLang: s.uiLang, aiConsent: s.aiConsent }),
    }
  )
);
