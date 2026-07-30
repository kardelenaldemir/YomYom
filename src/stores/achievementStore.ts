import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { ACHIEVEMENTS, STORE_STORAGE_VERSION } from '../config/game';
import {
  evaluateAchievements as evaluateAchievementRecords,
} from '../domain/achievements';
import type {
  Achievement,
  AchievementMetrics,
  UserAchievement,
} from '../domain/models';
import { createStorageName, yomyomStorage } from './persist';
import { useCharacterStore } from './characterStore';
import { useInventoryStore } from './inventoryStore';
import { useRewardStore } from './rewardStore';

export interface AchievementStore {
  achievements: Achievement[];
  userAchievements: UserAchievement[];
  newlyUnlocked: UserAchievement[];
  hasHydrated: boolean;
  setAchievements: (achievements: readonly Achievement[]) => void;
  evaluateAchievements: (
    metrics: AchievementMetrics,
    userId?: string,
  ) => UserAchievement[];
  claimAchievement: (achievementId: string) => boolean;
  clearNewlyUnlocked: () => void;
  reset: () => void;
  setHasHydrated: (value: boolean) => void;
}

const initialAchievementState = {
  achievements: [...ACHIEVEMENTS] as Achievement[],
  userAchievements: [] as UserAchievement[],
  newlyUnlocked: [] as UserAchievement[],
};

export const useAchievementStore = create<AchievementStore>()(
  persist(
    (set, get) => ({
      ...initialAchievementState,
      hasHydrated: false,
      setAchievements: (achievements) =>
        set({ achievements: [...achievements] }),
      evaluateAchievements: (metrics, userId = 'anonymous') => {
        const state = get();
        const evaluation = evaluateAchievementRecords(
          userId,
          metrics,
          state.userAchievements,
          state.achievements,
        );
        const newIds = new Set(
          state.newlyUnlocked.map((record) => record.achievementId),
        );
        set({
          userAchievements: evaluation.records,
          newlyUnlocked: [
            ...state.newlyUnlocked,
            ...evaluation.newlyUnlocked.filter(
              (record) => !newIds.has(record.achievementId),
            ),
          ],
        });
        return evaluation.newlyUnlocked;
      },
      claimAchievement: (achievementId) => {
        const state = get();
        const definition = state.achievements.find(
          (achievement) => achievement.id === achievementId,
        );
        const record = state.userAchievements.find(
          (achievement) => achievement.achievementId === achievementId,
        );
        if (!definition || !record?.unlockedAt || record.claimedAt) {
          return false;
        }

        const reward = definition.reward;
        let granted = false;
        if (reward.type === 'broccoli') {
          useRewardStore
            .getState()
            .earnBroccoli(
              reward.amount,
              `achievement:${achievementId}`,
              `achievement:${record.userId}:${achievementId}`,
            );
          granted = true;
        } else if (reward.type === 'item') {
          granted = Boolean(
            useInventoryStore
              .getState()
              .addItem(reward.itemId, record.userId, 'achievement'),
          );
        } else {
          const item = useInventoryStore
            .getState()
            .addItem(reward.animationId, record.userId, 'achievement');
          useCharacterStore
            .getState()
            .unlockAnimation(reward.animationId);
          granted = Boolean(item);
        }

        if (!granted) {
          return false;
        }
        const claimedAt = new Date().toISOString();
        set({
          userAchievements: state.userAchievements.map((achievement) =>
            achievement.achievementId === achievementId
              ? { ...achievement, claimedAt }
              : achievement,
          ),
        });
        return true;
      },
      clearNewlyUnlocked: () => set({ newlyUnlocked: [] }),
      reset: () => set(initialAchievementState),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('achievements'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        achievements: state.achievements,
        userAchievements: state.userAchievements,
        newlyUnlocked: state.newlyUnlocked,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const achievementStore = useAchievementStore;
