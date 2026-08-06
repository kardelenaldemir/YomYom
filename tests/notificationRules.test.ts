import { describe, expect, it } from 'vitest';

import {
  getCrossedProgressMilestones,
  isWithinQuietHours,
  moveOutsideQuietHours,
} from '../src/domain/notificationRules';

const quietHours = {
  enabled: true,
  start: '22:00',
  end: '08:00',
};

describe('bildirim eşikleri', () => {
  it('%50 ve %75 eşiklerini yalnızca yukarı geçerken döndürür', () => {
    expect(getCrossedProgressMilestones(1_900, 2_100, 4_000)).toEqual([50]);
    expect(getCrossedProgressMilestones(2_100, 3_100, 4_000)).toEqual([75]);
    expect(getCrossedProgressMilestones(3_100, 3_500, 4_000)).toEqual([]);
  });

  it('tek okumada geçilen bütün eşikleri yakalar', () => {
    expect(getCrossedProgressMilestones(0, 3_200, 4_000)).toEqual([50, 75]);
  });
});

describe('sessiz saatler', () => {
  it('gece yarısını aşan aralığı doğru tanır', () => {
    expect(isWithinQuietHours(new Date(2026, 7, 6, 23, 0), quietHours)).toBe(true);
    expect(isWithinQuietHours(new Date(2026, 7, 7, 7, 59), quietHours)).toBe(true);
    expect(isWithinQuietHours(new Date(2026, 7, 7, 8, 0), quietHours)).toBe(false);
    expect(isWithinQuietHours(new Date(2026, 7, 7, 18, 0), quietHours)).toBe(false);
  });

  it('sessiz saatteki bildirimi ilk izin verilen saate taşır', () => {
    const lateNight = moveOutsideQuietHours(
      new Date(2026, 7, 6, 23, 30),
      quietHours,
    );
    const earlyMorning = moveOutsideQuietHours(
      new Date(2026, 7, 7, 6, 30),
      quietHours,
    );

    expect(lateNight).toEqual(new Date(2026, 7, 7, 8, 0));
    expect(earlyMorning).toEqual(new Date(2026, 7, 7, 8, 0));
  });
});
