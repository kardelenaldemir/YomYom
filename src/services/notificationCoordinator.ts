import type {
  Achievement,
  MascotStageId,
  NotificationPreference,
  ScheduledNotification,
} from '@/domain';
import {
  getCrossedProgressMilestones,
  isDailyReminderInsideQuietHours,
  moveOutsideQuietHours,
} from '@/domain/notificationRules';
import { notificationStore } from '@/stores/notificationStore';

import {
  cancelAllYomYomNotifications,
  cancelScheduledNotificationKinds,
  getLocalNotificationPermission,
  NotificationServiceError,
  scheduleAchievementNotification,
  scheduleDailyGoalReminder,
  scheduleDailyStreakReminder,
  scheduleGoalProgressReminder,
  type NotificationScheduleKind,
} from './notifications';

const DEFAULT_GOAL_REMINDER = { hour: 18, minute: 0 } as const;
const DEFAULT_STREAK_REMINDER = { hour: 20, minute: 0 } as const;

export interface StepProgressNotificationEvent {
  date: string;
  previousSteps: number;
  currentSteps: number;
  goal: number;
}

export interface JourneyNotificationContext {
  currentStreak: number;
  goalDaysRemaining: number;
  targetStageId: MascotStageId;
  weeklyTargetDays: number;
  weeklyCompletedDays: number;
  weeklyDaysRemaining: number;
  weeklyStreak: number;
}

function parseReminderTime(value: string | undefined): {
  hour: number;
  minute: number;
} {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!match) return DEFAULT_GOAL_REMINDER;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return DEFAULT_GOAL_REMINDER;
  }
  return { hour, minute };
}

function outsideQuietHours(
  time: { hour: number; minute: number },
  preferences: NotificationPreference,
): { hour: number; minute: number } {
  if (
    !isDailyReminderInsideQuietHours(
      time.hour,
      time.minute,
      preferences.quietHours,
    )
  ) {
    return time;
  }

  const sample = moveOutsideQuietHours(
    new Date(2026, 0, 1, time.hour, time.minute, 0, 0),
    preferences.quietHours,
  );
  return { hour: sample.getHours(), minute: sample.getMinutes() };
}

function nextDailyOccurrence(
  time: { hour: number; minute: number },
  now: Date = new Date(),
): Date {
  const result = new Date(now);
  result.setHours(time.hour, time.minute, 0, 0);
  if (result.getTime() <= now.getTime()) {
    result.setDate(result.getDate() + 1);
  }
  return result;
}

function recordScheduled(
  id: string,
  kind: NotificationScheduleKind,
  scheduledFor: Date,
): void {
  notificationStore.getState().recordScheduledNotification({
    id,
    kind,
    scheduledFor: scheduledFor.toISOString(),
    createdAt: new Date().toISOString(),
  });
}

function removeRecordedKinds(kinds: readonly NotificationScheduleKind[]): void {
  const kindSet = new Set(kinds);
  const state = notificationStore.getState();
  for (const notification of state.scheduledNotifications) {
    if (kindSet.has(notification.kind)) {
      state.removeScheduledNotification(notification.id);
    }
  }
}

async function reconcileNow(
  preferences: NotificationPreference,
  hasActiveStreak: boolean,
  journey?: JourneyNotificationContext,
): Promise<void> {
  if (!preferences.enabled) {
    await cancelAllYomYomNotifications();
    notificationStore.getState().clearScheduledNotifications();
    return;
  }

  const permission = await getLocalNotificationPermission();
  if (!permission.canSchedule) {
    throw new NotificationServiceError(
      'permission-required',
      'Hatırlatma planlamak için bildirim izni gerekir.',
    );
  }

  await cancelScheduledNotificationKinds(['goalReminder', 'streak']);
  removeRecordedKinds(['goalReminder', 'streak']);

  if (!preferences.progressUpdates) {
    await cancelScheduledNotificationKinds(['progress']);
  }
  if (!preferences.achievementUpdates) {
    await cancelScheduledNotificationKinds(['achievement']);
  }

  if (preferences.goalReminders) {
    const goalTime = outsideQuietHours(
      parseReminderTime(preferences.reminderTimes[0]),
      preferences,
    );
    const id = await scheduleDailyGoalReminder(goalTime);
    recordScheduled(id, 'goalReminder', nextDailyOccurrence(goalTime));
  }

  const shouldScheduleRhythmReminder =
    (preferences.streakReminders && hasActiveStreak) ||
    (preferences.journeyUpdates &&
      Boolean(journey?.goalDaysRemaining) &&
      Boolean(journey?.weeklyDaysRemaining));

  if (shouldScheduleRhythmReminder) {
    const streakTime = outsideQuietHours(
      DEFAULT_STREAK_REMINDER,
      preferences,
    );
    const id = await scheduleDailyStreakReminder({
      ...streakTime,
      currentStreak: journey?.currentStreak ?? (hasActiveStreak ? 1 : 0),
      goalDaysRemaining: journey?.goalDaysRemaining,
      targetStageId: journey?.targetStageId,
      weeklyTargetDays: journey?.weeklyTargetDays,
      weeklyCompletedDays: journey?.weeklyCompletedDays,
      weeklyDaysRemaining: journey?.weeklyDaysRemaining,
      weeklyStreak: journey?.weeklyStreak,
    });
    recordScheduled(id, 'streak', nextDailyOccurrence(streakTime));
  }
}

