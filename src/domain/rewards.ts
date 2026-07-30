import {
  BROCCOLI_PER_STEP_INTERVAL,
  GOAL_BONUSES,
  STEP_REWARD_INTERVAL,
  STREAK_BONUSES,
} from '../config/game';
import { calculateBaseBroccoli, toNonNegativeInteger } from './progression';
import type {
  ISODateKey,
  StepRewardBonusType,
  StepRewardTransaction,
  StepStreak,
} from './models';

export interface CalculateStepRewardsInput {
  userId: string;
  date: ISODateKey;
  stepCount: number;
  goal: number;
  rewardedSteps: number;
  existingTransactions: readonly StepRewardTransaction[];
  processedAt?: string;
}

export interface StepRewardCalculation {
  transactions: StepRewardTransaction[];
  baseBroccoli: number;
  bonusBroccoli: number;
  totalBroccoli: number;
  rewardedSteps: number;
}

function transactionKey(
  userId: string,
  date: ISODateKey,
  bonusType: StepRewardBonusType,
  suffix: string,
): string {
  return `reward:${userId}:${date}:${bonusType}:${suffix}`;
}

function hasTransaction(
  existing: readonly StepRewardTransaction[],
  idempotencyKey: string,
): boolean {
  return existing.some(
    (transaction) => transaction.idempotencyKey === idempotencyKey,
  );
}

function createTransaction(
  input: Omit<StepRewardTransaction, 'id'>,
): StepRewardTransaction {
  return { ...input, id: input.idempotencyKey };
}

export function calculateStepRewards(
  input: CalculateStepRewardsInput,
): StepRewardCalculation {
  const processedAt = input.processedAt ?? new Date().toISOString();
  const currentSteps = toNonNegativeInteger(input.stepCount);
  const safeGoal = Math.max(1, toNonNegativeInteger(input.goal));
  const relevantTransactions = input.existingTransactions.filter(
    (transaction) =>
      transaction.userId === input.userId && transaction.date === input.date,
  );
  const historicalRewardedThrough = relevantTransactions
    .filter((transaction) => transaction.bonusType === 'stepInterval')
    .reduce(
      (maximum, transaction) =>
        Math.max(maximum, transaction.endStepCount),
      0,
    );
  const rewardedThrough = Math.max(
    toNonNegativeInteger(input.rewardedSteps),
    historicalRewardedThrough,
  );
  const nextThreshold =
    Math.floor(currentSteps / STEP_REWARD_INTERVAL) * STEP_REWARD_INTERVAL;
  const previousThreshold =
    Math.floor(rewardedThrough / STEP_REWARD_INTERVAL) * STEP_REWARD_INTERVAL;
  const transactions: StepRewardTransaction[] = [];

  if (nextThreshold > previousThreshold) {
    const idempotencyKey = transactionKey(
      input.userId,
      input.date,
      'stepInterval',
      `${previousThreshold}-${nextThreshold}`,
    );
    if (!hasTransaction(relevantTransactions, idempotencyKey)) {
      const rewardedStepAmount = nextThreshold - previousThreshold;
      transactions.push(
        createTransaction({
          userId: input.userId,
          date: input.date,
          startStepCount: previousThreshold,
          endStepCount: nextThreshold,
          rewardedStepAmount,
          broccoliEarned: calculateBaseBroccoli(
            rewardedStepAmount,
            STEP_REWARD_INTERVAL,
            BROCCOLI_PER_STEP_INTERVAL,
          ),
          bonusType: 'stepInterval',
          idempotencyKey,
          processedAt,
        }),
      );
    }
  }

  for (const bonus of GOAL_BONUSES) {
    const threshold = Math.ceil(safeGoal * bonus.ratio);
    if (currentSteps < threshold) {
      continue;
    }

    const idempotencyKey = transactionKey(
      input.userId,
      input.date,
      bonus.bonusType,
      String(threshold),
    );
    const alreadyAwarded = relevantTransactions.some(
      (transaction) => transaction.bonusType === bonus.bonusType,
    );
    if (alreadyAwarded || hasTransaction(transactions, idempotencyKey)) {
      continue;
    }

    transactions.push(
      createTransaction({
        userId: input.userId,
        date: input.date,
        startStepCount: threshold,
        endStepCount: currentSteps,
        rewardedStepAmount: 0,
        broccoliEarned: bonus.broccoli,
        bonusType: bonus.bonusType,
        idempotencyKey,
        processedAt,
      }),
    );
  }

  const baseBroccoli = transactions
    .filter((transaction) => transaction.bonusType === 'stepInterval')
    .reduce((sum, transaction) => sum + transaction.broccoliEarned, 0);
  const bonusBroccoli = transactions
    .filter((transaction) => transaction.bonusType !== 'stepInterval')
    .reduce((sum, transaction) => sum + transaction.broccoliEarned, 0);

  return {
    transactions,
    baseBroccoli,
    bonusBroccoli,
    totalBroccoli: baseBroccoli + bonusBroccoli,
    rewardedSteps: Math.max(rewardedThrough, nextThreshold),
  };
}

export function calculateStreakRewardTransactions(
  userId: string,
  streak: StepStreak,
  existingTransactions: readonly StepRewardTransaction[],
  processedAt: string = new Date().toISOString(),
): StepRewardTransaction[] {
  const transactions: StepRewardTransaction[] = [];
  const orderedDates = [...new Set(streak.qualifyingDates)].sort();

  for (const bonus of STREAK_BONUSES) {
    if (streak.currentDaily < bonus.days) {
      continue;
    }

    const milestoneDate =
      orderedDates[orderedDates.length - streak.currentDaily + bonus.days - 1];
    if (!milestoneDate) {
      continue;
    }

    const idempotencyKey = transactionKey(
      userId,
      milestoneDate,
      bonus.bonusType,
      String(bonus.days),
    );
    if (
      hasTransaction(existingTransactions, idempotencyKey) ||
      hasTransaction(transactions, idempotencyKey)
    ) {
      continue;
    }

    transactions.push(
      createTransaction({
        userId,
        date: milestoneDate,
        startStepCount: 0,
        endStepCount: 0,
        rewardedStepAmount: 0,
        broccoliEarned: bonus.broccoli,
        bonusType: bonus.bonusType,
        idempotencyKey,
        processedAt,
      }),
    );
  }

  return transactions;
}

export function mergeRewardTransactions(
  current: readonly StepRewardTransaction[],
  incoming: readonly StepRewardTransaction[],
): StepRewardTransaction[] {
  const keys = new Set(current.map((transaction) => transaction.idempotencyKey));
  const merged = [...current];

  for (const transaction of incoming) {
    if (!keys.has(transaction.idempotencyKey)) {
      keys.add(transaction.idempotencyKey);
      merged.push(transaction);
    }
  }

  return merged.sort((left, right) =>
    left.processedAt.localeCompare(right.processedAt),
  );
}
