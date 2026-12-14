import type { NotificationPermissionsStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import type {
  Achievement,
  AppLanguage,
  MascotStageId,
  ScheduledNotification,
} from '@/domain';
import { achievementEnglish, mascotEnglish } from '@/i18n/catalog';
import { localeForLanguage, translate } from '@/i18n';
import { settingsStore } from '@/stores/settingsStore';

type NotificationsModule = typeof import('expo-notifications');

export const STEP_GOAL_NOTIFICATION_CHANNEL_ID = 'step-goal-reminders';

const LEGACY_GOAL_REMINDER_KIND = 'step-goal-reminder';

export type NotificationScheduleKind = ScheduledNotification['kind'];

const notificationDataKinds: Record<NotificationScheduleKind, string> = {
  goalReminder: 'goalReminder',
  progress: 'progress',
  streak: 'streak',
  achievement: 'achievement',
};

export type NotificationPermissionState =
  | 'granted'
  | 'provisional'
  | 'denied'
  | 'undetermined'
  | 'unsupported';

export interface NotificationPermissionSnapshot {
  status: NotificationPermissionState;
  canSchedule: boolean;
  canAskAgain: boolean;
}

export interface GoalReminderMessage {
  title: string;
  body: string;
}

export interface DailyGoalReminderOptions {
  hour: number;
  minute: number;
}

export interface DailyJourneyReminderOptions extends DailyGoalReminderOptions {
  currentStreak?: number;
  goalDaysRemaining?: number;
  targetStageId?: MascotStageId;
  weeklyTargetDays?: number;
  weeklyCompletedDays?: number;
  weeklyDaysRemaining?: number;
  weeklyStreak?: number;
}

export interface GoalProgressReminderOptions {
  at: Date;
  currentSteps: number;
  goal: number;
  identifier?: string;
}

export interface AchievementNotificationOptions {
  achievement: Achievement;
  at: Date;
  identifier?: string;
}

export type NotificationServiceErrorCode =
  | 'unsupported-platform'
  | 'permission-required'
  | 'invalid-reminder-time'
  | 'invalid-step-progress';

export class NotificationServiceError extends Error {
  readonly code: NotificationServiceErrorCode;

  constructor(code: NotificationServiceErrorCode, message: string) {
    super(message);
    this.name = 'NotificationServiceError';
    this.code = code;
  }
}

let handlerConfigured = false;
let notificationsModulePromise: Promise<NotificationsModule> | null = null;

function isSupportedPlatform(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

function unsupportedPermissionSnapshot(): NotificationPermissionSnapshot {
  return {
    status: 'unsupported',
    canSchedule: false,
    canAskAgain: false,
  };
}

async function getNotificationsModule(): Promise<NotificationsModule | null> {
  if (!isSupportedPlatform()) {
    return null;
  }

  notificationsModulePromise ??= import('expo-notifications');
  return notificationsModulePromise;
}

function mapPermission(
  Notifications: NotificationsModule,
  permission: NotificationPermissionsStatus,
): NotificationPermissionSnapshot {
  const iosStatus = permission.ios?.status;

  if (
    iosStatus === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === Notifications.IosAuthorizationStatus.EPHEMERAL
  ) {
    return {
      status: 'provisional',
      canSchedule: true,
      canAskAgain: permission.canAskAgain,
    };
  }

  if (
    permission.granted ||
    iosStatus === Notifications.IosAuthorizationStatus.AUTHORIZED
  ) {
    return {
      status: 'granted',
      canSchedule: true,
      canAskAgain: permission.canAskAgain,
    };
  }

  if (
    permission.status === 'undetermined' ||
    iosStatus === Notifications.IosAuthorizationStatus.NOT_DETERMINED
  ) {
    return {
      status: 'undetermined',
      canSchedule: false,
      canAskAgain: permission.canAskAgain,
    };
  }

  return {
    status: 'denied',
    canSchedule: false,
    canAskAgain: permission.canAskAgain,
  };
}

/**
 * Configures foreground presentation and the Android channel. This function
 * does not request permission and is safe to call more than once.
 */
export async function configureLocalNotifications(): Promise<void> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return;
  }

  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerConfigured = true;
  }

  if (Platform.OS === 'android') {
    const language = settingsStore.getState().language;
    await Notifications.setNotificationChannelAsync(
      STEP_GOAL_NOTIFICATION_CHANNEL_ID,
      {
        name: translate(language, 'Step goal reminders'),
        description: translate(language, 'Supportive reminders about your daily walking goal'),
        importance: Notifications.AndroidImportance.DEFAULT,
        enableVibrate: true,
        vibrationPattern: [0, 180],
        lightColor: '#2F7D4A',
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PRIVATE,
        showBadge: false,
        // `sound` anahtarı hiç verilmezse native taraf sistem varsayılan
        // sesini kullanır (bkz. AndroidXNotificationsChannelManager). String
        // olarak 'default' vermek onu bir dosya adı sanıp arıyor ve
        // bulamayınca her açılışta uyarı basıyordu.
      },
    );
  }
}

