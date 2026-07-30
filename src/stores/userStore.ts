import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORE_STORAGE_VERSION } from '../config/game';
import type { User } from '../domain/models';
import { createStorageName, yomyomStorage } from './persist';

export interface UserStore {
  profile: User | null;
  hasHydrated: boolean;
  setUser: (user: User) => void;
  updateProfile: (
    updates: Partial<Pick<User, 'displayName' | 'avatarUrl'>>,
  ) => void;
  clearUser: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useUserStore = create<UserStore>()(
  persist(
    (set) => ({
      profile: null,
      hasHydrated: false,
      setUser: (profile) => set({ profile }),
      updateProfile: (updates) =>
        set((state) => {
          if (!state.profile) {
            return state;
          }
          return {
            profile: {
              ...state.profile,
              ...updates,
              updatedAt: new Date().toISOString(),
            },
          };
        }),
      clearUser: () => set({ profile: null }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('user'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({ profile: state.profile }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const userStore = useUserStore;
