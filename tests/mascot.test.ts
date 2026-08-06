import { describe, expect, it } from 'vitest';

import {
  MASCOT_STAGE_IDS,
  calculateMascotActivityScore,
  mascotStageForFitnessLevel,
  mascotStageForRecentActivity,
  type MascotActivityDay,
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

const closedWeek = [
  '2026-08-01',
  '2026-08-02',
  '2026-08-03',
  '2026-08-04',
  '2026-08-05',
  '2026-08-06',
  '2026-08-07',
];

describe('brokoli maskot hareket formları', () => {
  it('yedi sıralı form tanımlar', () => {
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

  it('geçmiş veri yoksa (yeni hesap) en zayıf formdan başlar', () => {
    expect(mascotStageForRecentActivity([], '2026-08-08')).toMatchObject({
      id: 'very-plump',
      level: 1,
    });
  });

  it('son yedi kapalı günün hareketine göre en düşük ve en yüksek formları seçer', () => {
    const quietWeek = closedWeek.map((date) => activityDay(date, 0));
    const activeWeek = closedWeek.map((date) => activityDay(date, 1));

    expect(mascotStageForRecentActivity(quietWeek, '2026-08-08').id).toBe(
      'very-plump',
    );
    expect(mascotStageForRecentActivity(activeWeek, '2026-08-08').id).toBe(
      'very-fit',
    );
  });

  it('iki haftalık hedef başarısını üçüncü haftanın başına taşır', () => {
    const activeFortnight = [
      ...closedWeek,
      '2026-08-08',
      '2026-08-09',
      '2026-08-10',
      '2026-08-11',
      '2026-08-12',
      '2026-08-13',
      '2026-08-14',
    ].map((date) => activityDay(date, 1));

    expect(
      mascotStageForRecentActivity(activeFortnight, '2026-08-15'),
    ).toMatchObject({
      id: 'very-fit',
      level: 7,
    });
  });

  it('bugünü ve güvenilmeyen okumaları kullanıcı aleyhine saymaz', () => {
    const ignoredDays = [
      activityDay('2026-08-08', 0),
      activityDay('2026-08-07', 0, {
        source: 'unknown',
        lastSyncedAt: null,
      }),
    ];

    expect(calculateMascotActivityScore(ignoredDays, '2026-08-08')).toBe(0.5);
    expect(mascotStageForRecentActivity(ignoredDays, '2026-08-08').id).toBe(
      'balanced',
    );
  });

  it('fitnessLevel değerini güvenli biçimde 1-7 aralığına sınırlar', () => {
    expect(mascotStageForFitnessLevel(-20).id).toBe('very-plump');
    expect(mascotStageForFitnessLevel(4).id).toBe('balanced');
    expect(mascotStageForFitnessLevel(99).id).toBe('very-fit');
    expect(mascotStageForFitnessLevel(Number.NaN).id).toBe('balanced');
  });
});