export async function getLocalNotificationPermission(): Promise<NotificationPermissionSnapshot> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return unsupportedPermissionSnapshot();
  }

  await configureLocalNotifications();
  return mapPermission(Notifications, await Notifications.getPermissionsAsync());
}

/**
 * Opens the system notification prompt. Keep this tied to an explicit user
 * choice in onboarding/settings rather than calling it at module import.
 */
export async function requestLocalNotificationPermission(): Promise<NotificationPermissionSnapshot> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return unsupportedPermissionSnapshot();
  }

  await configureLocalNotifications();
  const permission = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: false,
      allowSound: true,
    },
  });
  return mapPermission(Notifications, permission);
}

function normalizeStepValue(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new NotificationServiceError(
      'invalid-step-progress',
      `${fieldName} sıfır veya daha büyük bir sayı olmalıdır.`,
    );
  }

  return Math.floor(value);
}

/**
 * Generates only neutral/supportive language. It never attributes sadness,
 * blame, laziness, weight, or failure to the user.
 */
export function buildSupportiveGoalMessage(
  currentStepsInput: number,
  goalInput: number,
  language: AppLanguage = 'tr',
): GoalReminderMessage {
  const currentSteps = normalizeStepValue(currentStepsInput, 'currentSteps');
  const goal = normalizeStepValue(goalInput, 'goal');

  if (goal === 0) {
    throw new NotificationServiceError(
      'invalid-step-progress',
      'goal sıfırdan büyük olmalıdır.',
    );
  }

  const remaining = Math.max(0, goal - currentSteps);
  const progress = currentSteps / goal;

  if (remaining === 0) {
    return {
      title: translate(language, 'Today’s goal is complete! 🎉'),
      body: translate(language, 'If you like, you can enjoy another walk later today.'),
    };
  }

  if (progress >= 0.75) {
    return {
      title: translate(language, 'Your goal is very close 🌿'),
      body: translate(language, 'You completed {percent}% of today’s goal. {remaining} steps left.', {
        percent: Math.min(99, Math.floor(progress * 100)),
        remaining: remaining.toLocaleString(localeForLanguage(language)),
      }),
    };
  }

  if (progress >= 0.5) {
    return {
      title: translate(language, 'You’re more than halfway there'),
      body: translate(language, 'You walked {steps} steps today. You can continue with a short walk.', {
        steps: currentSteps.toLocaleString(localeForLanguage(language)),
      }),
    };
  }

  if (currentSteps > 0) {
    return {
      title: translate(language, 'Every step means progress'),
      body: translate(language, 'You walked {steps} steps today. Continue with a short walk when you’re ready.', {
        steps: currentSteps.toLocaleString(localeForLanguage(language)),
      }),
    };
  }

  return {
    title: translate(language, 'How about a short walk?'),
    body: translate(language, 'Start with a short walk when you’re ready. Every step matters.'),
  };
}

async function assertCanSchedule(): Promise<NotificationsModule> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    throw new NotificationServiceError(
      'unsupported-platform',
      'Yerel bildirimler bu platformda desteklenmiyor.',
    );
  }

  const permission = await getLocalNotificationPermission();
  if (!permission.canSchedule) {
    throw new NotificationServiceError(
      'permission-required',
      'Hatırlatma planlamak için bildirim izni gerekir.',
    );
  }

  return Notifications;
}

function assertDailyTime(hour: number, minute: number): void {
  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    throw new NotificationServiceError(
      'invalid-reminder-time',
      'Hatırlatma saati 00:00 ile 23:59 arasında olmalıdır.',
    );
  }
}

function notificationKindFromData(value: unknown): NotificationScheduleKind | null {
  if (value === LEGACY_GOAL_REMINDER_KIND) return 'goalReminder';
  if (value === notificationDataKinds.goalReminder) return 'goalReminder';
  if (value === notificationDataKinds.progress) return 'progress';
  if (value === notificationDataKinds.streak) return 'streak';
  if (value === notificationDataKinds.achievement) return 'achievement';
  return null;
}

