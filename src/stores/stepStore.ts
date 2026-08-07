import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  DEFAULT_DAILY_STEP_GOAL,
  STORE_STORAGE_VERSION,
} from '../config/game';
import { toDateKey, startOfDeviceDay } from '../domain/date';
import {
  advanceMascotProgress,
  createInitialMascotProgress,
  mascotStageForRecentActivity,
  normalizeMascotProgress,
  type MascotProgress,
} from '../domain/mascot';
import type {
  AchievementMetrics,
  DailyStepRecord,
  ISODateKey,
  StepDataProvider,
  StepPermissionStatus,
  StepReadResult,
  StepSensorStatus,
  StepSource,
  StepStreak,
} from '../domain/models';
import { calculateWalkingStatistics } from '../domain/statistics';
import {
  applyCumulativeStepReading,
  createEmptyDailyStepRecord,
  mergeDailyStepRecords,
  withDailyStepGoal,
} from '../domain/steps';
import { calculateStepStreak } from '../domain/streaks';
import { createStorageName, yomyomStorage } from './persist';
import { useAchievementStore } from './achievementStore';

export interface HistoricalStepReadResult extends StepReadResult {
  date: ISODateKey;
}

export type StepStoreDataProvider = Omit<StepDataProvider, 'readHistory'> & {
  readHistory?: (
    startDate: ISODateKey,
    endDate: ISODateKey,
  ) => Promise<HistoricalStepReadResult[]>;
};

let configuredStepProvider: StepStoreDataProvider | null = null;

export function setStepDataProvider(
  provider: StepStoreDataProvider | null,
): void {
  configuredStepProvider = provider;
}

export interface StepSyncOutcome {
  record: DailyStepRecord;
  streak: StepStreak;
}

function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function initialStreak(userId: string): StepStreak {
  return {
    userId,
    currentDaily: 0,
    longestDaily: 0,
    currentWeekly: 0,
    longestWeekly: 0,
    lastCompletedGoalDate: null,
    qualifyingDates: [],
    updatedAt: new Date().toISOString(),
  };
}

function between(
  value: string,
  start: ISODateKey,
  end: ISODateKey,
): boolean {
  return value >= start && value <= end;
}

export interface StepStore {
  userId: string;
  today: DailyStepRecord;
  history: DailyStepRecord[];
  permissionStatus: StepPermissionStatus;
  sensorStatus: StepSensorStatus;
  source: StepSource;
  isSyncing: boolean;
  syncError: string | null;
  lastSyncAt: string | null;
  streak: StepStreak;
  mascotProgress: MascotProgress;
  morningWalkDates: ISODateKey[];
  eveningWalkDates: ISODateKey[];
  timeZone: string;
  hasHydrated: boolean;
  setUserId: (userId: string) => void;
  setDataProvider: (provider: StepStoreDataProvider | null) => void;
  setTimeZone: (zone: string) => void;
  checkStepPermission: () => Promise<StepPermissionStatus>;
  requestStepPermission: () => Promise<StepPermissionStatus>;
  readDailySteps: (date?: ISODateKey) => Promise<DailyStepRecord | null>;
  syncToday: () => Promise<StepSyncOutcome | null>;
  synchronizeSteps: (
    reading: StepReadResult,
    syncedAt?: string,
  ) => StepSyncOutcome;
  hydrateForNewDay: (now?: Date) => DailyStepRecord;
  evaluateMascotProgress: (date?: ISODateKey) => MascotProgress;
  setDailyGoal: (goal: number) => void;
  getHistoricalSteps: (
    startDate: ISODateKey,
    endDate: ISODateKey,
  ) => Promise<DailyStepRecord[]>;
  clearSyncError: () => void;
  reset: (userId?: string, goal?: number) => void;
  setHasHydrated: (value: boolean) => void;
}

