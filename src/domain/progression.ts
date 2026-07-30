import {
  BROCCOLI_PER_STEP_INTERVAL,
  CHARACTER_EVOLUTIONS,
  DEFAULT_STRIDE_LENGTH_METERS,
  DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE,
  FITNESS_GOAL_COMPLETION_BONUS,
  FITNESS_POINTS_PER_INTERVAL,
  FITNESS_SEVEN_DAY_STREAK_BONUS,
  FITNESS_STEP_INTERVAL,
  STEP_REWARD_INTERVAL,
} from '../config/game';
import type {
  CharacterAnimationState,
  CharacterEvolution,
} from './models';

export interface GoalProgress {
  percentage: number;
  remainingSteps: number;
  isCompleted: boolean;
}

export interface FitnessAwardInput {
  stepCount: number;
  previouslyRewardedSteps: number;
  goalCompletionBonusAlreadyAwarded: boolean;
  isGoalCompleted: boolean;
  sevenDayStreakBonusAlreadyAwarded: boolean;
  reachedSevenDayStreak: boolean;
}

export interface FitnessAward {
  points: number;
  stepPoints: number;
  goalBonusPoints: number;
  streakBonusPoints: number;
  rewardedThroughSteps: number;
}

export function toNonNegativeInteger(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.floor(value));
}

export function normalizeStepGoal(goal: number): number {
  return Math.max(STEP_REWARD_INTERVAL, toNonNegativeInteger(goal));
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

export function calculateRewardableSteps(
  stepCount: number,
  previouslyRewardedSteps: number,
  interval: number = STEP_REWARD_INTERVAL,
): number {
  const safeInterval = Math.max(1, toNonNegativeInteger(interval));
  const currentThreshold =
    Math.floor(toNonNegativeInteger(stepCount) / safeInterval) * safeInterval;
  const priorThreshold =
    Math.floor(toNonNegativeInteger(previouslyRewardedSteps) / safeInterval) *
    safeInterval;

  return Math.max(0, currentThreshold - priorThreshold);
}

export function calculateBaseBroccoli(
  rewardedSteps: number,
  interval: number = STEP_REWARD_INTERVAL,
  broccoliPerInterval: number = BROCCOLI_PER_STEP_INTERVAL,
): number {
  const safeInterval = Math.max(1, toNonNegativeInteger(interval));
  return (
    Math.floor(toNonNegativeInteger(rewardedSteps) / safeInterval) *
    toNonNegativeInteger(broccoliPerInterval)
  );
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

export function calculateFitnessAward(
  input: FitnessAwardInput,
): FitnessAward {
  const currentThreshold =
    Math.floor(toNonNegativeInteger(input.stepCount) / FITNESS_STEP_INTERVAL) *
    FITNESS_STEP_INTERVAL;
  const previousThreshold =
    Math.floor(
      toNonNegativeInteger(input.previouslyRewardedSteps) /
        FITNESS_STEP_INTERVAL,
    ) * FITNESS_STEP_INTERVAL;
  const newlyRewardedSteps = Math.max(0, currentThreshold - previousThreshold);
  const stepPoints =
    (newlyRewardedSteps / FITNESS_STEP_INTERVAL) *
    FITNESS_POINTS_PER_INTERVAL;
  const goalBonusPoints =
    input.isGoalCompleted && !input.goalCompletionBonusAlreadyAwarded
      ? FITNESS_GOAL_COMPLETION_BONUS
      : 0;
  const streakBonusPoints =
    input.reachedSevenDayStreak &&
    !input.sevenDayStreakBonusAlreadyAwarded
      ? FITNESS_SEVEN_DAY_STREAK_BONUS
      : 0;

  return {
    points: stepPoints + goalBonusPoints + streakBonusPoints,
    stepPoints,
    goalBonusPoints,
    streakBonusPoints,
    rewardedThroughSteps: Math.max(previousThreshold, currentThreshold),
  };
}

export function calculateFitnessPointsFromTotals(
  totalSteps: number,
  completedGoalCount: number,
  sevenDayStreakMilestoneCount: number,
): number {
  return (
    Math.floor(toNonNegativeInteger(totalSteps) / FITNESS_STEP_INTERVAL) *
      FITNESS_POINTS_PER_INTERVAL +
    toNonNegativeInteger(completedGoalCount) *
      FITNESS_GOAL_COMPLETION_BONUS +
    toNonNegativeInteger(sevenDayStreakMilestoneCount) *
      FITNESS_SEVEN_DAY_STREAK_BONUS
  );
}

export function getEvolutionForFitnessPoints(
  fitnessPoints: number,
  evolutions: readonly CharacterEvolution[] = CHARACTER_EVOLUTIONS,
): CharacterEvolution {
  if (evolutions.length === 0) {
    throw new Error('At least one character evolution must be configured.');
  }

  const points = toNonNegativeInteger(fitnessPoints);
  const sorted = [...evolutions].sort(
    (left, right) => left.minimumFitnessPoints - right.minimumFitnessPoints,
  );

  return (
    [...sorted]
      .reverse()
      .find((evolution) => points >= evolution.minimumFitnessPoints) ??
    sorted[0]
  );
}

export function getCharacterAnimationForProgress(
  stepCount: number,
  goal: number,
): CharacterAnimationState {
  const { percentage } = calculateGoalProgress(stepCount, goal);

  if (percentage >= 100) {
    return 'celebrating';
  }
  if (percentage >= 75) {
    return 'running';
  }
  if (percentage >= 50) {
    return 'happy';
  }
  if (percentage >= 25) {
    return 'waving';
  }
  if (stepCount > 0) {
    return 'walking';
  }
  return 'idle';
}