function dailyTrigger(
  Notifications: NotificationsModule,
  hour: number,
  minute: number,
) {
  return {
    type: Notifications.SchedulableTriggerInputTypes.DAILY,
    hour,
    minute,
    ...(Platform.OS === 'android'
      ? { channelId: STEP_GOAL_NOTIFICATION_CHANNEL_ID }
      : {}),
  } as const;
}

function datedTrigger(Notifications: NotificationsModule, date: Date) {
  return {
    type: Notifications.SchedulableTriggerInputTypes.DATE,
    date,
    ...(Platform.OS === 'android'
      ? { channelId: STEP_GOAL_NOTIFICATION_CHANNEL_ID }
      : {}),
  } as const;
}

/**
 * Schedules a generic repeating reminder so its copy cannot become stale when
 * the user's step count changes after scheduling.
 */
export async function scheduleDailyGoalReminder(
  options: DailyGoalReminderOptions,
): Promise<string> {
  assertDailyTime(options.hour, options.minute);
  const Notifications = await assertCanSchedule();
  const language = settingsStore.getState().language;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: translate(language, 'Ready for a short walk? 🌿'),
      body: translate(language, 'When you’re ready, take a short walk toward today’s goal.'),
      // Android 8+ bu alanı yok sayar, sesi kanaldan alır (bkz.
      // STEP_GOAL_NOTIFICATION_CHANNEL_ID); burada set etmek yalnızca
      // "Custom sound 'default' not found" uyarısına yol açıyordu.
      ...(Platform.OS === 'ios' ? { sound: 'default' as const } : {}),
      data: {
        kind: notificationDataKinds.goalReminder,
        schedule: 'daily',
      },
    },
    trigger: dailyTrigger(Notifications, options.hour, options.minute),
  });
}

export async function scheduleDailyStreakReminder(
  options: DailyJourneyReminderOptions,
): Promise<string> {
  assertDailyTime(options.hour, options.minute);
  const Notifications = await assertCanSchedule();
  const language = settingsStore.getState().language;
  const goalDaysRemaining = Math.max(
    0,
    Math.floor(options.goalDaysRemaining ?? 0),
  );
  const currentStreak = Math.max(0, Math.floor(options.currentStreak ?? 0));
  const weeklyTargetDays = Math.min(
    7,
    Math.max(1, Math.floor(options.weeklyTargetDays ?? 7)),
  );
  const weeklyCompletedDays = Math.max(
    0,
    Math.floor(options.weeklyCompletedDays ?? 0),
  );
  const weeklyDaysRemaining = Math.max(
    0,
    Math.floor(options.weeklyDaysRemaining ?? weeklyTargetDays),
  );
  const weeklyStreak = Math.max(0, Math.floor(options.weeklyStreak ?? 0));
  const hasWeeklyPlanContext =
    options.weeklyTargetDays !== undefined &&
    options.weeklyDaysRemaining !== undefined;
  const targetStage = options.targetStageId
    ? translate(language, mascotEnglish[options.targetStageId])
    : null;
  const title = goalDaysRemaining > 0 && targetStage
    ? translate(language, 'YomYom is {count} 10K-step days from {stage}', {
        count: goalDaysRemaining,
        stage: targetStage,
      })
    : translate(language, 'Keep your walking rhythm going 🌿');
  const body = hasWeeklyPlanContext
    ? weeklyDaysRemaining === 0
      ? translate(language, 'You completed your {days}-day plan this week. Beautiful rhythm!', {
          days: weeklyTargetDays,
        })
      : weeklyStreak > 0
        ? translate(language, 'Complete {remaining} more goal days this week to protect your {count}-week plan streak.', {
            remaining: weeklyDaysRemaining,
            count: weeklyStreak,
          })
        : translate(language, 'Complete {remaining} more goal days this week to stay on your {days}-day plan.', {
            remaining: weeklyDaysRemaining,
            days: weeklyTargetDays,
          })
    : currentStreak > 0
      ? translate(language, 'Complete today’s goal to protect your {count}-day rhythm.', {
          count: currentStreak,
        })
      : translate(language, 'A short walk today moves YomYom toward the next form.');

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      ...(Platform.OS === 'ios' ? { sound: 'default' as const } : {}),
      data: {
        kind: notificationDataKinds.streak,
        schedule: 'daily',
        goalDaysRemaining,
        targetStageId: options.targetStageId,
        weeklyTargetDays,
        weeklyCompletedDays,
        weeklyDaysRemaining,
        weeklyStreak,
      },
    },
    trigger: dailyTrigger(Notifications, options.hour, options.minute),
  });
}