let reconciliationQueue: Promise<void> = Promise.resolve();
let lastReconciliationSignature: string | null = null;
let queuedReconciliationSignature: string | null = null;

export function reconcileNotificationSchedules(
  preferences: NotificationPreference,
  hasActiveStreak: boolean,
  journey?: JourneyNotificationContext,
): Promise<void> {
  const signature = JSON.stringify({
    enabled: preferences.enabled,
    goalReminders: preferences.goalReminders,
    progressUpdates: preferences.progressUpdates,
    streakReminders: preferences.streakReminders,
    journeyUpdates: preferences.journeyUpdates,
    achievementUpdates: preferences.achievementUpdates,
    reminderTimes: preferences.reminderTimes,
    quietHours: preferences.quietHours,
    hasActiveStreak,
    journey,
  });
  if (
    signature === lastReconciliationSignature ||
    signature === queuedReconciliationSignature
  ) {
    return reconciliationQueue;
  }

  queuedReconciliationSignature = signature;
  const operation = reconciliationQueue
    .catch(() => undefined)
    .then(() => reconcileNow(preferences, hasActiveStreak, journey))
    .then(() => {
      lastReconciliationSignature = signature;
    })
    .finally(() => {
      if (queuedReconciliationSignature === signature) {
        queuedReconciliationSignature = null;
      }
    });
  reconciliationQueue = operation.catch(() => undefined);
  return operation;
}

export async function disableAllNotifications(): Promise<void> {
  await cancelAllYomYomNotifications();
  notificationStore.getState().clearScheduledNotifications();
  lastReconciliationSignature = null;
  queuedReconciliationSignature = null;
}

export async function notifyCrossedProgressMilestones(
  event: StepProgressNotificationEvent,
): Promise<void> {
  const state = notificationStore.getState();
  const preferences = state.preferences;
  if (!preferences.enabled || !preferences.progressUpdates) return;

  const milestones = getCrossedProgressMilestones(
    event.previousSteps,
    event.currentSteps,
    event.goal,
  ).filter(
    (milestone) =>
      !state.scheduledNotifications.some(
        (notification) =>
          notification.id ===
          `yomyom:progress:${event.date}:${milestone}`,
      ),
  );

  for (const [index, milestone] of milestones.entries()) {
    const identifier = `yomyom:progress:${event.date}:${milestone}`;
    const requestedAt = new Date(Date.now() + 1_000 + index * 5_000);
    const scheduledAt = moveOutsideQuietHours(
      requestedAt,
      preferences.quietHours,
    );
    await scheduleGoalProgressReminder({
      at: scheduledAt,
      currentSteps: event.currentSteps,
      goal: event.goal,
      identifier,
    });
    recordScheduled(identifier, 'progress', scheduledAt);
  }
}

export async function notifyUnlockedAchievements(
  achievements: readonly Achievement[],
): Promise<void> {
  const state = notificationStore.getState();
  const preferences = state.preferences;
  if (!preferences.enabled || !preferences.achievementUpdates) return;

  const pending = achievements.filter(
    (achievement) =>
      !state.scheduledNotifications.some(
        (notification) =>
          notification.id === `yomyom:achievement:${achievement.id}`,
      ),
  );

  for (const [index, achievement] of pending.entries()) {
    const identifier = `yomyom:achievement:${achievement.id}`;
    const requestedAt = new Date(Date.now() + 1_000 + index * 5_000);
    const scheduledAt = moveOutsideQuietHours(
      requestedAt,
      preferences.quietHours,
    );
    await scheduleAchievementNotification({
      achievement,
      at: scheduledAt,
      identifier,
    });
    recordScheduled(identifier, 'achievement', scheduledAt);
  }
}

export function scheduledNotificationKinds(): NotificationScheduleKind[] {
  return [
    ...new Set(
      notificationStore
        .getState()
        .scheduledNotifications.map(
          (notification: ScheduledNotification) => notification.kind,
        ),
    ),
  ];
}
