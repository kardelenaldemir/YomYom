import { describe, expect, it } from 'vitest';

import {
  MASCOT_ACTIVITY_WINDOW_DAYS,
  MASCOT_FULL_FORM_DAILY_STEPS,
  MASCOT_STAGE_IDS,
  advanceMascotProgress,
  calculateMascotActivityScore,
  calculateMascotAverageDailySteps,
  calculateMascotJourneyForecast,
  createInitialMascotProgress,
  mascotStageForAverageDailySteps,
  mascotStageForFitnessLevel,
  mascotStageForRecentActivity,
  normalizeMascotProgress,
  type MascotActivityDay,
  type MascotProgress,
} from '../src/domain/mascot';

function activityDay(
  date: string,
  stepCount: number,
  overrides: Partial<MascotActivityDay> = {},
): MascotActivityDay {
  return {
    date,
    stepCount,
    goal: 4_000,
    source: 'mock',
    lastSyncedAt: `${date}T20:00:00.000Z`,
    ...overrides,
  };
}

/** 2026-08-15 için kapanmış son 7 gün, en yeniden en eskiye. */
const closedWeek = [
  '2026-08-14',
  '2026-08-13',
  '2026-08-12',
  '2026-08-11',
  '2026-08-10',
  '2026-08-09',
  '2026-08-08',
];

