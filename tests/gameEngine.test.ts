import { describe, expect, it } from 'vitest';

import { evaluateAchievements } from '../src/domain/achievements';
import {
  calculateGoalProgress,
  estimateActiveMinutes,
  estimateDistanceKilometers,
} from '../src/domain/progression';
import {
  applyCumulativeStepReading,
  createEmptyDailyStepRecord,
} from '../src/domain/steps';
import { calculateStepStreak } from '../src/domain/streaks';

describe('adım ilerlemesi', () => {
  it('hedef yüzdesini ve kalan adımı hesaplar', () => {
    expect(calculateGoalProgress(2_500, 5_000)).toEqual({
      percentage: 50,
      remainingSteps: 2_500,
      isCompleted: false,
    });
    expect(calculateGoalProgress(5_250, 5_000).isCompleted).toBe(true);
  });

  it('mesafe ve aktif süre tahmini üretir', () => {
    expect(estimateDistanceKilometers(2_000)).toBe(1.5);
    expect(estimateActiveMinutes(2_000)).toBe(20);
  });

  it('eski sensör okumalarının adım sayısını azaltmasına izin vermez', () => {
    const initial = createEmptyDailyStepRecord(
      'user-1',
      '2026-08-01',
      4_000,
      '2026-08-01T08:00:00.000Z',
    );
    const first = applyCumulativeStepReading({
      current: initial,
      reading: { steps: 1_200, source: 'pedometer' },
      syncedAt: '2026-08-01T09:00:00.000Z',
    });
    const stale = applyCumulativeStepReading({
      current: first.record,
      reading: { steps: 800, source: 'pedometer' },
      syncedAt: '2026-08-01T10:00:00.000Z',
    });

    expect(first.record.stepCount).toBe(1_200);
    expect(stale.record.stepCount).toBe(1_200);
    expect(stale.didChange).toBe(false);
  });
});

describe('yürüyüş serileri ve başarımlar', () => {
  it('ardışık tamamlanan hedefleri günlük seri sayar', () => {
    const records = ['2026-07-30', '2026-07-31', '2026-08-01'].map((date) => ({
      ...createEmptyDailyStepRecord('user-1', date, 4_000, `${date}T20:00:00.000Z`),
      stepCount: 4_000,
      goalPercentage: 100,
    }));

    const streak = calculateStepStreak(
      'user-1',
      records,
      '2026-08-01',
      '2026-08-01T21:00:00.000Z',
    );

    expect(streak.currentDaily).toBe(3);
    expect(streak.longestDaily).toBe(3);
  });

  it('ulaşılan kilometre taşını bir kez yeni başarım olarak açar', () => {
    const metrics = {
      dailySteps: 1_200,
      completedGoals: 0,
      dailyStreak: 0,
      totalSteps: 1_200,
      morningWalks: 0,
      eveningWalks: 0,
      completeWeeks: 0,
    };
    const first = evaluateAchievements(
      'user-1',
      metrics,
      [],
      undefined,
      '2026-08-01T12:00:00.000Z',
    );
    const second = evaluateAchievements(
      'user-1',
      metrics,
      first.records,
      undefined,
      '2026-08-01T13:00:00.000Z',
    );

    expect(first.newlyUnlocked.map((record) => record.achievementId)).toContain('first-1000-steps');
    expect(second.newlyUnlocked).toHaveLength(0);
  });
});
