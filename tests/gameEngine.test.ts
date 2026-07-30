import { describe, expect, it } from 'vitest';

import { calculateStepRewards } from '../src/domain/rewards';
import { getEvolutionForFitnessPoints } from '../src/domain/progression';
import { applyCumulativeStepReading, createEmptyDailyStepRecord } from '../src/domain/steps';
import { calculateStepStreak } from '../src/domain/streaks';
import {
  isGoalCompleted,
  processClosedBodyProgress,
} from '../src/domain';
import { STORE_ITEMS } from '../src/config/game';
import { getClothingManifest } from '../src/config/clothingCatalog';
import {
  FULL_BODY_OUTFIT_VISUALS,
  getBroccoliCrownGeometry,
} from '../src/config/characterVisuals';
import type { DailyStepRecord } from '../src/domain';
import type { BodyStage } from '../src/domain';

describe('YomYom adım ödül motoru', () => {
  it('ilk 500 adım için 1 brokoli verir', () => {
    const result = calculateStepRewards({ userId: 'u1', date: '2026-07-29', stepCount: 500, goal: 4_000, rewardedSteps: 0, existingTransactions: [] });
    expect(result.baseBroccoli).toBe(1);
    expect(result.bonusBroccoli).toBe(0);
    expect(result.totalBroccoli).toBe(1);
  });

  it('500 adım aralıklarını ve yüzde 50 bonusunu hesaplar', () => {
    const result = calculateStepRewards({ userId: 'u1', date: '2026-07-29', stepCount: 2_450, goal: 4_000, rewardedSteps: 0, existingTransactions: [] });
    expect(result.baseBroccoli).toBe(4);
    expect(result.bonusBroccoli).toBe(3);
    expect(result.totalBroccoli).toBe(7);
    expect(result.rewardedSteps).toBe(2_000);
  });

  it('aynı adımları ikinci kez ödüllendirmez', () => {
    const first = calculateStepRewards({ userId: 'u1', date: '2026-07-29', stepCount: 4_000, goal: 4_000, rewardedSteps: 0, existingTransactions: [] });
    const second = calculateStepRewards({ userId: 'u1', date: '2026-07-29', stepCount: 4_000, goal: 4_000, rewardedSteps: first.rewardedSteps, existingTransactions: first.transactions });
    expect(second.transactions).toHaveLength(0);
    expect(second.totalBroccoli).toBe(0);
  });

  it('yüzde 150 hedefte bütün eşik bonuslarını yalnızca bir kez verir', () => {
    const result = calculateStepRewards({ userId: 'u1', date: '2026-07-29', stepCount: 9_000, goal: 6_000, rewardedSteps: 0, existingTransactions: [] });
    expect(result.baseBroccoli).toBe(18);
    expect(result.bonusBroccoli).toBe(18);
    expect(result.transactions.map((item) => item.bonusType)).toEqual(['stepInterval', 'goal50', 'goal100', 'goal150']);
  });
});

describe('güvenilir adım birleştirme', () => {
  it('eski veya düşük sensör yanıtının toplamı geriye çekmesine izin vermez', () => {
    const empty = createEmptyDailyStepRecord('u1', '2026-07-29', 4_000);
    const first = applyCumulativeStepReading({ current: empty, reading: { steps: 2_000, source: 'pedometer' } });
    const stale = applyCumulativeStepReading({ current: first.record, reading: { steps: 1_500, source: 'pedometer' } });
    expect(stale.record.stepCount).toBe(2_000);
    expect(stale.didChange).toBe(false);
  });
});

describe('karakter gelişimi ve seriler', () => {
  it('kondisyon eşiklerinde doğru gelişim aşamasını seçer', () => {
    expect(getEvolutionForFitnessPoints(0).level).toBe(1);
    expect(getEvolutionForFitnessPoints(1_000).level).toBe(2);
    expect(getEvolutionForFitnessPoints(15_000).level).toBe(5);
  });

  it('ardışık hedef günlerini günlük seri olarak hesaplar', () => {
    const records = ['2026-07-27', '2026-07-28', '2026-07-29'].map((date) => ({ ...createEmptyDailyStepRecord('u1', date, 4_000), stepCount: 4_000 }));
    const streak = calculateStepStreak('u1', records, '2026-07-29');
    expect(streak.currentDaily).toBe(3);
    expect(streak.longestDaily).toBe(3);
  });
});

function bodyRecord(date: string, steps: number, goal = 4_000): DailyStepRecord {
  return {
    ...createEmptyDailyStepRecord('u1', date, goal),
    stepCount: steps,
    source: 'mock',
  };
}

function processBody(records: DailyStepRecord[]) {
  return processClosedBodyProgress({
    userId: 'u1',
    startDate: '2026-07-01',
    currentDate: '2026-07-08',
    currentBodyStage: 0,
    consecutiveGoalCompletedDays: 0,
    consecutiveGoalMissedDays: 0,
    records,
    existingProgress: [],
    processedAt: '2026-07-08T08:00:00.000Z',
  });
}

