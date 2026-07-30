import { countCompleteWeeks } from './streaks';
import type { DailyStepRecord } from './models';

export interface WalkingStatistics {
  totalSteps: number;
  averageSteps: number;
  highestDailySteps: number;
  totalDistance: number;
  totalActiveMinutes: number;
  completedGoalCount: number;
  completeWeekCount: number;
  totalBroccoliEarned: number;
}

export function calculateWalkingStatistics(
  records: readonly DailyStepRecord[],
): WalkingStatistics {
  const totalSteps = records.reduce(
    (sum, record) => sum + Math.max(0, record.stepCount),
    0,
  );

  return {
    totalSteps,
    averageSteps:
      records.length > 0 ? Math.round(totalSteps / records.length) : 0,
    highestDailySteps: records.reduce(
      (maximum, record) => Math.max(maximum, record.stepCount),
      0,
    ),
    totalDistance: records.reduce(
      (sum, record) => sum + Math.max(0, record.distance),
      0,
    ),
    totalActiveMinutes: records.reduce(
      (sum, record) => sum + Math.max(0, record.activeMinutes),
      0,
    ),
    completedGoalCount: records.filter(
      (record) => record.goal > 0 && record.stepCount >= record.goal,
    ).length,
    completeWeekCount: countCompleteWeeks(records),
    totalBroccoliEarned: records.reduce(
      (sum, record) => sum + Math.max(0, record.broccoliEarned),
      0,
    ),
  };
}
