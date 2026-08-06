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
  minGoalRatio: number;
}

export const MASCOT_STAGES: readonly MascotStageDefinition[] = [
  { id: 'very-plump', level: 1, label: 'Dinlenme', minGoalRatio: 0 },
  { id: 'plump', level: 2, label: 'Hazırlanıyor', minGoalRatio: 0.15 },
  { id: 'soft', level: 3, label: 'Isınıyor', minGoalRatio: 0.3 },
  { id: 'balanced', level: 4, label: 'Dengeli', minGoalRatio: 0.45 },
  { id: 'active', level: 5, label: 'Hareketli', minGoalRatio: 0.6 },
  { id: 'fit', level: 6, label: 'Fit', minGoalRatio: 0.75 },
  { id: 'very-fit', level: 7, label: 'Çok fit', minGoalRatio: 1 },
] as const;

export const MASCOT_ACTIVITY_WINDOW_DAYS = 7;
export const MASCOT_NEUTRAL_ACTIVITY_SCORE = 0.5;

export type MascotActivityDay = Pick<
  DailyStepRecord,
  'date' | 'stepCount' | 'goal' | 'source' | 'lastSyncedAt'
>;

function activityRatio(day: MascotActivityDay): number {
  if (!Number.isFinite(day.goal) || day.goal <= 0) {
    return MASCOT_NEUTRAL_ACTIVITY_SCORE;
  }

  const safeSteps = Number.isFinite(day.stepCount)
    ? Math.max(0, day.stepCount)
    : 0;
  return Math.min(1, safeSteps / day.goal);
}

export function calculateMascotActivityScore(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number {
  const recentClosedDays = history
    .filter(
      (day) =>
        day.date < currentDate &&
        day.source !== 'unknown' &&
        day.lastSyncedAt !== null,
    )
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, MASCOT_ACTIVITY_WINDOW_DAYS);

  const observedScore = recentClosedDays.reduce(
    (total, day) => total + activityRatio(day),
    0,
  );
  const missingDays = MASCOT_ACTIVITY_WINDOW_DAYS - recentClosedDays.length;

  return (
    observedScore + missingDays * MASCOT_NEUTRAL_ACTIVITY_SCORE
  ) / MASCOT_ACTIVITY_WINDOW_DAYS;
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

export function mascotStageForRecentActivity(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): MascotStageDefinition {
  // Hiç kayıt yoksa (yeni hesap) nötr puanla "Dengeli"den başlamak yerine
  // en zayıf formdan başlar; kullanıcı ilerlemeyi gerçekten kazanmalı.
  // Var olan bir kullanıcının yakın günleri güvenilmez/eksikse (history
  // dolu ama pencere boş) calculateMascotActivityScore'un nötr davranışı
  // korunur — bu, kullanıcı aleyhine saymamak için kasıtlı.
  if (history.length === 0) {
    return MASCOT_STAGES[0];
  }

  const score = calculateMascotActivityScore(history, currentDate);
  const fitnessLevel = 1 + Math.round(score * (MASCOT_STAGES.length - 1));
  return mascotStageForFitnessLevel(fitnessLevel);
}
