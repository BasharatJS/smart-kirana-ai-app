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
interface AppState {
  uiLang: UiLang;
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
      dataVersion: 0,
      drawerOpen: false,
      setUiLang: (uiLang) => set({ uiLang }),
      bumpData: () => set((s) => ({ dataVersion: s.dataVersion + 1 })),
      setDrawer: (drawerOpen) => set({ drawerOpen }),
    }),
    {
      name: 'dukaansaathi-ui',
      storage: createJSONStorage(() => (Platform.OS === 'web' ? window.localStorage : SQLiteStorage)),
      partialize: (s) => ({ uiLang: s.uiLang }),
    }
  )
);
