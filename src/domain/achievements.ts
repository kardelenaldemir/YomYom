import { ACHIEVEMENTS } from '../config/game';
import type {
  Achievement,
  AchievementMetrics,
  UserAchievement,
} from './models';

export interface AchievementEvaluation {
  records: UserAchievement[];
  newlyUnlocked: UserAchievement[];
}

export function getAchievementMetricValue(
  achievement: Achievement,
  metrics: AchievementMetrics,
): number {
  return Math.max(0, metrics[achievement.metric]);
}

export function calculateAchievementProgress(
  achievement: Achievement,
  metrics: AchievementMetrics,
): number {
  return Math.min(
    achievement.threshold,
    getAchievementMetricValue(achievement, metrics),
  );
}

export function evaluateAchievements(
  userId: string,
  metrics: AchievementMetrics,
  current: readonly UserAchievement[],
  achievements: readonly Achievement[] = ACHIEVEMENTS,
  evaluatedAt: string = new Date().toISOString(),
): AchievementEvaluation {
  const byAchievement = new Map(
    current.map((record) => [record.achievementId, record]),
  );
  const records: UserAchievement[] = [];
  const newlyUnlocked: UserAchievement[] = [];

  for (const achievement of achievements) {
    const existing = byAchievement.get(achievement.id);
    const progress = Math.max(
      existing?.progress ?? 0,
      calculateAchievementProgress(achievement, metrics),
    );
    const unlockedAt =
      existing?.unlockedAt ??
      (progress >= achievement.threshold ? evaluatedAt : null);
    const record: UserAchievement = {
      id: existing?.id ?? `user-achievement:${userId}:${achievement.id}`,
      userId,
      achievementId: achievement.id,
      progress,
      unlockedAt,
      claimedAt: existing?.claimedAt ?? null,
    };

    records.push(record);
    if (!existing?.unlockedAt && unlockedAt) {
      newlyUnlocked.push(record);
    }
  }

  return { records, newlyUnlocked };
}
