import {
  addDays,
  differenceInCalendarDays,
  isDateKey,
} from './date';
import type { DailyStepRecord, ISODateKey } from './models';

export const MASCOT_STAGE_IDS = [
  'very-plump',
  'plump',
  'soft',
  'balanced',
  'active',
  'fit',
  'very-fit',
] as const;

export type MascotStageId = (typeof MASCOT_STAGE_IDS)[number];

export interface MascotStageDefinition {
  id: MascotStageId;
  level: number;
  label: string;
  minActivityPoints: number;
}

export const MASCOT_STAGES: readonly MascotStageDefinition[] = [
  { id: 'very-plump', level: 1, label: 'Dinlenme', minActivityPoints: 0 },
  { id: 'plump', level: 2, label: 'Hazırlanıyor', minActivityPoints: 2 },
  { id: 'soft', level: 3, label: 'Isınıyor', minActivityPoints: 4 },
  { id: 'balanced', level: 4, label: 'Dengeli', minActivityPoints: 6 },
  { id: 'active', level: 5, label: 'Hareketli', minActivityPoints: 8 },
  { id: 'fit', level: 6, label: 'Fit', minActivityPoints: 10 },
  { id: 'very-fit', level: 7, label: 'Çok fit', minActivityPoints: 13 },
] as const;

export const MASCOT_ACTIVITY_WINDOW_DAYS = 14;

export type MascotActivityDay = Pick<
  DailyStepRecord,
  'date' | 'stepCount' | 'goal' | 'source' | 'lastSyncedAt'
>;

export interface MascotProgress {
  currentStageId: MascotStageId;
  bestStageId: MascotStageId;
  lastEvaluatedDate: ISODateKey | null;
}

export interface MascotJourneyForecast {
  currentPoints: number;
  targetPoints: number;
  targetStage: MascotStageDefinition;
  goalDaysRemaining: number;
  calendarDaysRemaining: number;
  weeklyTargetDays: number;
  projectedDate: ISODateKey;
  progress: number;
  isComplete: boolean;
}

export function projectGoalDaysAtWeeklyPace(
  currentDate: ISODateKey,
  goalDaysRemaining: number,
  weeklyTargetDays: number,
): { calendarDaysRemaining: number; projectedDate: ISODateKey } {
  const safeGoalDays = Number.isFinite(goalDaysRemaining)
    ? Math.max(0, Math.ceil(goalDaysRemaining))
    : 0;
  const safeWeeklyTarget = Number.isFinite(weeklyTargetDays)
    ? Math.min(7, Math.max(1, Math.round(weeklyTargetDays)))
    : 7;
  const calendarDaysRemaining = safeGoalDays === 0
    ? 0
    : Math.ceil((safeGoalDays * 7) / safeWeeklyTarget);

  return {
    calendarDaysRemaining,
    projectedDate: addDays(currentDate, calendarDaysRemaining),
  };
}

function isMascotStageId(value: unknown): value is MascotStageId {
  return (
    typeof value === 'string' &&
    (MASCOT_STAGE_IDS as readonly string[]).includes(value)
  );
}

function isValidClosedActivityDay(
  day: MascotActivityDay,
  currentDate: ISODateKey,
): boolean {
  return (
    day.date < currentDate &&
    day.source !== 'unknown' &&
    day.lastSyncedAt !== null &&
    Number.isFinite(day.goal) &&
    day.goal > 0 &&
    Number.isFinite(day.stepCount) &&
    day.stepCount >= 0
  );
}

function activityRatio(day: MascotActivityDay): number {
  return Math.min(1, day.stepCount / day.goal);
}

function recentActivityRatios(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number[] {
  return history
    .filter((day) => isValidClosedActivityDay(day, currentDate))
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, MASCOT_ACTIVITY_WINDOW_DAYS)
    .map(activityRatio);
}

/**
 * Son 14 geçerli, kapanmış günün hedef oranlarını toplar. Gelecek günler ve
 * sensör verisi alınamayan günler puan üretmez; yeni kullanıcı bu nedenle
 * sıfırdan başlayıp ilerlemeyi zaman içinde kazanır.
 */
