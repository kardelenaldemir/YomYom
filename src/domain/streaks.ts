import { COMPLETE_WEEK_GOAL_DAYS } from '../config/game';
import {
  addDays,
  compareDateKeys,
  differenceInCalendarDays,
  getIsoWeekStart,
} from './date';
import type { DailyStepRecord, ISODateKey, StepStreak } from './models';

function completedDateKeys(
  records: readonly DailyStepRecord[],
): ISODateKey[] {
  return [
    ...new Set(
      records
        .filter(
          (record) =>
            record.goal > 0 && record.stepCount >= record.goal,
        )
        .map((record) => record.date),
    ),
  ].sort(compareDateKeys);
}

function longestConsecutiveRun(dates: readonly ISODateKey[]): number {
  let longest = 0;
  let current = 0;
  let previous: ISODateKey | undefined;

  for (const date of dates) {
    current =
      previous && differenceInCalendarDays(date, previous) === 1
        ? current + 1
        : 1;
    longest = Math.max(longest, current);
    previous = date;
  }

  return longest;
}

function countBackwards(
  completed: ReadonlySet<ISODateKey>,
  from: ISODateKey,
): number {
  let count = 0;
  let cursor = from;
  while (completed.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

function calculateWeeklyRuns(
  dates: readonly ISODateKey[],
  today: ISODateKey,
  requiredDays: number,
): { current: number; longest: number } {
  const weekCounts = new Map<ISODateKey, Set<ISODateKey>>();
  for (const date of dates) {
    const weekStart = getIsoWeekStart(date);
    const values = weekCounts.get(weekStart) ?? new Set<ISODateKey>();
    values.add(date);
    weekCounts.set(weekStart, values);
  }

  const completedWeeks = [...weekCounts.entries()]
    .filter(([, values]) => values.size >= requiredDays)
    .map(([week]) => week)
    .sort(compareDateKeys);
  const longest = longestConsecutiveRun(
    completedWeeks.map((week, index, all) => {
      if (index === 0) {
        return week;
      }
      const previous = all[index - 1];
      return differenceInCalendarDays(week, previous) === 7
        ? addDays(all[0], index)
        : week;
    }),
  );

  const completedSet = new Set(completedWeeks);
  const currentWeek = getIsoWeekStart(today);
  const startWeek = completedSet.has(currentWeek)
    ? currentWeek
    : addDays(currentWeek, -7);
  let current = 0;
  let cursor = startWeek;
  while (completedSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -7);
  }

  // Weekly values are seven calendar days apart, so calculate the longest run
  // directly instead of relying on the daily helper.
  let directLongest = 0;
  let directCurrent = 0;
  let previous: ISODateKey | undefined;
  for (const week of completedWeeks) {
    directCurrent =
      previous && differenceInCalendarDays(week, previous) === 7
        ? directCurrent + 1
        : 1;
    directLongest = Math.max(directLongest, directCurrent);
    previous = week;
  }

  return { current, longest: Math.max(longest, directLongest) };
}

export interface WeeklyCommitmentStreak {
  current: number;
  longest: number;
}

export interface WeeklyCommitmentProgress {
  completedDays: number;
  targetDays: number;
  remainingDays: number;
}

function normalizeRequiredDays(requiredDays: number): number {
  return Number.isFinite(requiredDays)
    ? Math.min(7, Math.max(1, Math.round(requiredDays)))
    : COMPLETE_WEEK_GOAL_DAYS;
}

export function calculateWeeklyCommitmentProgress(
  records: readonly DailyStepRecord[],
  today: ISODateKey,
  requiredDays: number,
): WeeklyCommitmentProgress {
  const targetDays = normalizeRequiredDays(requiredDays);
  const weekStart = getIsoWeekStart(today);
  const completedDays = completedDateKeys(records).filter(
    (date) => date >= weekStart && date <= today,
  ).length;

  return {
    completedDays,
    targetDays,
    remainingDays: Math.max(0, targetDays - completedDays),
  };
}

export function calculateWeeklyCommitmentStreak(
  records: readonly DailyStepRecord[],
  today: ISODateKey,
  requiredDays: number,
): WeeklyCommitmentStreak {
  const safeRequiredDays = normalizeRequiredDays(requiredDays);
  const dates = completedDateKeys(records).filter(
    (date) => compareDateKeys(date, today) <= 0,
  );

  return calculateWeeklyRuns(dates, today, safeRequiredDays);
}

export function calculateStepStreak(
  userId: string,
  records: readonly DailyStepRecord[],
  today: ISODateKey,
  updatedAt: string = new Date().toISOString(),
): StepStreak {
  const dates = completedDateKeys(records).filter(
    (date) => compareDateKeys(date, today) <= 0,
  );
  const completed = new Set(dates);
  const currentStart = completed.has(today) ? today : addDays(today, -1);
  const weekly = calculateWeeklyCommitmentStreak(
    records,
    today,
    COMPLETE_WEEK_GOAL_DAYS,
  );

  return {
    userId,
    currentDaily: countBackwards(completed, currentStart),
    longestDaily: longestConsecutiveRun(dates),
    currentWeekly: weekly.current,
    longestWeekly: weekly.longest,
    lastCompletedGoalDate: dates.at(-1) ?? null,
    qualifyingDates: dates,
    updatedAt,
  };
}

export function countCompleteWeeks(
  records: readonly DailyStepRecord[],
  requiredDays: number = COMPLETE_WEEK_GOAL_DAYS,
): number {
  const weeks = new Map<ISODateKey, Set<ISODateKey>>();
  for (const date of completedDateKeys(records)) {
    const week = getIsoWeekStart(date);
    const dates = weeks.get(week) ?? new Set<ISODateKey>();
    dates.add(date);
    weeks.set(week, dates);
  }

  return [...weeks.values()].filter((dates) => dates.size >= requiredDays)
    .length;
}