/**
 * Schedules a one-off progress reminder with copy calculated from a trusted
 * sensor total supplied by the caller.
 */
export async function scheduleGoalProgressReminder(
  options: GoalProgressReminderOptions,
): Promise<string> {
  if (
    !Number.isFinite(options.at.getTime()) ||
    options.at.getTime() <= Date.now()
  ) {
    throw new NotificationServiceError(
      'invalid-reminder-time',
      'Tek seferlik hatırlatma gelecekte bir tarih olmalıdır.',
    );
  }

  const currentSteps = normalizeStepValue(
    options.currentSteps,
    'currentSteps',
  );
  const goal = normalizeStepValue(options.goal, 'goal');
  const message = buildSupportiveGoalMessage(
    currentSteps,
    goal,
    settingsStore.getState().language,
  );
  const Notifications = await assertCanSchedule();

  return Notifications.scheduleNotificationAsync({
    ...(options.identifier ? { identifier: options.identifier } : {}),
    content: {
      ...message,
      // Android 8+ bu alanı yok sayar, sesi kanaldan alır (bkz.
      // STEP_GOAL_NOTIFICATION_CHANNEL_ID); burada set etmek yalnızca
      // "Custom sound 'default' not found" uyarısına yol açıyordu.
      ...(Platform.OS === 'ios' ? { sound: 'default' as const } : {}),
      data: {
        kind: notificationDataKinds.progress,
        schedule: 'once',
        currentSteps,
        goal,
      },
    },
    trigger: datedTrigger(Notifications, options.at),
  });
}

export async function scheduleAchievementNotification(
  options: AchievementNotificationOptions,
): Promise<string> {
  if (
    !Number.isFinite(options.at.getTime()) ||
    options.at.getTime() <= Date.now()
  ) {
    throw new NotificationServiceError(
      'invalid-reminder-time',
      'Başarım bildirimi gelecekte bir tarih olmalıdır.',
    );
  }

  const Notifications = await assertCanSchedule();
  const language = settingsStore.getState().language;
  const localizedTitle =
    language === 'en'
      ? achievementEnglish[options.achievement.id]?.[0] ?? options.achievement.title
      : options.achievement.title;

  return Notifications.scheduleNotificationAsync({
    ...(options.identifier ? { identifier: options.identifier } : {}),
    content: {
      title: translate(language, 'New badge unlocked! 🎉'),
      body: translate(language, 'You earned the “{achievement}” badge.', {
        achievement: localizedTitle,
      }),
      ...(Platform.OS === 'ios' ? { sound: 'default' as const } : {}),
      data: {
        kind: notificationDataKinds.achievement,
        achievementId: options.achievement.id,
        schedule: 'once',
      },
    },
    trigger: datedTrigger(Notifications, options.at),
  });
}

/**
 * Schedules the replacement first, then removes the previous reminder so a
 * temporary scheduling error does not silently erase the user's preference.
 */
export async function replaceDailyGoalReminder(
  previousIdentifier: string | null,
  options: DailyGoalReminderOptions,
): Promise<string> {
  const nextIdentifier = await scheduleDailyGoalReminder(options);

  if (previousIdentifier !== null) {
    const Notifications = await getNotificationsModule();
    if (!Notifications) return nextIdentifier;
    await Notifications.cancelScheduledNotificationAsync(previousIdentifier);
  }

  return nextIdentifier;
}

export async function cancelGoalReminder(identifier: string): Promise<void> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) return;
  await Notifications.cancelScheduledNotificationAsync(identifier);
}

export async function cancelScheduledNotificationKinds(
  kinds: readonly NotificationScheduleKind[],
): Promise<string[]> {
  const Notifications = await getNotificationsModule();
  if (!Notifications || kinds.length === 0) return [];

  const kindSet = new Set(kinds);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const identifiers = scheduled
    .filter(
      (notification) => {
        const kind = notificationKindFromData(
          notification.content.data?.kind,
        );
        return kind !== null && kindSet.has(kind);
      },
    )
    .map((notification) => notification.identifier);

  await Promise.all(
    identifiers.map((identifier) =>
      Notifications.cancelScheduledNotificationAsync(identifier),
    ),
  );

  return identifiers;
}

export async function cancelAllYomYomNotifications(): Promise<string[]> {
  return cancelScheduledNotificationKinds([
    'goalReminder',
    'progress',
    'streak',
    'achievement',
  ]);
}

/** Kept for callers that only want to remove the daily goal reminder. */
export async function cancelAllGoalReminders(): Promise<void> {
  await cancelScheduledNotificationKinds(['goalReminder']);
}