function mergeStepStoreState(
  persistedState: unknown,
  currentState: StepStore,
): StepStore {
  const persisted =
    persistedState && typeof persistedState === 'object'
      ? (persistedState as Partial<StepStore>)
      : {};
  const restored = { ...currentState, ...persisted };
  const hasPersistedMascotProgress = Object.prototype.hasOwnProperty.call(
    persisted,
    'mascotProgress',
  );
  const currentDate = restored.today?.date ?? toDateKey();
  const migratedStage = mascotStageForRecentActivity(
    Array.isArray(restored.history) ? restored.history : [],
    currentDate,
  );

  return {
    ...restored,
    mascotProgress: hasPersistedMascotProgress
      ? normalizeMascotProgress(persisted.mascotProgress)
      : {
          currentStageId: migratedStage.id,
          bestStageId: migratedStage.id,
          lastEvaluatedDate: currentDate,
        },
  };
}

const initialUserId = 'anonymous';
const initialDate = toDateKey();

export const useStepStore = create<StepStore>()(
  persist(
    (set, get) => ({
      userId: initialUserId,
      today: createEmptyDailyStepRecord(
        initialUserId,
        initialDate,
        DEFAULT_DAILY_STEP_GOAL,
      ),
      history: [],
      permissionStatus: 'undetermined',
      sensorStatus: 'unknown',
      source: 'unknown',
      isSyncing: false,
      syncError: null,
      lastSyncAt: null,
      streak: initialStreak(initialUserId),
      mascotProgress: createInitialMascotProgress(),
      morningWalkDates: [],
      eveningWalkDates: [],
      timeZone: timeZone(),
      hasHydrated: false,
      setUserId: (userId) => {
        const state = get();
        if (state.userId === userId) {
          return;
        }
        const date = toDateKey(new Date(), state.timeZone);
        set({
          userId,
          today: createEmptyDailyStepRecord(
            userId,
            date,
            state.today.goal,
          ),
          history: [],
          streak: initialStreak(userId),
          mascotProgress: createInitialMascotProgress(),
          morningWalkDates: [],
          eveningWalkDates: [],
          lastSyncAt: null,
          syncError: null,
        });
        useAchievementStore.getState().reset();
      },
      setDataProvider: (provider) => {
        setStepDataProvider(provider);
        set({
          source: provider?.source ?? 'unknown',
          sensorStatus: provider ? 'unknown' : 'unavailable',
        });
      },
      setTimeZone: (zone) => set({ timeZone: zone.trim() || timeZone() }),
      checkStepPermission: async () => {
        const provider = configuredStepProvider;
        if (!provider) {
          set({
            permissionStatus: 'unavailable',
            sensorStatus: 'unavailable',
          });
          return 'unavailable';
        }

        try {
          const available = await provider.isAvailable();
          if (!available) {
            set({
              permissionStatus: 'unavailable',
              sensorStatus: 'unavailable',
            });
            return 'unavailable';
          }
          const permissionStatus = await provider.getPermissionStatus();
          set({
            permissionStatus,
            sensorStatus: 'available',
            source: provider.source,
          });
          return permissionStatus;
        } catch (error) {
          const syncError =
            error instanceof Error
              ? error.message
              : 'Adım izni kontrol edilemedi.';
          set({ sensorStatus: 'error', syncError });
          return get().permissionStatus;
        }
      },
      requestStepPermission: async () => {
        const provider = configuredStepProvider;
        if (!provider) {
          set({
            permissionStatus: 'unavailable',
            sensorStatus: 'unavailable',
          });
          return 'unavailable';
        }

        try {
          const available = await provider.isAvailable();
          if (!available) {
            set({
              permissionStatus: 'unavailable',
              sensorStatus: 'unavailable',
            });
            return 'unavailable';
          }
          const permissionStatus = await provider.requestPermission();
          set({
            permissionStatus,
            sensorStatus: 'available',
            source: provider.source,
            syncError: null,
          });
          return permissionStatus;
        } catch (error) {
          const syncError =
            error instanceof Error
              ? error.message
              : 'Adım izni istenemedi.';
          set({ sensorStatus: 'error', syncError });
          return get().permissionStatus;
        }
      },
      readDailySteps: async (date) => {
        const state = get();
        const requestedDate =
          date ?? toDateKey(new Date(), state.timeZone);
        const todayDate = toDateKey(new Date(), state.timeZone);
        if (requestedDate === todayDate) {
          const outcome = await get().syncToday();
          return outcome?.record ?? get().today;
        }
        const records = await get().getHistoricalSteps(
          requestedDate,
          requestedDate,
        );
        return records[0] ?? null;
      },
      syncToday: async () => {
        if (get().isSyncing) {
          return null;
        }
        get().hydrateForNewDay();
        const provider = configuredStepProvider;
        if (!provider) {
          set({
            permissionStatus: 'unavailable',
            sensorStatus: 'unavailable',
            syncError: 'Bu cihaz için adım sağlayıcısı yapılandırılmadı.',
          });
          return null;
        }

        set({ isSyncing: true, syncError: null });
        try {
          const available = await provider.isAvailable();
          if (!available) {
            set({
              sensorStatus: 'unavailable',
              permissionStatus: 'unavailable',
              isSyncing: false,
            });
            return null;
          }

          const permissionStatus = await provider.getPermissionStatus();
          set({
            permissionStatus,
            sensorStatus: 'available',
            source: provider.source,
          });
          if (permissionStatus !== 'granted') {
            set({ isSyncing: false });
            return null;
          }

          const now = new Date();
          const reading = await provider.readSteps({
            start: startOfDeviceDay(now),
            end: now,
            date: get().today.date,
          });
          const outcome = get().synchronizeSteps(
            { ...reading, source: reading.source ?? provider.source },
            now.toISOString(),
          );
          set({ isSyncing: false });
          return outcome;
        } catch (error) {
          const syncError =
            error instanceof Error
              ? error.message
              : 'Adım verisi senkronize edilemedi.';
          set({ isSyncing: false, sensorStatus: 'error', syncError });
          return null;
        }
      },
      synchronizeSteps: (reading, syncedAt = new Date().toISOString()) => {
        const state = get();
        const applied = applyCumulativeStepReading({
          current: state.today,
          reading,
          syncedAt,
        });
        const record = applied.record;
        const finalizedRecords = mergeDailyStepRecords(state.history, [record]);
        const streak = calculateStepStreak(
          state.userId,
          finalizedRecords,
          record.date,
          syncedAt,
        );

        const observedHour = new Date(syncedAt).getHours();
        const addedSteps =
          record.stepCount - applied.syncRecord.previousStepCount;
        const morningWalkDates = new Set(state.morningWalkDates);
        const eveningWalkDates = new Set(state.eveningWalkDates);
        if (addedSteps > 0 && observedHour >= 5 && observedHour < 12) {
          morningWalkDates.add(record.date);
        }
        if (addedSteps > 0 && observedHour >= 18 && observedHour < 24) {
          eveningWalkDates.add(record.date);
        }

        set({
          today: record,
          history: finalizedRecords.filter(
            (item) => item.date !== record.date,
          ),
          source: record.source,
          lastSyncAt: syncedAt,
          syncError: null,
          streak,
          morningWalkDates: [...morningWalkDates],
          eveningWalkDates: [...eveningWalkDates],
        });

        const statistics = calculateWalkingStatistics(finalizedRecords);
        const metrics: AchievementMetrics = {
          dailySteps: record.stepCount,
          completedGoals: statistics.completedGoalCount,
          dailyStreak: streak.longestDaily,
          totalSteps: statistics.totalSteps,
          morningWalks: morningWalkDates.size,
          eveningWalks: eveningWalkDates.size,
          completeWeeks: statistics.completeWeekCount,
        };
        useAchievementStore
          .getState()
          .evaluateAchievements(metrics, state.userId);

        return {
          record,
          streak,
        };
      },
      hydrateForNewDay: (now = new Date()) => {
        const state = get();
        const date = toDateKey(now, state.timeZone);
        if (date === state.today.date) {
          get().evaluateMascotProgress(date);
          return state.today;
        }

        const existing = state.history.find((record) => record.date === date);
        const archived = mergeDailyStepRecords(
          state.history.filter((record) => record.date !== date),
          [state.today],
        );
        const today =
          existing ??
          createEmptyDailyStepRecord(
            state.userId,
            date,
            state.today.goal,
            now.toISOString(),
          );
        const history = archived.filter(
          (record) => record.date !== today.date,
        );
        const streak = calculateStepStreak(
          state.userId,
          [...history, today],
          date,
          now.toISOString(),
        );
        const mascotProgress = advanceMascotProgress(
          history,
          date,
          state.mascotProgress,
        );
        set({ today, history, streak, mascotProgress });
        return today;
      },
      evaluateMascotProgress: (date) => {
        const state = get();
        const currentDate =
          date ?? toDateKey(new Date(), state.timeZone);
        const mascotProgress = advanceMascotProgress(
          state.history,
          currentDate,
          state.mascotProgress,
        );
        if (
          mascotProgress.currentStageId !==
            state.mascotProgress.currentStageId ||
          mascotProgress.bestStageId !== state.mascotProgress.bestStageId ||
          mascotProgress.lastEvaluatedDate !==
            state.mascotProgress.lastEvaluatedDate
        ) {
          set({ mascotProgress });
        }
        return mascotProgress;
      },
      setDailyGoal: (goal) =>
        set((state) => ({
          today: withDailyStepGoal(state.today, goal),
        })),
      getHistoricalSteps: async (startDate, endDate) => {
        const state = get();
        const requestedUserId = state.userId;
        const localRecords = [...state.history, state.today].filter(
          (record) => between(record.date, startDate, endDate),
        );
        const provider = configuredStepProvider;
        if (
          !provider?.readHistory ||
          state.permissionStatus !== 'granted'
        ) {
          return localRecords.sort((left, right) =>
            left.date.localeCompare(right.date),
          );
        }

        try {
          const readings = await provider.readHistory(startDate, endDate);
          const now = new Date().toISOString();
          const latest = get();
          if (latest.userId !== requestedUserId) {
            return [...latest.history, latest.today]
              .filter((record) => between(record.date, startDate, endDate))
              .sort((left, right) => left.date.localeCompare(right.date));
          }
          const existingRecords = [...latest.history, latest.today];
          const imported = readings.map((reading) => {
            const current =
              existingRecords.find(
                (record) => record.date === reading.date,
              ) ??
              createEmptyDailyStepRecord(
                latest.userId,
                reading.date,
                latest.today.goal,
                now,
              );
            return applyCumulativeStepReading({
              current,
              reading,
              syncedAt: now,
            }).record;
          });
          const merged = mergeDailyStepRecords(
            existingRecords,
            imported,
          );
          const currentDate = latest.today.date;
          const today =
            merged.find((record) => record.date === currentDate) ??
            latest.today;
          const history = merged.filter(
            (record) => record.date !== currentDate,
          );
          const streak = calculateStepStreak(
            latest.userId,
            merged,
            currentDate,
            now,
          );
          const mascotProgress = advanceMascotProgress(
            history,
            currentDate,
            latest.mascotProgress,
          );
          set({
            today,
            history,
            streak,
            mascotProgress,
            syncError: null,
          });
          return merged
            .filter((record) =>
              between(record.date, startDate, endDate),
            )
            .sort((left, right) => left.date.localeCompare(right.date));
        } catch (error) {
          const syncError =
            error instanceof Error
              ? error.message
              : 'Geçmiş adımlar okunamadı.';
          set({ syncError });
          return localRecords;
        }
      },
      clearSyncError: () => set({ syncError: null }),
      reset: (
        userId = 'anonymous',
        goal = DEFAULT_DAILY_STEP_GOAL,
      ) => {
        const date = toDateKey(new Date(), get().timeZone);
        set({
          userId,
          today: createEmptyDailyStepRecord(userId, date, goal),
          history: [],
          permissionStatus: 'undetermined',
          sensorStatus: 'unknown',
          source: 'unknown',
          isSyncing: false,
          syncError: null,
          lastSyncAt: null,
          streak: initialStreak(userId),
          mascotProgress: createInitialMascotProgress(),
          morningWalkDates: [],
          eveningWalkDates: [],
        });
      },
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('steps'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        userId: state.userId,
        today: state.today,
        history: state.history,
        permissionStatus: state.permissionStatus,
        sensorStatus: state.sensorStatus,
        source: state.source,
        lastSyncAt: state.lastSyncAt,
        streak: state.streak,
        mascotProgress: state.mascotProgress,
        morningWalkDates: state.morningWalkDates,
        eveningWalkDates: state.eveningWalkDates,
        timeZone: state.timeZone,
      }),
      merge: mergeStepStoreState,
      onRehydrateStorage: () => (state) => {
        state?.evaluateMascotProgress();
        state?.setHasHydrated(true);
      },
    },
  ),
);

export const stepStore = useStepStore;
