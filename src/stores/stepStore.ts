import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
  DEFAULT_DAILY_STEP_GOAL,
  STORE_STORAGE_VERSION,
} from '../config/game';
import { toDateKey, startOfDeviceDay } from '../domain/date';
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
  StepSyncRecord,
} from '../domain/models';
import {
  calculateFitnessAward,
  calculateRewardableSteps,
  getCharacterAnimationForProgress,
} from '../domain/progression';
import {
  calculateStepRewards,
  calculateStreakRewardTransactions,
} from '../domain/rewards';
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
import { useCharacterStore } from './characterStore';
import { useRewardStore } from './rewardStore';

export interface HistoricalStepReadResult extends StepReadResult {
  date: ISODateKey;
}

export type StepStoreDataProvider = Omit<StepDataProvider, 'readHistory'> & {
  readHistory?: (
    startDate: ISODateKey,
    endDate: ISODateKey,
  ) => Promise<HistoricalStepReadResult[]>;
};

export type OfflineStepSyncHandler = (
  records: readonly StepSyncRecord[],
) => Promise<readonly string[] | void>;

let configuredStepProvider: StepStoreDataProvider | null = null;
let configuredOfflineSyncHandler: OfflineStepSyncHandler | null = null;

export function setStepDataProvider(
  provider: StepStoreDataProvider | null,
): void {
  configuredStepProvider = provider;
}

export function setOfflineStepSyncHandler(
  handler: OfflineStepSyncHandler | null,
): void {
  configuredOfflineSyncHandler = handler;
}