describe('15 aşamalı günlük gövde gelişimi', () => {
  const dates = ['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04', '2026-07-05', '2026-07-06', '2026-07-07'];

  it('7 tamamlanan günde +7 aşamasına ulaşır', () => {
    const result = processBody(dates.map((date) => bodyRecord(date, 4_000)));
    expect(result.bodyStage).toBe(7);
    expect(result.consecutiveGoalCompletedDays).toBe(7);
    expect(result.newProgress).toHaveLength(7);
  });

  it('7 tamamlanmayan günde -7 aşamasına ulaşır', () => {
    const result = processBody(dates.map((date) => bodyRecord(date, 1_000)));
    expect(result.bodyStage).toBe(-7);
    expect(result.consecutiveGoalMissedDays).toBe(7);
  });

  it('karışık günlerde iki yön arasında doğal ilerler', () => {
    const steps = [4_000, 4_000, 1_000, 4_000, 1_000, 4_000, 1_000];
    expect(processBody(dates.map((date, index) => bodyRecord(date, steps[index]))).bodyStage).toBe(1);
  });

  it('%99 seviyesini tamamlanmış saymaz', () => {
    expect(isGoalCompleted(3_960, 4_000)).toBe(false);
    expect(isGoalCompleted(4_000, 4_000)).toBe(true);
  });

  it('verisi olmayan günleri unknown bırakır ve gövdeyi değiştirmez', () => {
    const result = processBody([]);
    expect(result.bodyStage).toBe(0);
    expect(result.newProgress.every((item) => item.status === 'unknown')).toBe(true);
  });

  it('aynı kullanıcı ve günü ikinci kez uygulamaz', () => {
    const first = processBody(dates.map((date) => bodyRecord(date, 4_000)));
    const second = processClosedBodyProgress({
      userId: 'u1',
      startDate: '2026-07-01',
      currentDate: '2026-07-08',
      currentBodyStage: first.bodyStage,
      consecutiveGoalCompletedDays: first.consecutiveGoalCompletedDays,
      consecutiveGoalMissedDays: first.consecutiveGoalMissedDays,
      records: dates.map((date) => bodyRecord(date, 4_000)),
      existingProgress: first.newProgress,
    });
    expect(second.bodyStage).toBe(7);
    expect(second.newProgress).toHaveLength(0);
  });
});

describe('katmanlı kıyafet kataloğu', () => {
  it('bütün giyilebilir ürünlerde -7 ile +7 arasında 15 varyant bulunur', () => {
    const wearable = STORE_ITEMS.filter((item) => item.category);
    expect(wearable.length).toBeGreaterThan(10);
    for (const item of wearable) {
      const manifest = getClothingManifest(item.id);
      expect(item.clothingManifestId).toBe(item.id);
      expect(manifest?.bodyProfiles).toHaveLength(15);
      expect(manifest?.bodyProfiles.map((profile) => profile.bodyStage)).toEqual([-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]);
    }
  });

  // Full-body occlusion (a costume hiding top/bottom/shoes) is covered end to
  // end against the live render plan in tests/renderPlan.test.ts, which is
  // the single source of truth `buildCharacterRenderPlan` actually consults.
});

describe('karakter görsel ilerlemesi', () => {
  const bodyStages = Array.from({ length: 15 }, (_, index) => (index - 7) as BodyStage);

  it('brokoli dallarını gövde inceldikçe simetrik ve kademeli biçimde açar', () => {
    const geometries = bodyStages.map(getBroccoliCrownGeometry);

    for (let index = 1; index < geometries.length; index += 1) {
      expect(geometries[index].sideCenterOffset).toBeGreaterThan(
        geometries[index - 1].sideCenterOffset,
      );
    }

    for (const geometry of geometries) {
      const leftCenter = geometry.leftFloretLeft + geometry.sideSize / 2;
      const rightCenter = geometry.rightFloretLeft + geometry.sideSize / 2;
      expect(leftCenter + rightCenter).toBeCloseTo(240, 5);
      expect(geometry.leftFloretLeft).toBeGreaterThanOrEqual(0);
      expect(geometry.rightFloretLeft + geometry.sideSize).toBeLessThanOrEqual(240);
    }

    expect(geometries.at(-1)?.branchLength).toBeGreaterThan(
      geometries[0].branchLength,
    );
  });

  it('her tam beden kıyafetine benzersiz bir tasarım dili verir', () => {
    const fullBodyIds = STORE_ITEMS
      .filter((item) => item.category === 'fullBody')
      .map((item) => item.id)
      .sort();
    const configuredIds = Object.keys(FULL_BODY_OUTFIT_VISUALS).sort();
    const designs = Object.values(FULL_BODY_OUTFIT_VISUALS).map(
      (visual) => visual.design,
    );

    expect(configuredIds).toEqual(fullBodyIds);
    expect(new Set(designs).size).toBe(designs.length);
  });
});
