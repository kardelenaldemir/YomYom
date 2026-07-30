import { isRunningInExpoGo } from 'expo';
import type { NotificationPermissionsStatus } from 'expo-notifications';
import { Platform } from 'react-native';

type NotificationsModule = typeof import('expo-notifications');

export const STEP_GOAL_NOTIFICATION_CHANNEL_ID = 'step-goal-reminders';

const GOAL_REMINDER_KIND = 'step-goal-reminder';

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

export interface GoalProgressReminderOptions {
  at: Date;
  currentSteps: number;
  goal: number;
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
  if (!isSupportedPlatform() || isRunningInExpoGo()) {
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
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerConfigured = true;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(
      STEP_GOAL_NOTIFICATION_CHANNEL_ID,
      {
        name: 'Adım hedefi hatırlatmaları',
        description: 'Günlük yürüyüş hedefine ilişkin destekleyici hatırlatmalar',
        importance: Notifications.AndroidImportance.DEFAULT,
        enableVibrate: true,
        vibrationPattern: [0, 180],
        lightColor: '#208AEF',
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PRIVATE,
        showBadge: false,
        sound: 'default',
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
      title: 'Bugünkü hedef tamamlandı! 🎉',
      body: 'YomYom seninle kutluyor. Dilersen günün kalanında keyifli bir yürüyüş daha yapabilirsin.',
    };
  }

  if (progress >= 0.75) {
    return {
      title: 'Hedefin çok yakın 🌿',
      body: `Bugünkü hedefinin %${Math.min(99, Math.floor(progress * 100))}’ini tamamladın. ${remaining.toLocaleString('tr-TR')} adım kaldı.`,
    };
  }

  if (progress >= 0.5) {
    return {
      title: 'Yolun yarısını geçtin',
      body: `Bugün ${currentSteps.toLocaleString('tr-TR')} adım attın. Kısa bir yürüyüşle devam edebilirsin.`,
    };
  }

  if (currentSteps > 0) {
    return {
      title: 'Her adım ilerleme demek',
      body: `Bugün ${currentSteps.toLocaleString('tr-TR')} adım attın. Hazır olduğunda YomYom seninle yürümeye hazır.`,
    };
  }

  return {
    title: 'Küçük bir yürüyüşe ne dersin?',
    body: 'Hazır olduğunda kısa bir yürüyüşle başlayabilirsin. Her adım değerli.',
  };
}

async function assertCanSchedule(): Promise<NotificationsModule> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    throw new NotificationServiceError(
      'unsupported-platform',
      'Yerel bildirimler Expo Go yerine bir development build gerektirir.',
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

/**
 * Schedules a generic repeating reminder so its copy cannot become stale when
 * the user's step count changes after scheduling.
 */
export async function scheduleDailyGoalReminder(
  options: DailyGoalReminderOptions,
): Promise<string> {
  assertDailyTime(options.hour, options.minute);
  const Notifications = await assertCanSchedule();

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'YomYom yürüyüşe hazır 🌿',
      body: 'Hazır olduğunda bugünkü hedefine doğru kısa bir yürüyüş yapabilirsin.',
      sound: 'default',
      data: {
        kind: GOAL_REMINDER_KIND,
        schedule: 'daily',
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: options.hour,
      minute: options.minute,
      ...(Platform.OS === 'android'
        ? { channelId: STEP_GOAL_NOTIFICATION_CHANNEL_ID }
        : {}),
    },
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
  const message = buildSupportiveGoalMessage(currentSteps, goal);
  const Notifications = await assertCanSchedule();

  return Notifications.scheduleNotificationAsync({
    content: {
      ...message,
      sound: 'default',
      data: {
        kind: GOAL_REMINDER_KIND,
        schedule: 'once',
        currentSteps,
        goal,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: options.at,
      ...(Platform.OS === 'android'
        ? { channelId: STEP_GOAL_NOTIFICATION_CHANNEL_ID }
        : {}),
    },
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

export async function cancelAllGoalReminders(): Promise<void> {
  const Notifications = await getNotificationsModule();
  if (!Notifications) return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const identifiers = scheduled
    .filter(
      (notification) =>
        notification.content.data?.kind === GOAL_REMINDER_KIND,
    )
    .map((notification) => notification.identifier);

  await Promise.all(
    identifiers.map((identifier) =>
      Notifications.cancelScheduledNotificationAsync(identifier),
    ),
  );
}