export function calculateMascotActivityPoints(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number {
  return recentActivityRatios(history, currentDate).reduce(
    (total, ratio) => total + ratio,
    0,
  );
}

/** 0-1 aralığında normalize edilmiş 14 günlük hareket puanı. */
export function calculateMascotActivityScore(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number {
  return (
    calculateMascotActivityPoints(history, currentDate) /
    MASCOT_ACTIVITY_WINDOW_DAYS
  );
}

export function mascotStageForFitnessLevel(
  fitnessLevel: number,
): MascotStageDefinition {
  const safeLevel = Number.isFinite(fitnessLevel)
    ? Math.round(fitnessLevel)
    : 4;
  const stageIndex = Math.min(
    MASCOT_STAGES.length - 1,
    Math.max(0, safeLevel - 1),
  );
  return MASCOT_STAGES[stageIndex];
}

export function mascotStageForId(
  stageId: MascotStageId,
): MascotStageDefinition {
  return (
    MASCOT_STAGES.find((stage) => stage.id === stageId) ??
    MASCOT_STAGES[0]
  );
}

export function mascotStageForActivityPoints(
  activityPoints: number,
): MascotStageDefinition {
  const safePoints = Number.isFinite(activityPoints)
    ? Math.min(MASCOT_ACTIVITY_WINDOW_DAYS, Math.max(0, activityPoints))
    : 0;

  return [...MASCOT_STAGES]
    .reverse()
    .find((stage) => safePoints >= stage.minActivityPoints) ?? MASCOT_STAGES[0];
}

export function mascotStageForRecentActivity(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): MascotStageDefinition {
  return mascotStageForActivityPoints(
    calculateMascotActivityPoints(history, currentDate),
  );
}

/**
 * Projects when a target form can be reached at the selected weekly goal-day
 * pace. The activity simulation keeps the same rolling 14-valid-day window as
 * the real mascot progression and respects the one-stage-per-goal-day limit
 * used by `advanceMascotProgress`.
 */
export function calculateMascotJourneyForecast(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
  currentStageId: MascotStageId,
  targetStageId: MascotStageId,
  weeklyTargetDays: number = 7,
): MascotJourneyForecast {
  const normalizedWeeklyTargetDays = Number.isFinite(weeklyTargetDays)
    ? Math.min(7, Math.max(1, Math.round(weeklyTargetDays)))
    : 7;
  const currentStage = mascotStageForId(currentStageId);
  const targetStage = mascotStageForId(targetStageId);
  const ratios = recentActivityRatios(history, currentDate);
  const currentPoints = ratios.reduce((total, ratio) => total + ratio, 0);
  const targetPoints = targetStage.minActivityPoints;
  const isAlreadyComplete = currentStage.level >= targetStage.level;

  if (isAlreadyComplete) {
    return {
      currentPoints,
      targetPoints,
      targetStage,
      goalDaysRemaining: 0,
      calendarDaysRemaining: 0,
      weeklyTargetDays: normalizedWeeklyTargetDays,
      projectedDate: currentDate,
      progress: 1,
      isComplete: true,
    };
  }

  let projectedRatios = [...ratios];
  let projectedLevel = currentStage.level;
  let goalDaysRemaining = 0;

  while (goalDaysRemaining < MASCOT_ACTIVITY_WINDOW_DAYS) {
    goalDaysRemaining += 1;
    projectedRatios = [1, ...projectedRatios].slice(
      0,
      MASCOT_ACTIVITY_WINDOW_DAYS,
    );
    const projectedPoints = projectedRatios.reduce(
      (total, ratio) => total + ratio,
      0,
    );
    const activityLevel = mascotStageForActivityPoints(projectedPoints).level;
    projectedLevel = Math.min(projectedLevel + 1, activityLevel);

    if (
      projectedLevel >= targetStage.level &&
      projectedPoints >= targetPoints
    ) {
      break;
    }
  }

  const paceProjection = projectGoalDaysAtWeeklyPace(
    currentDate,
    goalDaysRemaining,
    normalizedWeeklyTargetDays,
  );

  return {
    currentPoints,
    targetPoints,
    targetStage,
    goalDaysRemaining,
    calendarDaysRemaining: paceProjection.calendarDaysRemaining,
    weeklyTargetDays: normalizedWeeklyTargetDays,
    projectedDate: paceProjection.projectedDate,
    progress:
      targetPoints === 0 ? 1 : Math.min(1, currentPoints / targetPoints),
    isComplete: false,
  };
}

export function createInitialMascotProgress(): MascotProgress {
  return {
    currentStageId: 'very-plump',
    bestStageId: 'very-plump',
    lastEvaluatedDate: null,
  };
}

export function normalizeMascotProgress(value: unknown): MascotProgress {
  if (!value || typeof value !== 'object') {
    return createInitialMascotProgress();
  }

  const candidate = value as Partial<MascotProgress>;
  const currentStageId = isMascotStageId(candidate.currentStageId)
    ? candidate.currentStageId
    : 'very-plump';
  const requestedBestStageId = isMascotStageId(candidate.bestStageId)
    ? candidate.bestStageId
    : currentStageId;
  const bestStageId =
    mascotStageForId(requestedBestStageId).level >=
    mascotStageForId(currentStageId).level
      ? requestedBestStageId
      : currentStageId;

  return {
    currentStageId,
    bestStageId,
    lastEvaluatedDate:
      typeof candidate.lastEvaluatedDate === 'string' &&
      isDateKey(candidate.lastEvaluatedDate)
        ? candidate.lastEvaluatedDate
        : null,
  };
}

/**
 * Hedeflenen forma doğru takvim günü başına en fazla bir kademe ilerler veya
 * geriler. Aynı gün tekrar senkronizasyon formu ikinci kez değiştirmez.
 */
export function advanceMascotProgress(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
  progress: MascotProgress,
): MascotProgress {
  const normalized = normalizeMascotProgress(progress);
  if (
    normalized.lastEvaluatedDate &&
    normalized.lastEvaluatedDate >= currentDate
  ) {
    return normalized;
  }

  const currentStage = mascotStageForId(normalized.currentStageId);
  const targetStage = mascotStageForRecentActivity(history, currentDate);
  const elapsedDays = normalized.lastEvaluatedDate
    ? Math.max(
        1,
        differenceInCalendarDays(
          currentDate,
          normalized.lastEvaluatedDate,
        ),
      )
    : 1;
  const levelDifference = targetStage.level - currentStage.level;
  const levelChange = Math.sign(levelDifference) *
    Math.min(Math.abs(levelDifference), elapsedDays);
  const nextStage = mascotStageForFitnessLevel(
    currentStage.level + levelChange,
  );
  const previousBest = mascotStageForId(normalized.bestStageId);
  const bestStage =
    nextStage.level > previousBest.level ? nextStage : previousBest;

  return {
    currentStageId: nextStage.id,
    bestStageId: bestStage.id,
    lastEvaluatedDate: currentDate,
  };
}
