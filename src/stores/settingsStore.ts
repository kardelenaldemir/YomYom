import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  ACTIVITY_LEVEL_GOALS,
  CUSTOM_STEP_GOAL_MAX,
  CUSTOM_STEP_GOAL_MIN,
  DEFAULT_DAILY_STEP_GOAL,
  STORE_STORAGE_VERSION,
} from '../config/game';
import type {
  ActivityLevel,
  AppLanguage,
  AppTheme,
  DistanceUnit,
  UserSettings,
} from '../domain/models';
import type { MascotStageId } from '../domain/mascot';
import { toNonNegativeInteger } from '../domain/progression';
import { createStorageName, yomyomStorage } from './persist';

function systemTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function recommendedGoalForActivity(
  activityLevel: ActivityLevel,
): number {
  return ACTIVITY_LEVEL_GOALS[activityLevel];
}

export function normalizeCustomGoal(goal: number): number {
  return Math.min(
    CUSTOM_STEP_GOAL_MAX,
    Math.max(CUSTOM_STEP_GOAL_MIN, toNonNegativeInteger(goal)),
  );
}

export interface SettingsStore {
  userId: string | null;
  hasCompletedOnboarding: boolean;
  dailyGoal: number;
  activityLevel: ActivityLevel;
  language: AppLanguage;
  theme: AppTheme;
  distanceUnit: DistanceUnit;
  timeZone: string;
  heightCm?: number;
  weightKg?: number;
  yomyomTargetStage: MascotStageId;
  weeklyTargetDays: number;
  privacyConsentAt?: string;
  hasHydrated: boolean;
  setUserId: (userId: string | null) => void;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  setDailyGoal: (goal: number) => void;
  setActivityLevel: (
    level: ActivityLevel,
    applyRecommendedGoal?: boolean,
  ) => void;
  setLanguage: (language: AppLanguage) => void;
  setTheme: (theme: AppTheme) => void;
  setDistanceUnit: (unit: DistanceUnit) => void;
  setTimeZone: (timeZone: string) => void;
  setBodyMetrics: (heightCm?: number, weightKg?: number) => void;
  setYomYomTargetStage: (stage: MascotStageId) => void;
  setWeeklyTargetDays: (days: number) => void;
  acceptPrivacyPolicy: (acceptedAt?: string) => void;
  getSettings: () => UserSettings;
  reset: () => void;
  setHasHydrated: (value: boolean) => void;
}

const initialSettings = {
  userId: null,
  hasCompletedOnboarding: false,
  dailyGoal: DEFAULT_DAILY_STEP_GOAL,
  activityLevel: 'occasional' as ActivityLevel,
  language: 'tr' as AppLanguage,
  theme: 'system' as AppTheme,
  distanceUnit: 'kilometer' as DistanceUnit,
  timeZone: systemTimeZone(),
  heightCm: undefined,
  weightKg: undefined,
  yomyomTargetStage: 'fit' as MascotStageId,
  weeklyTargetDays: 5,
  privacyConsentAt: undefined,
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...initialSettings,
      hasHydrated: false,
      setUserId: (userId) =>
        set((state) => {
          if (state.userId === userId) return state;
          if (state.userId === null) return { userId };

          // Dil ve tema cihaz tercihidir. Sağlık/ilerleme ayarları ise yeni
          // hesaba taşınmamalıdır.
          return {
            ...initialSettings,
            userId,
            language: state.language,
            theme: state.theme,
            timeZone: systemTimeZone(),
          };
        }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      resetOnboarding: () => set({ hasCompletedOnboarding: false }),
      setDailyGoal: (dailyGoal) =>
        set({ dailyGoal: normalizeCustomGoal(dailyGoal) }),
      setActivityLevel: (activityLevel, applyRecommendedGoal = false) =>
        set({
          activityLevel,
          ...(applyRecommendedGoal
            ? { dailyGoal: recommendedGoalForActivity(activityLevel) }
            : {}),
        }),
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setDistanceUnit: (distanceUnit) => set({ distanceUnit }),
      setTimeZone: (timeZone) =>
        set({ timeZone: timeZone.trim() || systemTimeZone() }),
      setBodyMetrics: (heightCm, weightKg) =>
        set({
          heightCm:
            heightCm && heightCm > 0 ? Math.round(heightCm) : undefined,
          weightKg:
            weightKg && weightKg > 0
              ? Math.round(weightKg * 10) / 10
              : undefined,
        }),
      setYomYomTargetStage: (yomyomTargetStage) =>
        set({ yomyomTargetStage }),
      setWeeklyTargetDays: (days) =>
        set({
          weeklyTargetDays: Math.min(
            7,
            Math.max(3, Math.round(Number.isFinite(days) ? days : 5)),
          ),
        }),
      acceptPrivacyPolicy: (acceptedAt = new Date().toISOString()) =>
        set({ privacyConsentAt: acceptedAt }),
      getSettings: () => {
        const state = get();
        const now = new Date().toISOString();
        return {
          userId: state.userId ?? 'anonymous',
          dailyStepGoal: state.dailyGoal,
          activityLevel: state.activityLevel,
          language: state.language,
          theme: state.theme,
          distanceUnit: state.distanceUnit,
          timeZone: state.timeZone,
          hasCompletedOnboarding: state.hasCompletedOnboarding,
          heightCm: state.heightCm,
          weightKg: state.weightKg,
          privacyConsentAt: state.privacyConsentAt,
          createdAt: now,
          updatedAt: now,
        };
      },
      reset: () => set(initialSettings),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('settings'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        userId: state.userId,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        dailyGoal: state.dailyGoal,
        activityLevel: state.activityLevel,
        language: state.language,
        theme: state.theme,
        distanceUnit: state.distanceUnit,
        timeZone: state.timeZone,
        heightCm: state.heightCm,
        weightKg: state.weightKg,
        yomyomTargetStage: state.yomyomTargetStage,
        weeklyTargetDays: state.weeklyTargetDays,
        privacyConsentAt: state.privacyConsentAt,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const settingsStore = useSettingsStore;