describe('brokoli maskot haftalık 10.000 adım formları', () => {
  it('7 günlük pencerede yedi sıralı form tanımlar ve en zayıf form 10.000 adımdır', () => {
    expect(MASCOT_ACTIVITY_WINDOW_DAYS).toBe(7);
    expect(MASCOT_FULL_FORM_DAILY_STEPS).toBe(10_000);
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

  it('yeni hesabı en dolgun formdan başlatır', () => {
    expect(mascotStageForRecentActivity([], '2026-08-15')).toMatchObject({
      id: 'very-plump',
      level: 1,
    });
  });

  it('ortalama günlük adım eşiklerini doğru forma dönüştürür', () => {
    expect(mascotStageForAverageDailySteps(0).id).toBe('very-plump');
    expect(mascotStageForAverageDailySteps(1_500).id).toBe('plump');
    expect(mascotStageForAverageDailySteps(3_000).id).toBe('soft');
    expect(mascotStageForAverageDailySteps(4_500).id).toBe('balanced');
    expect(mascotStageForAverageDailySteps(6_000).id).toBe('active');
    expect(mascotStageForAverageDailySteps(8_000).id).toBe('fit');
    expect(mascotStageForAverageDailySteps(9_999).id).toBe('fit');
    expect(mascotStageForAverageDailySteps(10_000).id).toBe('very-fit');
  });

  it('bir hafta boyunca günde 10.000 adım en zayıf formu açar', () => {
    const history = closedWeek.map((date) => activityDay(date, 10_000));

    expect(calculateMascotAverageDailySteps(history, '2026-08-15')).toBe(
      10_000,
    );
    expect(mascotStageForRecentActivity(history, '2026-08-15').id).toBe(
      'very-fit',
    );
  });

  it('daha çok adım daha zayıf form demektir, kişisel hedef sonucu değiştirmez', () => {
    const lowGoalUser = closedWeek.map((date) =>
      activityDay(date, 2_000, { goal: 2_000 }),
    );
    const sixK = closedWeek.map((date) => activityDay(date, 6_000));
    const eightK = closedWeek.map((date) => activityDay(date, 8_000));

    // Eskiden 2.000 adım hedefi tamamlayan "çok fit" oluyordu.
    expect(mascotStageForRecentActivity(lowGoalUser, '2026-08-15').id).toBe(
      'plump',
    );
    expect(mascotStageForRecentActivity(sixK, '2026-08-15').id).toBe('active');
    expect(mascotStageForRecentActivity(eightK, '2026-08-15').id).toBe('fit');
  });

  it('10.000 adımın üstü ek puan vermez', () => {
    const history = [
      activityDay('2026-08-14', 70_000),
      ...closedWeek.slice(1).map((date) => activityDay(date, 0)),
    ];

    expect(calculateMascotAverageDailySteps(history, '2026-08-15')).toBeCloseTo(
      10_000 / 7,
    );
    expect(calculateMascotActivityScore(history, '2026-08-15')).toBeCloseTo(
      1 / 7,
    );
  });

  it('bugünü, güvenilmeyen okumaları ve 7 günden eski günleri dışlar', () => {
    const history = [
      activityDay('2026-08-15', 10_000),
      activityDay('2026-08-14', 10_000, {
        source: 'unknown',
        lastSyncedAt: null,
      }),
      activityDay('2026-08-07', 10_000),
      activityDay('2026-07-01', 10_000),
    ];

    expect(calculateMascotAverageDailySteps(history, '2026-08-15')).toBe(0);
  });

  it('her 10.000 adımlık günde bir kademe incelir', () => {
    let progress: MascotProgress = {
      ...createInitialMascotProgress(),
      lastEvaluatedDate: '2026-08-07',
    };
    const history: MascotActivityDay[] = [];
    const stages: string[] = [];

    for (const date of [...closedWeek].reverse()) {
      history.push(activityDay(date, 10_000));
      const nextDate = new Date(`${date}T12:00:00Z`);
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);
      progress = advanceMascotProgress(
        history,
        nextDate.toISOString().slice(0, 10),
        progress,
      );
      stages.push(progress.currentStageId);
    }

    expect(stages).toEqual([
      'very-plump',
      'plump',
      'soft',
      'balanced',
      'active',
      'fit',
      'very-fit',
    ]);
    expect(progress.bestStageId).toBe('very-fit');
  });

  it('aynı gün tekrar değerlendirmede ikinci bir kademe atlamaz', () => {
    const history = closedWeek.map((date) => activityDay(date, 10_000));
    const start: MascotProgress = {
      ...createInitialMascotProgress(),
      lastEvaluatedDate: '2026-08-14',
    };

    const first = advanceMascotProgress(history, '2026-08-15', start);
    const duplicate = advanceMascotProgress(history, '2026-08-15', first);
    const nextDay = advanceMascotProgress(history, '2026-08-16', duplicate);

    expect(first.currentStageId).toBe('plump');
    expect(duplicate).toEqual(first);
    expect(nextDay.currentStageId).toBe('soft');
  });

  it('gün içinde sonradan içe aktarılan geçmişi aynı gün yansıtır', () => {
    const start: MascotProgress = {
      currentStageId: 'soft',
      bestStageId: 'soft',
      lastEvaluatedDate: '2026-08-14',
    };

    // Açılışta geçmiş henüz yok: hedef "very-plump", form bir kademe geriler.
    const beforeImport = advanceMascotProgress([], '2026-08-15', start);
    expect(beforeImport.currentStageId).toBe('plump');

    // Health Connect haftayı getirince form aynı gün yeniden hesaplanır.
    const imported = closedWeek.map((date) => activityDay(date, 10_000));
    const afterImport = advanceMascotProgress(
      imported,
      '2026-08-15',
      beforeImport,
    );
    expect(afterImport.currentStageId).toBe('balanced');
    expect(afterImport.lastEvaluatedDate).toBe('2026-08-15');
  });

  it('yürünmeyen günlerde haftadan haftaya geriler, en iyi formu korur', () => {
    const lazyWeek = closedWeek.map((date, index) =>
      activityDay(date, index < 2 ? 0 : 10_000),
    );
    const veryFit: MascotProgress = {
      currentStageId: 'very-fit',
      bestStageId: 'very-fit',
      lastEvaluatedDate: '2026-08-14',
    };

    const declined = advanceMascotProgress(lazyWeek, '2026-08-15', veryFit);

    expect(mascotStageForRecentActivity(lazyWeek, '2026-08-15').id).toBe(
      'active',
    );
    expect(declined.currentStageId).toBe('fit');
    expect(declined.bestStageId).toBe('very-fit');
  });

  it('eski kayıtlı ilerlemeyi bozmadan okur', () => {
    expect(
      normalizeMascotProgress({
        currentStageId: 'fit',
        bestStageId: 'very-fit',
        lastEvaluatedDate: '2026-08-14',
      }),
    ).toEqual({
      currentStageId: 'fit',
      bestStageId: 'very-fit',
      lastEvaluatedDate: '2026-08-14',
    });
  });

  it('fitnessLevel değerini güvenli biçimde 1-7 aralığına sınırlar', () => {
    expect(mascotStageForFitnessLevel(-20).id).toBe('very-plump');
    expect(mascotStageForFitnessLevel(4).id).toBe('balanced');
    expect(mascotStageForFitnessLevel(99).id).toBe('very-fit');
    expect(mascotStageForFitnessLevel(Number.NaN).id).toBe('balanced');
  });

  it('hedef form için gereken 10.000 adımlık günleri ve tarihi hesaplar', () => {
    const forecast = calculateMascotJourneyForecast(
      [],
      '2026-08-10',
      'very-plump',
      'very-fit',
    );

    expect(forecast.goalDaysRemaining).toBe(7);
    expect(forecast.projectedDate).toBe('2026-08-17');
    expect(forecast.progress).toBe(0);
    expect(forecast.isComplete).toBe(false);
  });

  it('seçilen haftalık tempoya göre tahmini takvim tarihini değiştirir', () => {
    const forecastAt = (days: number) =>
      calculateMascotJourneyForecast([], '2026-08-10', 'very-plump', 'fit', days);

    expect(forecastAt(7).goalDaysRemaining).toBe(6);
    expect(forecastAt(7).calendarDaysRemaining).toBe(6);
    expect(forecastAt(5).calendarDaysRemaining).toBe(9);
    expect(forecastAt(3).calendarDaysRemaining).toBe(14);
    expect(forecastAt(3).projectedDate).toBe('2026-08-24');
  });

  it('yüksek ortalamada günde tek kademe sınırını tahmine katar', () => {
    const history = closedWeek.map((date) => activityDay(date, 10_000));
    const forecast = calculateMascotJourneyForecast(
      history,
      '2026-08-15',
      'very-plump',
      'fit',
    );

    expect(forecast.currentAverageSteps).toBe(10_000);
    expect(forecast.goalDaysRemaining).toBe(5);
    expect(forecast.progress).toBeLessThan(1);
  });

  it('ulaşılmış hedefi tamamlanmış sayar', () => {
    const forecast = calculateMascotJourneyForecast(
      [],
      '2026-08-15',
      'very-fit',
      'fit',
    );

    expect(forecast.isComplete).toBe(true);
    expect(forecast.progress).toBe(1);
  });
});
