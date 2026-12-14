import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORE_STORAGE_VERSION } from '../config/game';
import type {
  NotificationPermissionStatus,
  NotificationPreference,
  NotificationQuietHours,
  ScheduledNotification,
} from '../domain/models';
import { createStorageName, yomyomStorage } from './persist';

function defaultTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function createDefaultPreferences(
  userId: string = 'anonymous',
): NotificationPreference {
  return {
    userId,
    // Sistem izni alınmadan ana anahtar açık görünmemeli. Kullanıcının alt
    // tercihleri hazır tutulur ve ana anahtar açıldığında planlanır.
    enabled: false,
    goalReminders: true,
    progressUpdates: true,
    streakReminders: true,
    journeyUpdates: true,
    achievementUpdates: true,
    reminderTimes: ['18:00'],
    quietHours: {
      enabled: true,
      start: '22:00',
      end: '08:00',
    },
    timeZone: defaultTimeZone(),
    updatedAt: new Date().toISOString(),
  };
}

export interface NotificationStore {
  preferences: NotificationPreference;
  permissionStatus: NotificationPermissionStatus;
  scheduledNotifications: ScheduledNotification[];
  hasHydrated: boolean;
  setPermissionStatus: (status: NotificationPermissionStatus) => void;
  setUserId: (userId: string) => void;
  setEnabled: (enabled: boolean) => void;
  updatePreferences: (
    updates: Partial<
      Omit<NotificationPreference, 'userId' | 'updatedAt' | 'quietHours'>
    >,
  ) => void;
  setQuietHours: (quietHours: NotificationQuietHours) => void;
  setReminderTimes: (times: readonly string[]) => void;
  recordScheduledNotification: (
    notification: ScheduledNotification,
  ) => void;
  removeScheduledNotification: (id: string) => void;
  clearScheduledNotifications: () => void;
  reset: (userId?: string) => void;
  setHasHydrated: (value: boolean) => void;
}

export const useNotificationStore = create<NotificationStore>()(
  persist(
    (set) => ({
      preferences: createDefaultPreferences(),
      permissionStatus: 'undetermined',
      scheduledNotifications: [],
      hasHydrated: false,
      setPermissionStatus: (permissionStatus) =>
        set({ permissionStatus }),
      setUserId: (userId) =>
        set((state) =>
          state.preferences.userId === userId ||
          state.preferences.userId === 'anonymous'
            ? {
                preferences: {
                  ...state.preferences,
                  userId,
                  updatedAt: new Date().toISOString(),
                },
              }
            : {
                preferences: createDefaultPreferences(userId),
                permissionStatus: state.permissionStatus,
                scheduledNotifications: [],
              },
        ),
      setEnabled: (enabled) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            enabled,
            updatedAt: new Date().toISOString(),
          },
        })),
      updatePreferences: (updates) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            ...updates,
            updatedAt: new Date().toISOString(),
          },
        })),
      setQuietHours: (quietHours) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            quietHours,
            updatedAt: new Date().toISOString(),
          },
        })),
      setReminderTimes: (reminderTimes) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            reminderTimes: [...new Set(reminderTimes)],
            updatedAt: new Date().toISOString(),
          },
        })),
      recordScheduledNotification: (notification) =>
        set((state) => ({
          scheduledNotifications: [
            ...state.scheduledNotifications.filter(
              (item) => item.id !== notification.id,
            ),
            notification,
          ],
        })),
      removeScheduledNotification: (id) =>
        set((state) => ({
          scheduledNotifications: state.scheduledNotifications.filter(
            (notification) => notification.id !== id,
          ),
        })),
      clearScheduledNotifications: () =>
        set({ scheduledNotifications: [] }),
      reset: (userId = 'anonymous') =>
        set({
          preferences: createDefaultPreferences(userId),
          permissionStatus: 'undetermined',
          scheduledNotifications: [],
        }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('notifications'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        preferences: state.preferences,
        permissionStatus: state.permissionStatus,
        scheduledNotifications: state.scheduledNotifications,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<NotificationStore>;
        const persistedPreferences = (persisted.preferences ?? {}) as Partial<NotificationPreference>;

        return {
          ...currentState,
          ...persisted,
          preferences: {
            ...currentState.preferences,
            ...persistedPreferences,
            quietHours: {
              ...currentState.preferences.quietHours,
              ...persistedPreferences.quietHours,
            },
          },
        };
      },
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const notificationStore = useNotificationStore;
