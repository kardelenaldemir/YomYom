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
  /**
   * Bu forma girmek için son 7 günün ortalama günlük adımı. En zayıf form
   * (`very-fit`) ancak bir hafta boyunca ortalama 10.000 adımla açılır.
   */
  minAverageDailySteps: number;
}

/** En zayıf formun günlük adım karşılığı; bunun üstü ek puan vermez. */
export const MASCOT_FULL_FORM_DAILY_STEPS = 10_000;

export const MASCOT_STAGES: readonly MascotStageDefinition[] = [
  { id: 'very-plump', level: 1, label: 'Dinlenme', minAverageDailySteps: 0 },
  { id: 'plump', level: 2, label: 'Hazırlanıyor', minAverageDailySteps: 1_500 },
  { id: 'soft', level: 3, label: 'Isınıyor', minAverageDailySteps: 3_000 },
  { id: 'balanced', level: 4, label: 'Dengeli', minAverageDailySteps: 4_500 },
  { id: 'active', level: 5, label: 'Hareketli', minAverageDailySteps: 6_000 },
  { id: 'fit', level: 6, label: 'Fit', minAverageDailySteps: 8_000 },
  {
    id: 'very-fit',
    level: 7,
    label: 'Çok fit',
    minAverageDailySteps: MASCOT_FULL_FORM_DAILY_STEPS,
  },
] as const;

/** Form haftadan haftaya değişir: yalnız son 7 kapanmış gün sayılır. */
export const MASCOT_ACTIVITY_WINDOW_DAYS = 7;

export type MascotActivityDay = Pick<
  DailyStepRecord,
  'date' | 'stepCount' | 'goal' | 'source' | 'lastSyncedAt'
>;

export interface MascotProgress {
  currentStageId: MascotStageId;
  bestStageId: MascotStageId;
  lastEvaluatedDate: ISODateKey | null;
  /**
   * Bugünkü değerlendirmeden önceki form ve tarihi. Gün içinde geçmiş adımlar
   * sonradan içe aktarılırsa form bu noktadan yeniden hesaplanır; böylece
   * günlük tek kademe sınırı aşılmadan yeni veri aynı gün yansır.
   */
  previousStageId?: MascotStageId;
  previousEvaluatedDate?: ISODateKey | null;
}

export interface MascotJourneyForecast {
  /** Son 7 günün ortalama günlük adımı. */
  currentAverageSteps: number;
  /** Hedef formun istediği ortalama günlük adım. */
  targetAverageSteps: number;
  targetStage: MascotStageDefinition;
  /** Hedef forma kalan 10.000 adımlık gün sayısı. */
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
    Number.isFinite(day.stepCount) &&
    day.stepCount >= 0
  );
}

/**
 * Günlük hedeften bağımsızdır: 10.000 adım tam puan, daha azı oransal puan.
 * Önceden oran kişisel hedefe göre hesaplanıyordu; 2.000 adım hedefli biri
 * 2.000 adımla en zayıf forma ulaşabiliyordu.
 */
function activityRatio(day: MascotActivityDay): number {
  return Math.min(1, day.stepCount / MASCOT_FULL_FORM_DAILY_STEPS);
}

