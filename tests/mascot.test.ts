import { describe, expect, it } from 'vitest';

import {
  MASCOT_ACTIVITY_WINDOW_DAYS,
  MASCOT_STAGE_IDS,
  advanceMascotProgress,
  calculateMascotActivityPoints,
  calculateMascotActivityScore,
  calculateMascotJourneyForecast,
  createInitialMascotProgress,
  mascotStageForActivityPoints,
  mascotStageForFitnessLevel,
  mascotStageForRecentActivity,
  type MascotActivityDay,
  type MascotProgress,
} from '../src/domain/mascot';

function activityDay(
  date: string,
  progress: number,
  overrides: Partial<MascotActivityDay> = {},
): MascotActivityDay {
  return {
    date,
    stepCount: progress * 4_000,
    goal: 4_000,
    source: 'mock',
    lastSyncedAt: `${date}T20:00:00.000Z`,
    ...overrides,
  };
}

const closedFortnight = [
  '2026-08-01',
  '2026-08-02',
  '2026-08-03',
  '2026-08-04',
  '2026-08-05',
  '2026-08-06',
  '2026-08-07',
  '2026-08-08',
  '2026-08-09',
  '2026-08-10',
  '2026-08-11',
  '2026-08-12',
  '2026-08-13',
  '2026-08-14',
];

