import { create } from 'zustand';

import type { Lang } from '@/db/types';

/**
 * UI/session state only. Business data (customers, bills, stock) lives in SQLite —
 * screens read it with queries, and bump `dataVersion` after writes to refresh.
 */
interface AppState {
  language: Lang;
  dataVersion: number;
  setLanguage: (lang: Lang) => void;
  bumpData: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  language: 'hinglish',
  dataVersion: 0,
  setLanguage: (language) => set({ language }),
  bumpData: () => set((s) => ({ dataVersion: s.dataVersion + 1 })),
}));
