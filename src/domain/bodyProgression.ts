import type {
  BodyStage,
  DailyBodyProgress,
  DailyStepRecord,
  ISODateKey,
} from './models';

export const MINIMUM_BODY_STAGE = -7 as const;
export const MAXIMUM_BODY_STAGE = 7 as const;
export const DEFAULT_GOAL_COMPLETION_RATIO = 1;

export const BODY_STAGE_LABELS: Readonly<Record<BodyStage, string>> = {
  [-7]: 'Yumuşacık YomYom',
  [-6]: 'Pofuduk YomYom',
  [-5]: 'Tombik YomYom',
  [-4]: 'Yuvarlak YomYom',
  [-3]: 'Rahat YomYom',
  [-2]: 'Neşeli YomYom',
  [-1]: 'Hareketlenen YomYom',
  0: 'YomYom',
  1: 'Aktif YomYom',
  2: 'Çevik YomYom',
  3: 'Enerjik YomYom',
  4: 'Güçlü YomYom',
  5: 'Fit YomYom',
  6: 'Atletik YomYom',
  7: 'Süper YomYom',
};

const completedMessages = [
  'Bugünkü yürüyüşün YomYom’a iyi geldi!',
  'YomYom bugün biraz daha güçlendi.',
  'Harika! Bir gün daha tamamlandı.',
  'Bu tempoyla YomYom gittikçe canlanıyor.',
] as const;

const missedMessages = [
  'Bugün olmadı, yarın yeniden deneyebiliriz.',
  'Küçük bir yürüyüşle tekrar başlayabilirsin.',
  'YomYom yarın seninle yürümeye hazır.',
  'Her gün yeni bir başlangıçtır.',
] as const;

const unknownMessage = 'Bu gün için güvenilir adım verisi bulunamadı; YomYom aynı kaldı.';

export function clampBodyStage(value: number): BodyStage {
  return Math.max(MINIMUM_BODY_STAGE, Math.min(MAXIMUM_BODY_STAGE, Math.trunc(value))) as BodyStage;
}

export function getNextBodyStage(current: BodyStage, goalCompleted: boolean): BodyStage {
  return clampBodyStage(current + (goalCompleted ? 1 : -1));
}

export function getBodyStageLabel(stage: BodyStage): string {
  return BODY_STAGE_LABELS[stage];
}

export function isGoalCompleted(
  finalStepCount: number,
  dailyStepGoal: number,
  completionRatio = DEFAULT_GOAL_COMPLETION_RATIO,
): boolean {
  if (!Number.isFinite(dailyStepGoal) || dailyStepGoal <= 0) return false;
  const ratio = Math.max(0.5, Math.min(1, completionRatio));
  return Math.max(0, finalStepCount) >= dailyStepGoal * ratio;
}

function messageFor(date: string, completed: boolean): string {
  const messages = completed ? completedMessages : missedMessages;
  const hash = [...date].reduce((sum, value) => sum + value.charCodeAt(0), 0);
  return messages[hash % messages.length];
}

export interface DailyBodyProgressInput {
  userId: string;
  date: ISODateKey;
  record?: DailyStepRecord;
  currentBodyStage: BodyStage;
  processedAt?: string;
  completionRatio?: number;
}

export function createDailyBodyProgress(
  input: DailyBodyProgressInput,
): DailyBodyProgress {
  const processedAt = input.processedAt ?? new Date().toISOString();
  const hasTrustedData = Boolean(
    input.record &&
    (input.record.source !== 'unknown' || input.record.stepCount > 0),
  );
  const completed = hasTrustedData
    ? isGoalCompleted(
        input.record!.stepCount,
        input.record!.goal,
        input.completionRatio,
      )
    : null;
  const newBodyStage = completed === null
    ? input.currentBodyStage
    : getNextBodyStage(input.currentBodyStage, completed);

  return {
    id: `${input.userId}:${input.date}`,
    userId: input.userId,
    date: input.date,
    dailyStepGoal: input.record?.goal ?? 0,
    finalStepCount: input.record?.stepCount ?? 0,
    goalCompleted: completed,
    status: completed === null ? 'unknown' : completed ? 'completed' : 'missed',
    previousBodyStage: input.currentBodyStage,
    newBodyStage,
    message: completed === null ? unknownMessage : messageFor(input.date, completed),
    processedAt,
  };
}

function nextDateKey(date: ISODateKey): ISODateKey {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

export function enumerateClosedDateKeys(
  startDate: ISODateKey,
  currentDate: ISODateKey,
): ISODateKey[] {
  const dates: ISODateKey[] = [];
  for (let cursor = startDate; cursor < currentDate; cursor = nextDateKey(cursor)) {
    dates.push(cursor);
    if (dates.length >= 366) break;
  }
  return dates;
}

export interface ProcessBodyProgressInput {
  userId: string;
  startDate: ISODateKey;
  currentDate: ISODateKey;
  currentBodyStage: BodyStage;
  consecutiveGoalCompletedDays: number;
  consecutiveGoalMissedDays: number;
  records: readonly DailyStepRecord[];
  existingProgress: readonly DailyBodyProgress[];
  processedAt?: string;
  completionRatio?: number;
}

export interface ProcessBodyProgressResult {
  bodyStage: BodyStage;
  consecutiveGoalCompletedDays: number;
  consecutiveGoalMissedDays: number;
  lastBodyUpdateDate: ISODateKey | null;
  lastGoalCompleted: boolean | null;
  newProgress: DailyBodyProgress[];
}

export function processClosedBodyProgress(
  input: ProcessBodyProgressInput,
): ProcessBodyProgressResult {
  const records = new Map(input.records.map((record) => [record.date, record]));
  const processedIds = new Set(input.existingProgress.map((item) => item.id));
  let bodyStage = input.currentBodyStage;
  let completedDays = input.consecutiveGoalCompletedDays;
  let missedDays = input.consecutiveGoalMissedDays;
  let lastDate: ISODateKey | null = null;
  let lastGoalCompleted: boolean | null = null;
  const newProgress: DailyBodyProgress[] = [];

  for (const date of enumerateClosedDateKeys(input.startDate, input.currentDate)) {
    const id = `${input.userId}:${date}`;
    if (processedIds.has(id)) continue;
    const progress = createDailyBodyProgress({
      userId: input.userId,
      date,
      record: records.get(date),
      currentBodyStage: bodyStage,
      completionRatio: input.completionRatio,
      processedAt: input.processedAt,
    });
    bodyStage = progress.newBodyStage;
    if (progress.goalCompleted === true) {
      completedDays += 1;
      missedDays = 0;
      lastGoalCompleted = true;
    } else if (progress.goalCompleted === false) {
      missedDays += 1;
      completedDays = 0;
      lastGoalCompleted = false;
    }
    lastDate = date;
    newProgress.push(progress);
  }

  return {
    bodyStage,
    consecutiveGoalCompletedDays: completedDays,
    consecutiveGoalMissedDays: missedDays,
    lastBodyUpdateDate: lastDate,
    lastGoalCompleted,
    newProgress,
  };
}