function recentActivityRatios(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number[] {
  const latestByDate = new Map<ISODateKey, MascotActivityDay>();
  for (const day of history) {
    if (!isValidClosedActivityDay(day, currentDate)) continue;
    const existing = latestByDate.get(day.date);
    if (!existing || day.stepCount > existing.stepCount) {
      latestByDate.set(day.date, day);
    }
  }
  // Pencere takvim günüdür: yürünmeyen ya da verisi olmayan günler 0 sayılır.
  const windowStart = addDays(currentDate, -MASCOT_ACTIVITY_WINDOW_DAYS);
  return [...latestByDate.values()]
    .filter((day) => day.date >= windowStart)
    .sort((left, right) => right.date.localeCompare(left.date))
    .map(activityRatio);
}

function averageStepsForRatios(ratios: readonly number[]): number {
  const total = ratios
    .slice(0, MASCOT_ACTIVITY_WINDOW_DAYS)
    .reduce((sum, ratio) => sum + ratio, 0);
  return (total * MASCOT_FULL_FORM_DAILY_STEPS) / MASCOT_ACTIVITY_WINDOW_DAYS;
}

/**
 * Son 7 takvim gününün ortalama günlük adımı (gün başına en çok 10.000).
 * Bugün, gelecek günler ve sensör verisi alınamayan günler sayılmaz; eksik
 * günler 0 adım kabul edilir. Yeni kullanıcı bu nedenle en dolgun formdan
 * başlar ve her 10.000 adımlık günle bir kademe incelir.
 */
export function calculateMascotAverageDailySteps(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number {
  return averageStepsForRatios(recentActivityRatios(history, currentDate));
}

/** 0-1 aralığında normalize edilmiş haftalık hareket puanı. */
export function calculateMascotActivityScore(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): number {
  return (
    calculateMascotAverageDailySteps(history, currentDate) /
    MASCOT_FULL_FORM_DAILY_STEPS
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

export function mascotStageForAverageDailySteps(
  averageDailySteps: number,
): MascotStageDefinition {
  // Kayan nokta artıkları (9999.9999…) 10.000 eşiğini kaçırmasın.
  const safeSteps = Number.isFinite(averageDailySteps)
    ? Math.round(Math.max(0, averageDailySteps) * 1_000) / 1_000
    : 0;

  return [...MASCOT_STAGES]
    .reverse()
    .find((stage) => safeSteps >= stage.minAverageDailySteps) ??
    MASCOT_STAGES[0];
}

/** Bir sonraki (daha zayıf) form; en zayıf formdaysa aynısı. */
export function nextMascotStage(stageId: MascotStageId): MascotStageDefinition {
  return mascotStageForFitnessLevel(mascotStageForId(stageId).level + 1);
}

export function mascotStageForRecentActivity(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
): MascotStageDefinition {
  return mascotStageForAverageDailySteps(
    calculateMascotAverageDailySteps(history, currentDate),
  );
}

/**
 * Hedef forma kaç tane 10.000 adımlık günle ulaşılacağını ve seçilen haftalık
 * tempoyla bunun hangi takvim gününe denk geleceğini tahmin eder. Simülasyon,
 * gerçek ilerlemeyle aynı 7 günlük pencereyi ve `advanceMascotProgress`'in gün
 * başına tek kademe sınırını kullanır.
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
  const currentAverageSteps = averageStepsForRatios(ratios);
  const targetAverageSteps = targetStage.minAverageDailySteps;
  const isAlreadyComplete = currentStage.level >= targetStage.level;

  if (isAlreadyComplete) {
    return {
      currentAverageSteps,
      targetAverageSteps,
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
  // Pencere dolana kadar ve kademe sınırı için yeterli gün: her durumda biter.
  const maxSimulatedDays = MASCOT_ACTIVITY_WINDOW_DAYS + MASCOT_STAGES.length;

  while (goalDaysRemaining < maxSimulatedDays) {
    goalDaysRemaining += 1;
    projectedRatios = [1, ...projectedRatios].slice(
      0,
      MASCOT_ACTIVITY_WINDOW_DAYS,
    );
    const activityLevel = mascotStageForAverageDailySteps(
      averageStepsForRatios(projectedRatios),
    ).level;
    projectedLevel = Math.min(projectedLevel + 1, activityLevel);

    if (projectedLevel >= targetStage.level) {
      break;
    }
  }

  const paceProjection = projectGoalDaysAtWeeklyPace(
    currentDate,
    goalDaysRemaining,
    normalizedWeeklyTargetDays,
  );

  return {
    currentAverageSteps,
    targetAverageSteps,
    targetStage,
    goalDaysRemaining,
    calendarDaysRemaining: paceProjection.calendarDaysRemaining,
    weeklyTargetDays: normalizedWeeklyTargetDays,
    projectedDate: paceProjection.projectedDate,
    // Ortalama hedefe ulaşmış ama kademe henüz yetişmemişse çubuk dolu
    // görünüp "tamamlandı" sanılmasın.
    progress:
      targetAverageSteps === 0
        ? 0.99
        : Math.min(0.99, currentAverageSteps / targetAverageSteps),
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

  const previousStageId = isMascotStageId(candidate.previousStageId)
    ? candidate.previousStageId
    : undefined;
  const previousEvaluatedDate =
    typeof candidate.previousEvaluatedDate === 'string' &&
    isDateKey(candidate.previousEvaluatedDate)
      ? candidate.previousEvaluatedDate
      : null;

  return {
    currentStageId,
    bestStageId,
    lastEvaluatedDate:
      typeof candidate.lastEvaluatedDate === 'string' &&
      isDateKey(candidate.lastEvaluatedDate)
        ? candidate.lastEvaluatedDate
        : null,
    ...(previousStageId ? { previousStageId, previousEvaluatedDate } : {}),
  };
}

function stepTowardTarget(
  fromStage: MascotStageDefinition,
  targetStage: MascotStageDefinition,
  fromDate: ISODateKey | null,
  currentDate: ISODateKey,
): MascotStageDefinition {
  const elapsedDays = fromDate
    ? Math.max(1, differenceInCalendarDays(currentDate, fromDate))
    : 1;
  const levelDifference = targetStage.level - fromStage.level;
  const levelChange = Math.sign(levelDifference) *
    Math.min(Math.abs(levelDifference), elapsedDays);
  return mascotStageForFitnessLevel(fromStage.level + levelChange);
}

/**
 * Hedeflenen forma doğru takvim günü başına en fazla bir kademe ilerler veya
 * geriler. Aynı gün yeni geçmiş verisi gelirse (ör. Health Connect içe
 * aktarımı) form, günün başlangıç formundan yeniden hesaplanır; bu yüzden aynı
 * gün içinde de en fazla bir kademe değişir ama yeni veri ertesi güne kalmaz.
 */
export function advanceMascotProgress(
  history: readonly MascotActivityDay[],
  currentDate: ISODateKey,
  progress: MascotProgress,
): MascotProgress {
  const normalized = normalizeMascotProgress(progress);
  const targetStage = mascotStageForRecentActivity(history, currentDate);
  const previousBest = mascotStageForId(normalized.bestStageId);

  if (normalized.lastEvaluatedDate === currentDate) {
    if (!normalized.previousStageId) {
      return normalized;
    }
    const nextStage = stepTowardTarget(
      mascotStageForId(normalized.previousStageId),
      targetStage,
      normalized.previousEvaluatedDate ?? null,
      currentDate,
    );
    if (nextStage.id === normalized.currentStageId) {
      return normalized;
    }
    return {
      ...normalized,
      currentStageId: nextStage.id,
      bestStageId:
        nextStage.level > previousBest.level ? nextStage.id : previousBest.id,
    };
  }

  // Saat geri alınmışsa formu değiştirme.
  if (
    normalized.lastEvaluatedDate &&
    normalized.lastEvaluatedDate > currentDate
  ) {
    return normalized;
  }

  const currentStage = mascotStageForId(normalized.currentStageId);
  const nextStage = stepTowardTarget(
    currentStage,
    targetStage,
    normalized.lastEvaluatedDate,
    currentDate,
  );

  return {
    currentStageId: nextStage.id,
    bestStageId:
      nextStage.level > previousBest.level ? nextStage.id : previousBest.id,
    lastEvaluatedDate: currentDate,
    previousStageId: currentStage.id,
    previousEvaluatedDate: normalized.lastEvaluatedDate,
  };
}