export interface StepSyncOutcome {
  record: DailyStepRecord;
  broccoliAwarded: number;
  fitnessPointsAwarded: number;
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
  syncRecords: StepSyncRecord[];
  pendingSyncRecords: StepSyncRecord[];
  streak: StepStreak;
  fitnessRewardedSteps: Record<ISODateKey, number>;
  fitnessBonusKeys: string[];
  morningWalkDates: ISODateKey[];
  eveningWalkDates: ISODateKey[];
  timeZone: string;
  hasHydrated: boolean;
  setUserId: (userId: string) => void;
  setDataProvider: (provider: StepStoreDataProvider | null) => void;
  setOfflineSyncHandler: (
    handler: OfflineStepSyncHandler | null,
  ) => void;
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
  setDailyGoal: (goal: number) => void;
  getUnrewardedSteps: () => number;
  getHistoricalSteps: (
    startDate: ISODateKey,
    endDate: ISODateKey,
  ) => Promise<DailyStepRecord[]>;
  queueOfflineSync: (record: StepSyncRecord) => void;
  syncOfflineData: () => Promise<number>;
  clearSyncError: () => void;
  reset: (userId?: string, goal?: number) => void;
  setHasHydrated: (value: boolean) => void;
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
      syncRecords: [],
      pendingSyncRecords: [],
      streak: initialStreak(initialUserId),
      fitnessRewardedSteps: {},
      fitnessBonusKeys: [],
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
          syncRecords: [],
          pendingSyncRecords: [],
          streak: initialStreak(userId),
          fitnessRewardedSteps: {},
          fitnessBonusKeys: [],
          morningWalkDates: [],
          eveningWalkDates: [],
          lastSyncAt: null,
          syncError: null,
        });
      },
      setDataProvider: (provider) => {
        setStepDataProvider(provider);
        set({
          source: provider?.source ?? 'unknown',
          sensorStatus: provider ? 'unknown' : 'unavailable',
        });
      },
      setOfflineSyncHandler: (handler) =>
        setOfflineStepSyncHandler(handler),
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
        const rewardState = useRewardStore.getState();
        const stepRewards = calculateStepRewards({
          userId: state.userId,
          date: state.today.date,
          stepCount: applied.record.stepCount,
          goal: applied.record.goal,
          rewardedSteps: applied.record.rewardedSteps,
          existingTransactions: rewardState.transactions,
          processedAt: syncedAt,
        });

        const preliminary = {
          ...applied.record,
          rewardedSteps: stepRewards.rewardedSteps,
        };
        const records = mergeDailyStepRecords(state.history, [preliminary]);
        const streak = calculateStepStreak(
          state.userId,
          records,
          preliminary.date,
          syncedAt,
        );
        const streakRewards = calculateStreakRewardTransactions(
          state.userId,
          streak,
          rewardState.transactions,
          syncedAt,
        );
        const broccoliAwarded = rewardState.grantTransactions([
          ...stepRewards.transactions,
          ...streakRewards,
        ]);
        const dayBroccoli = useRewardStore
          .getState()
          .getEarnedForDate(preliminary.date);
        const record: DailyStepRecord = {
          ...preliminary,
          broccoliEarned: dayBroccoli,
        };
        const finalizedRecords = mergeDailyStepRecords(state.history, [
          record,
        ]);

        const currentStreakStartIndex =
          streak.qualifyingDates.length - streak.currentDaily;
        const sevenDayDate =
          streak.currentDaily >= 7
            ? streak.qualifyingDates[currentStreakStartIndex + 6]
            : undefined;
        const goalBonusKey = `fitness-goal:${record.date}`;
        const streakBonusKey = sevenDayDate
          ? `fitness-streak7:${sevenDayDate}`
          : '';
        const fitnessAward = calculateFitnessAward({
          stepCount: record.stepCount,
          previouslyRewardedSteps:
            state.fitnessRewardedSteps[record.date] ?? 0,
          isGoalCompleted: record.stepCount >= record.goal,
          goalCompletionBonusAlreadyAwarded:
            state.fitnessBonusKeys.includes(goalBonusKey),
          reachedSevenDayStreak: Boolean(sevenDayDate),
          sevenDayStreakBonusAlreadyAwarded:
            !streakBonusKey ||
            state.fitnessBonusKeys.includes(streakBonusKey),
        });
        if (fitnessAward.points > 0) {
          useCharacterStore
            .getState()
            .addFitnessPoints(fitnessAward.points);
        }

        const bonusKeys = new Set(state.fitnessBonusKeys);
        if (fitnessAward.goalBonusPoints > 0) {
          bonusKeys.add(goalBonusKey);
        }
        if (fitnessAward.streakBonusPoints > 0 && streakBonusKey) {
          bonusKeys.add(streakBonusKey);
        }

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

        const pendingRecord: StepSyncRecord = {
          ...applied.syncRecord,
          status: 'pending',
          syncedAt: undefined,
        };
        const existingSync = state.syncRecords.find(
          (item) =>
            item.idempotencyKey === pendingRecord.idempotencyKey,
        );
        const syncRecords = existingSync
          ? state.syncRecords
          : [...state.syncRecords, pendingRecord];
        const pendingSyncRecords = existingSync
          ? state.pendingSyncRecords.map((item) =>
              item.idempotencyKey === pendingRecord.idempotencyKey &&
              item.status === 'failed'
                ? { ...pendingRecord }
                : item,
            )
          : [...state.pendingSyncRecords, pendingRecord];

        set({
          today: record,
          history: finalizedRecords.filter(
            (item) => item.date !== record.date,
          ),
          source: record.source,
          lastSyncAt: syncedAt,
          syncError: null,
          syncRecords,
          pendingSyncRecords,
          streak,
          fitnessRewardedSteps: {
            ...state.fitnessRewardedSteps,
            [record.date]: fitnessAward.rewardedThroughSteps,
          },
          fitnessBonusKeys: [...bonusKeys],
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
        useCharacterStore
          .getState()
          .setAnimation(
            getCharacterAnimationForProgress(record.stepCount, record.goal),
          );

        return {
          record,
          broccoliAwarded,
          fitnessPointsAwarded: fitnessAward.points,
          streak,
        };
      },
      hydrateForNewDay: (now = new Date()) => {
        const state = get();
        const date = toDateKey(now, state.timeZone);
        if (date === state.today.date) {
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
        set({ today, history, streak });
        useCharacterStore
          .getState()
          .processClosedDays(history, date, now.toISOString());
        return today;
      },
      setDailyGoal: (goal) =>
        set((state) => ({
          today: withDailyStepGoal(state.today, goal),
        })),
      getUnrewardedSteps: () => {
        const { today } = get();
        return calculateRewardableSteps(
          today.stepCount,
          today.rewardedSteps,
        );
      },
      getHistoricalSteps: async (startDate, endDate) => {
        const state = get();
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
          const imported = readings.map((reading) => {
            const current =
              [...state.history, state.today].find(
                (record) => record.date === reading.date,
              ) ??
              createEmptyDailyStepRecord(
                state.userId,
                reading.date,
                state.today.goal,
                now,
              );
            return applyCumulativeStepReading({
              current,
              reading,
              syncedAt: now,
            }).record;
          });
          const merged = mergeDailyStepRecords(
            [...state.history, state.today],
            imported,
          );
          const currentDate = state.today.date;
          const today =
            merged.find((record) => record.date === currentDate) ??
            state.today;
          const history = merged.filter(
            (record) => record.date !== currentDate,
          );
          const streak = calculateStepStreak(
            state.userId,
            merged,
            currentDate,
            now,
          );
          set({ today, history, streak });
          useCharacterStore
            .getState()
            .processClosedDays(merged, currentDate, now);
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
      queueOfflineSync: (record) =>
        set((state) => {
          if (
            state.pendingSyncRecords.some(
              (item) => item.idempotencyKey === record.idempotencyKey,
            )
          ) {
            return state;
          }
          const pending = { ...record, status: 'pending' as const };
          return {
            syncRecords: [...state.syncRecords, pending],
            pendingSyncRecords: [...state.pendingSyncRecords, pending],
          };
        }),
      syncOfflineData: async () => {
        const state = get();
        if (
          !configuredOfflineSyncHandler ||
          state.pendingSyncRecords.length === 0
        ) {
          return 0;
        }
        try {
          const result = await configuredOfflineSyncHandler(
            state.pendingSyncRecords,
          );
          const successfulIds = new Set(
            result ?? state.pendingSyncRecords.map((record) => record.id),
          );
          const syncedAt = new Date().toISOString();
          const count = state.pendingSyncRecords.filter((record) =>
            successfulIds.has(record.id),
          ).length;
          set({
            syncRecords: state.syncRecords.map((record) =>
              successfulIds.has(record.id)
                ? { ...record, status: 'synced', syncedAt }
                : record,
            ),
            pendingSyncRecords: state.pendingSyncRecords.filter(
              (record) => !successfulIds.has(record.id),
            ),
            syncError: null,
          });
          return count;
        } catch (error) {
          const syncError =
            error instanceof Error
              ? error.message
              : 'Offline adımlar gönderilemedi.';
          set({
            pendingSyncRecords: state.pendingSyncRecords.map((record) => ({
              ...record,
              status: 'failed',
              errorMessage: syncError,
            })),
            syncError,
          });
          return 0;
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
          syncRecords: [],
          pendingSyncRecords: [],
          streak: initialStreak(userId),
          fitnessRewardedSteps: {},
          fitnessBonusKeys: [],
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
        syncRecords: state.syncRecords,
        pendingSyncRecords: state.pendingSyncRecords,
        streak: state.streak,
        fitnessRewardedSteps: state.fitnessRewardedSteps,
        fitnessBonusKeys: state.fitnessBonusKeys,
        morningWalkDates: state.morningWalkDates,
        eveningWalkDates: state.eveningWalkDates,
        timeZone: state.timeZone,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const stepStore = useStepStore;
