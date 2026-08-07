import { useEffect, useRef } from 'react';

import {
  disableAllNotifications,
  notifyCrossedProgressMilestones,
  notifyUnlockedAchievements,
  reconcileNotificationSchedules,
} from '@/services/notificationCoordinator';
import { getLocalNotificationPermission } from '@/services/notifications';
import {
  useAuthStore,
  useAchievementStore,
  useNotificationStore,
  useStepStore,
} from '@/stores';

function permissionStoreStatus(
  status: Awaited<ReturnType<typeof getLocalNotificationPermission>>,
): 'undetermined' | 'granted' | 'denied' | 'blocked' {
  if (status.canSchedule) return 'granted';
  if (status.status === 'undetermined') return 'undetermined';
  return status.canAskAgain ? 'denied' : 'blocked';
}

export function NotificationAutomationBridge() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const preferences = useNotificationStore((state) => state.preferences);
  const notificationsHydrated = useNotificationStore(
    (state) => state.hasHydrated,
  );
  const setEnabled = useNotificationStore((state) => state.setEnabled);
  const setPermissionStatus = useNotificationStore(
    (state) => state.setPermissionStatus,
  );

  const today = useStepStore((state) => state.today);
  const currentDailyStreak = useStepStore(
    (state) => state.streak.currentDaily,
  );
  const stepsHydrated = useStepStore((state) => state.hasHydrated);

  const achievements = useAchievementStore((state) => state.achievements);
  const newlyUnlocked = useAchievementStore((state) => state.newlyUnlocked);
  const achievementsHydrated = useAchievementStore(
    (state) => state.hasHydrated,
  );

  const progressBaseline = useRef<{ date: string; steps: number } | null>(null);
  const knownAchievementIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!notificationsHydrated || !stepsHydrated) return;

    let cancelled = false;
    void (async () => {
      if (!isAuthenticated) {
        await disableAllNotifications();
        return;
      }

      const permission = await getLocalNotificationPermission();
      if (cancelled) return;

      setPermissionStatus(permissionStoreStatus(permission));
      if (!preferences.enabled) {
        await disableAllNotifications();
        return;
      }

      if (!permission.canSchedule) {
        setEnabled(false);
        await disableAllNotifications();
        return;
      }

      try {
        await reconcileNotificationSchedules(
          preferences,
          currentDailyStreak > 0,
        );
      } catch {
        if (!cancelled) {
          setEnabled(false);
          await disableAllNotifications();
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    currentDailyStreak,
    isAuthenticated,
    notificationsHydrated,
    preferences,
    setEnabled,
    setPermissionStatus,
    stepsHydrated,
  ]);

  useEffect(() => {
    if (!stepsHydrated) return;

    if (progressBaseline.current === null) {
      progressBaseline.current = { date: today.date, steps: today.stepCount };
      return;
    }

    const previous = progressBaseline.current;
    const previousSteps = previous.date === today.date ? previous.steps : 0;
    progressBaseline.current = { date: today.date, steps: today.stepCount };

    if (today.stepCount <= previousSteps) return;
    void notifyCrossedProgressMilestones({
      date: today.date,
      previousSteps,
      currentSteps: today.stepCount,
      goal: today.goal,
    }).catch(() => undefined);
  }, [stepsHydrated, today.date, today.goal, today.stepCount]);

  useEffect(() => {
    if (!achievementsHydrated) return;

    const currentIds = new Set(
      newlyUnlocked.map((record) => record.achievementId),
    );
    if (knownAchievementIds.current === null) {
      knownAchievementIds.current = currentIds;
      return;
    }

    const previousIds = knownAchievementIds.current;
    knownAchievementIds.current = new Set([...previousIds, ...currentIds]);
    const unlockedNow = achievements.filter(
      (achievement) =>
        currentIds.has(achievement.id) && !previousIds.has(achievement.id),
    );
    if (unlockedNow.length === 0) return;

    void notifyUnlockedAchievements(unlockedNow).catch(() => undefined);
  }, [achievements, achievementsHydrated, newlyUnlocked]);

  return null;
}
