import { useEffect, useMemo } from 'react';

import { useStepTracking } from '@/hooks/useStepTracking';
import { addDays, toDateKey } from '@/domain/date';
import { createExpoStepDataProvider, toStoreStepReading } from '@/services/stepDataProvider';
import { configureLocalNotifications } from '@/services/notifications';
import { createOnlineSyncTrigger } from '@/services/network';
import { loadCharacterSnapshot } from '@/services/characterSync';
import { useAuthStore, useCharacterStore, useInventoryStore, useNotificationStore, useSettingsStore, useStepStore } from '@/stores';

export function StepSyncBridge() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userId = useAuthStore((state) => state.user?.id);
  const dailyGoal = useSettingsStore((state) => state.dailyGoal);
  const provider = useMemo(() => createExpoStepDataProvider(), []);

  useEffect(() => {
    useStepStore.getState().setDataProvider(provider);
    void useStepStore.getState().checkStepPermission();
    const reconcileClosedDays = async () => {
      const stepState = useStepStore.getState();
      stepState.hydrateForNewDay();
      const currentDate = toDateKey(new Date(), stepState.timeZone);
      const endDate = addDays(currentDate, -1);
      const character = useCharacterStore.getState().character;
      if (!character) return;
      const startDate = character.lastBodyUpdateDate
        ? addDays(character.lastBodyUpdateDate, 1)
        : toDateKey(new Date(character.createdAt), stepState.timeZone);
      if (startDate > endDate) return;
      const records = await useStepStore
        .getState()
        .getHistoricalSteps(startDate, endDate);
      useCharacterStore
        .getState()
        .processClosedDays(records, currentDate);
    };
    void reconcileClosedDays();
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
      if (snapshot.status !== 'tracking') return;
      if (snapshot.source === 'unavailable') return;
      useStepStore.getState().synchronizeSteps(toStoreStepReading(snapshot));
    },
  });

  useEffect(() => {
    if (userId) {
      useStepStore.getState().setUserId(userId);
      useSettingsStore.getState().setUserId(userId);
      useNotificationStore.getState().setUserId(userId);
      void loadCharacterSnapshot(userId)
        .then((snapshot) => {
          if (!snapshot) return;
          useCharacterStore
            .getState()
            .hydrateSyncedProfile(snapshot.character, snapshot.bodyProgress);
          useInventoryStore
            .getState()
            .setEquipment(snapshot.character.equippedItems);
        })
        .catch(() => {
          // Offline açılışta yerel Zustand kaydı kullanılmaya devam eder.
        });
    }
  }, [userId]);

  useEffect(() => {
    useStepStore.getState().hydrateForNewDay();
    useStepStore.getState().setDailyGoal(dailyGoal);
  }, [dailyGoal]);

  return null;
}
