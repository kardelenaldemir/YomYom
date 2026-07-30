import {
  DEFAULT_DAILY_STEP_GOAL,
  DEFAULT_STRIDE_LENGTH_METERS,
  DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE,
} from '../config/game';
import { toDateKey } from './date';
import {
  calculateGoalProgress,
  estimateActiveMinutes,
  estimateDistanceKilometers,
  normalizeStepGoal,
  toNonNegativeInteger,
} from './progression';
import type {
  DailyStepRecord,
  ISODateKey,
  StepReadResult,
  StepSource,
  StepSyncRecord,
} from './models';

export interface ApplyStepReadingInput {
  current: DailyStepRecord;
  reading: StepReadResult;
  syncedAt?: string;
  sourceRecordId?: string;
}

export interface ApplyStepReadingResult {
  record: DailyStepRecord;
  syncRecord: StepSyncRecord;
  didChange: boolean;
}

export function createEmptyDailyStepRecord(
  userId: string,
  date: ISODateKey = toDateKey(),
  goal: number = DEFAULT_DAILY_STEP_GOAL,
  now: string = new Date().toISOString(),
): DailyStepRecord {
  return {
    id: `daily-step:${userId}:${date}`,
    userId,
    date,
    stepCount: 0,
    goal: normalizeStepGoal(goal),
    goalPercentage: 0,
    rewardedSteps: 0,
    broccoliEarned: 0,
    distance: 0,
    activeMinutes: 0,
    source: 'unknown',
    lastSyncedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function withDailyStepGoal(
  record: DailyStepRecord,
  goal: number,
  updatedAt: string = new Date().toISOString(),
): DailyStepRecord {
  const safeGoal = normalizeStepGoal(goal);
  return {
    ...record,
    goal: safeGoal,
    goalPercentage: calculateGoalProgress(record.stepCount, safeGoal).percentage,
    updatedAt,
  };
}

/**
 * A provider reading is a cumulative day total. We accept it monotonically so
 * device restarts, stale background responses, or duplicate syncs can never
 * subtract already processed steps or produce a second reward for the same
 * range.
 */
export function applyCumulativeStepReading(
  input: ApplyStepReadingInput,
): ApplyStepReadingResult {
  const syncedAt = input.syncedAt ?? new Date().toISOString();
  const reportedSteps = toNonNegativeInteger(input.reading.steps);
  const acceptedSteps = Math.max(input.current.stepCount, reportedSteps);
  const idempotencyKey = [
    'step-sync',
    input.current.userId,
    input.current.date,
    input.reading.source,
    input.sourceRecordId ?? input.reading.sourceRecordId ?? reportedSteps,
  ].join(':');
  const progress = calculateGoalProgress(acceptedSteps, input.current.goal);
  const record: DailyStepRecord = {
    ...input.current,
    stepCount: acceptedSteps,
    goalPercentage: progress.percentage,
    distance: estimateDistanceKilometers(
      acceptedSteps,
      DEFAULT_STRIDE_LENGTH_METERS,
    ),
    activeMinutes: estimateActiveMinutes(
      acceptedSteps,
      DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE,
    ),
    source: input.reading.source,
    lastSyncedAt: syncedAt,
    updatedAt: syncedAt,
  };

  return {
    record,
    syncRecord: {
      id: idempotencyKey,
      userId: record.userId,
      date: record.date,
      source: input.reading.source,
      sourceRecordId:
        input.sourceRecordId ?? input.reading.sourceRecordId,
      rangeStartedAt: `${record.date}T00:00:00.000`,
      rangeEndedAt: syncedAt,
      reportedSteps,
      acceptedSteps,
      previousStepCount: input.current.stepCount,
      idempotencyKey,
      status: 'synced',
      syncedAt,
      createdAt: syncedAt,
    },
    didChange: acceptedSteps !== input.current.stepCount,
  };
}

export function mergeDailyStepRecords(
  records: readonly DailyStepRecord[],
  incoming: readonly DailyStepRecord[],
): DailyStepRecord[] {
  const merged = new Map<string, DailyStepRecord>();
  for (const record of [...records, ...incoming]) {
    const current = merged.get(record.date);
    if (!current || record.updatedAt >= current.updatedAt) {
      merged.set(record.date, record);
    }
  }
  return [...merged.values()].sort((left, right) =>
    right.date.localeCompare(left.date),
  );
}

export function sourceSupportsHistoricalReads(source: StepSource): boolean {
  return source === 'healthConnect' || source === 'healthKit';
}
