import type { Achievement, ActivityLevel } from '../domain/models';

export const DEFAULT_DAILY_STEP_GOAL = 4_000;
export const DAILY_STEP_GOAL_OPTIONS = [
  2_000,
  4_000,
  6_000,
  8_000,
  10_000,
] as const;
export const CUSTOM_STEP_GOAL_MIN = 500;
export const CUSTOM_STEP_GOAL_MAX = 100_000;

export const ACTIVITY_LEVEL_GOALS: Readonly<Record<ActivityLevel, number>> = {
  veryLow: 2_000,
  occasional: 4_000,
  regular: 6_000,
  veryActive: 8_000,
};

export const DEFAULT_STRIDE_LENGTH_METERS = 0.75;
export const DEFAULT_WALKING_CADENCE_STEPS_PER_MINUTE = 100;
export const COMPLETE_WEEK_GOAL_DAYS = 7;

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-1000-steps',
    title: 'İlk 1.000 Adım',
    description: 'Bir günde 1.000 adıma ulaş.',
    metric: 'dailySteps',
    threshold: 1_000,
  },
  {
    id: 'first-daily-goal',
    title: 'İlk Hedef',
    description: 'İlk günlük adım hedefini tamamla.',
    metric: 'completedGoals',
    threshold: 1,
  },
  {
    id: 'three-day-streak',
    title: 'Üç Gün Yan Yana',
    description: '3 günlük yürüyüş serisine ulaş.',
    metric: 'dailyStreak',
    threshold: 3,
  },
  {
    id: 'seven-day-streak',
    title: 'Bir Haftalık Ritim',
    description: '7 günlük yürüyüş serisine ulaş.',
    metric: 'dailyStreak',
    threshold: 7,
  },
  {
    id: 'ten-thousand-step-day',
    title: '10.000 Adımlık Gün',
    description: 'Bir günde 10.000 adım at.',
    metric: 'dailySteps',
    threshold: 10_000,
  },
  {
    id: 'total-50000-steps',
    title: '50.000 Adım',
    description: 'Toplam 50.000 adıma ulaş.',
    metric: 'totalSteps',
    threshold: 50_000,
  },
  {
    id: 'total-100000-steps',
    title: '100.000 Adım',
    description: 'Toplam 100.000 adıma ulaş.',
    metric: 'totalSteps',
    threshold: 100_000,
  },
  {
    id: 'total-500000-steps',
    title: '500.000 Adım',
    description: 'Toplam 500.000 adıma ulaş.',
    metric: 'totalSteps',
    threshold: 500_000,
  },
  {
    id: 'morning-walk',
    title: 'Güne Hareketle Başla',
    description: 'Sabah yürüyüşü yap.',
    metric: 'morningWalks',
    threshold: 1,
  },
  {
    id: 'evening-walk',
    title: 'Akşam Gezintisi',
    description: 'Akşam yürüyüşü yap.',
    metric: 'eveningWalks',
    threshold: 1,
  },
  {
    id: 'complete-week',
    title: 'Haftanın Her Günü',
    description: 'Aynı hafta içinde her gün hedefini tamamla.',
    metric: 'completeWeeks',
    threshold: 1,
  },
] as const;

export const STORE_STORAGE_VERSION = 1;