describe('brokoli maskot hareket formları', () => {
  it('14 günlük pencerede yedi sıralı form tanımlar', () => {
    expect(MASCOT_ACTIVITY_WINDOW_DAYS).toBe(14);
    expect(MASCOT_STAGE_IDS).toEqual([
      'very-plump',
      'plump',
      'soft',
      'balanced',
      'active',
      'fit',
      'very-fit',
    ]);
  });

  it('yeni hesabı en zayıf formdan başlatır', () => {
    expect(mascotStageForRecentActivity([], '2026-08-15')).toMatchObject({
      id: 'very-plump',
      level: 1,
    });
  });

  it('tek tamamlanan hedefi bir puan sayar ve doğrudan fit yapmaz', () => {
    const history = [activityDay('2026-08-14', 1)];

    expect(calculateMascotActivityPoints(history, '2026-08-15')).toBe(1);
    expect(calculateMascotActivityScore(history, '2026-08-15')).toBeCloseTo(
      1 / 14,
    );
    expect(mascotStageForRecentActivity(history, '2026-08-15').id).toBe(
      'very-plump',
    );
  });

  it('kısmi hedefleri oransal puana dönüştürür', () => {
    const history = [
      ...closedFortnight.slice(0, 4).map((date) => activityDay(date, 1)),
      ...closedFortnight.slice(4, 8).map((date) => activityDay(date, 0.5)),
    ];

    expect(calculateMascotActivityPoints(history, '2026-08-15')).toBe(6);
    expect(mascotStageForRecentActivity(history, '2026-08-15').id).toBe(
      'balanced',
    );
  });

  it('14 günlük puan eşiklerini doğru forma dönüştürür', () => {
    expect(mascotStageForActivityPoints(0).id).toBe('very-plump');
    expect(mascotStageForActivityPoints(2).id).toBe('plump');
    expect(mascotStageForActivityPoints(4).id).toBe('soft');
    expect(mascotStageForActivityPoints(6).id).toBe('balanced');
    expect(mascotStageForActivityPoints(8).id).toBe('active');
    expect(mascotStageForActivityPoints(10).id).toBe('fit');
    expect(mascotStageForActivityPoints(13).id).toBe('very-fit');
  });

  it('iki haftalık hedef başarısını üçüncü haftaya taşır', () => {
    const activeFortnight = closedFortnight.map((date) => activityDay(date, 1));

    expect(
      mascotStageForRecentActivity(activeFortnight, '2026-08-15'),
    ).toMatchObject({
      id: 'very-fit',
      level: 7,
    });
  });

  it('bugünü ve güvenilmeyen okumaları dışlar, gerçek sıfır günü sayar', () => {
    const history = [
      activityDay('2026-08-15', 1),
      activityDay('2026-08-14', 1, {
        source: 'unknown',
        lastSyncedAt: null,
      }),
      activityDay('2026-08-13', 0),
    ];

    expect(calculateMascotActivityPoints(history, '2026-08-15')).toBe(0);
    expect(mascotStageForRecentActivity(history, '2026-08-15').id).toBe(
      'very-plump',
    );
  });

  it('aynı gün yalnız bir kez ve gün başına en fazla bir kademe değişir', () => {
    const activeFortnight = closedFortnight.map((date) => activityDay(date, 1));
    const startingProgress: MascotProgress = {
      ...createInitialMascotProgress(),
      lastEvaluatedDate: '2026-08-14',
    };

    const first = advanceMascotProgress(
      activeFortnight,
      '2026-08-15',
      startingProgress,
    );
    const duplicate = advanceMascotProgress(
      activeFortnight,
      '2026-08-15',
      first,
    );
    const nextDay = advanceMascotProgress(
      activeFortnight,
      '2026-08-16',
      duplicate,
    );

    expect(first.currentStageId).toBe('plump');
    expect(duplicate).toEqual(first);
    expect(nextDay.currentStageId).toBe('soft');
    expect(nextDay.bestStageId).toBe('soft');
  });

  it('bir kaçırılan hedefte çok fit kalır, gerilerken en iyi formu korur', () => {
    const oneMiss = closedFortnight.map((date, index) =>
      activityDay(date, index === 0 ? 0 : 1),
    );
    const twoMisses = closedFortnight.map((date, index) =>
      activityDay(date, index < 2 ? 0 : 1),
    );
    const veryFitProgress: MascotProgress = {
      currentStageId: 'very-fit',
      bestStageId: 'very-fit',
      lastEvaluatedDate: '2026-08-14',
    };

    const graceDay = advanceMascotProgress(
      oneMiss,
      '2026-08-15',
      veryFitProgress,
    );
    const declined = advanceMascotProgress(
      twoMisses,
      '2026-08-16',
      graceDay,
    );

    expect(graceDay.currentStageId).toBe('very-fit');
    expect(declined.currentStageId).toBe('fit');
    expect(declined.bestStageId).toBe('very-fit');
  });

  it('fitnessLevel değerini güvenli biçimde 1-7 aralığına sınırlar', () => {
    expect(mascotStageForFitnessLevel(-20).id).toBe('very-plump');
    expect(mascotStageForFitnessLevel(4).id).toBe('balanced');
    expect(mascotStageForFitnessLevel(99).id).toBe('very-fit');
    expect(mascotStageForFitnessLevel(Number.NaN).id).toBe('balanced');
  });

  it('form hedefi için gereken tam hedef günlerini ve tarihi hesaplar', () => {
    const forecast = calculateMascotJourneyForecast(
      [],
      '2026-08-10',
      'very-plump',
      'fit',
    );

    expect(forecast.goalDaysRemaining).toBe(10);
    expect(forecast.projectedDate).toBe('2026-08-20');
    expect(forecast.progress).toBe(0);
    expect(forecast.isComplete).toBe(false);
  });

  it('seçilen haftalık tempoya göre tahmini takvim tarihini değiştirir', () => {
    const threeDayPace = calculateMascotJourneyForecast(
      [],
      '2026-08-10',
      'very-plump',
      'fit',
      3,
    );
    const fiveDayPace = calculateMascotJourneyForecast(
      [],
      '2026-08-10',
      'very-plump',
      'fit',
      5,
    );
    const sevenDayPace = calculateMascotJourneyForecast(
      [],
      '2026-08-10',
      'very-plump',
      'fit',
      7,
    );

    expect(threeDayPace.goalDaysRemaining).toBe(10);
    expect(threeDayPace.calendarDaysRemaining).toBe(24);
    expect(threeDayPace.projectedDate).toBe('2026-09-03');
    expect(fiveDayPace.calendarDaysRemaining).toBe(14);
    expect(fiveDayPace.projectedDate).toBe('2026-08-24');
    expect(sevenDayPace.calendarDaysRemaining).toBe(10);
    expect(sevenDayPace.projectedDate).toBe('2026-08-20');
  });

  it('yüksek aktivite puanında günde tek kademe ilerleme sınırını tahmine katar', () => {
    const tenGoalDays = closedFortnight
      .slice(4)
      .map((date) => activityDay(date, 1));
    const forecast = calculateMascotJourneyForecast(
      tenGoalDays,
      '2026-08-15',
      'very-plump',
      'fit',
    );

    expect(forecast.currentPoints).toBe(10);
    expect(forecast.goalDaysRemaining).toBe(5);
  });

  it('14 günlük pencerede eski kısmi günlerin çıkmasını simüle eder', () => {
    const halfGoalFortnight = closedFortnight.map((date) =>
      activityDay(date, 0.5),
    );
    const forecast = calculateMascotJourneyForecast(
      halfGoalFortnight,
      '2026-08-15',
      'balanced',
      'active',
    );

    expect(forecast.currentPoints).toBe(7);
    expect(forecast.goalDaysRemaining).toBe(2);
  });
});
