import {
  CUSTOM_STEP_GOAL_MIN,
  DEFAULT_STRIDE_LENGTH_METERS,
  DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE,
} from '../config/game';

export interface GoalProgress {
  percentage: number;
  remainingSteps: number;
  isCompleted: boolean;
}

export function toNonNegativeInteger(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.floor(value));
}

export function normalizeStepGoal(goal: number): number {
  return Math.max(CUSTOM_STEP_GOAL_MIN, toNonNegativeInteger(goal));
}

export function calculateGoalProgress(
  stepCount: number,
  goal: number,
): GoalProgress {
  const safeSteps = toNonNegativeInteger(stepCount);
  const safeGoal = normalizeStepGoal(goal);

  return {
    percentage: (safeSteps / safeGoal) * 100,
    remainingSteps: Math.max(0, safeGoal - safeSteps),
    isCompleted: safeSteps >= safeGoal,
  };
}

export function estimateDistanceKilometers(
  stepCount: number,
  strideLengthMeters: number = DEFAULT_STRIDE_LENGTH_METERS,
): number {
  const safeStride =
    Number.isFinite(strideLengthMeters) && strideLengthMeters > 0
      ? strideLengthMeters
      : DEFAULT_STRIDE_LENGTH_METERS;
  return (toNonNegativeInteger(stepCount) * safeStride) / 1_000;
}

export function estimateActiveMinutes(
  stepCount: number,
  cadenceStepsPerMinute: number = DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE,
): number {
  const safeCadence =
    Number.isFinite(cadenceStepsPerMinute) && cadenceStepsPerMinute > 0
      ? cadenceStepsPerMinute
      : DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE;
  return Math.floor(toNonNegativeInteger(stepCount) / safeCadence);
}
