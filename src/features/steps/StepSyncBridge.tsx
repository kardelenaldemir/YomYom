import { useEffect, useMemo } from 'react';

import { useStepTracking } from '@/hooks/useStepTracking';
import { createExpoStepDataProvider, toStoreStepReading } from '@/services/stepDataProvider';
import { configureLocalNotifications } from '@/services/notifications';
import { createOnlineSyncTrigger } from '@/services/network';
import { useAuthStore, useNotificationStore, useSettingsStore, useStepStore } from '@/stores';

export function StepSyncBridge() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userId = useAuthStore((state) => state.user?.id);
  const dailyGoal = useSettingsStore((state) => state.dailyGoal);
  const provider = useMemo(() => createExpoStepDataProvider(), []);

  useEffect(() => {
    useStepStore.getState().setDataProvider(provider);
    useStepStore.getState().hydrateForNewDay();
    void useStepStore.getState().checkStepPermission();
    return () => useStepStore.getState().setDataProvider(null);
  }, [provider]);

  useEffect(() => {
    void configureLocalNotifications();
    const onlineSync = createOnlineSyncTrigger(async () => {
      await useStepStore.getState().syncOfflineData();
    });
    void onlineSync.checkNow();
    return () => onlineSync.dispose();
  }, []);

  useStepTracking({
    enabled: isAuthenticated,
    onUpdate: (snapshot) => {
      if (snapshot.status !== 'tracking' || snapshot.source === 'unavailable') return;
      useStepStore.getState().synchronizeSteps(toStoreStepReading(snapshot));
    },
  });

  useEffect(() => {
    if (!userId) return;
    useStepStore.getState().setUserId(userId);
    useSettingsStore.getState().setUserId(userId);
    useNotificationStore.getState().setUserId(userId);
  }, [userId]);

  useEffect(() => {
    useStepStore.getState().hydrateForNewDay();
    useStepStore.getState().setDailyGoal(dailyGoal);
  }, [dailyGoal]);

  return null;
}
