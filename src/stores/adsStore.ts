import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORE_STORAGE_VERSION } from '../config/game';
import type { ISODateKey } from '../domain/models';
import { createStorageName, yomyomStorage } from './persist';

export interface AdsStore {
  /** Geçiş reklamının en son gösterildiği gün (yerel takvim günü). */
  lastInterstitialDate: ISODateKey | null;
  hasHydrated: boolean;
  /** Aynı takvim gününde ikinci kez geçiş reklamı göstermeyi engeller. */
  canShowInterstitial: (today: ISODateKey) => boolean;
  markInterstitialShown: (today: ISODateKey) => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAdsStore = create<AdsStore>()(
  persist(
    (set, get) => ({
      lastInterstitialDate: null,
      hasHydrated: false,
      canShowInterstitial: (today) => get().lastInterstitialDate !== today,
      markInterstitialShown: (today) => set({ lastInterstitialDate: today }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('ads'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        lastInterstitialDate: state.lastInterstitialDate,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const adsStore = useAdsStore;
