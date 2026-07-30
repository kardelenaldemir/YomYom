import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  getHealthConnectStepAdapter,
  getLocalDateKey,
  getStepTrackingCapability,
  getTodayStepCount,
  requestHealthConnectPermission,
  requestStepPermission,
  startForegroundStepTracking,
  type StepDataSource,
  type StepPermissionState,
  type StepTrackingLimitation,
  type StepTrackingSubscription,
} from '../services/stepTracking';

export type StepTrackingStatus =
  | 'idle'
  | 'checking'
  | 'permission-required'
  | 'unavailable'
  | 'tracking'
  | 'error';

export interface StepTrackingSnapshot {
  status: StepTrackingStatus;
  permission: StepPermissionState;
  canAskAgain: boolean;
  sensorAvailable: boolean;
  /** Authoritative or explicitly partial total. There is no public setter. */
  todaySteps: number;
  /** Steps observed by the current foreground subscription. */
  foregroundSteps: number;
  source: StepDataSource;
  isCompleteDayCount: boolean;
  limitation?: StepTrackingLimitation;
  lastUpdatedAt?: Date;
  error?: string;
}

export interface UseStepTrackingOptions {
  enabled?: boolean;
  onUpdate?: (snapshot: StepTrackingSnapshot) => void;
}

export interface UseStepTrackingResult extends StepTrackingSnapshot {
  /**
   * Re-checks permission and refreshes trusted native data. It never opens a
   * permission prompt.
   */
  refresh: () => Promise<void>;
  /**
   * Opens Motion/Fitness permission. Invoke only after the onboarding
   * explanation has been displayed.
   */
  requestPermission: () => Promise<StepPermissionState>;
  /**
   * Opens the separately configured Health Connect adapter's permission flow.
   */
  requestHealthConnectAccess: () => Promise<StepPermissionState>;
}

const initialSnapshot: StepTrackingSnapshot = {
  status: 'idle',
  permission: 'unavailable',
  canAskAgain: false,
  sensorAvailable: false,
  todaySteps: 0,
  foregroundSteps: 0,
  source: 'unavailable',
  isCompleteDayCount: false,
};

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Adım verisi okunurken beklenmeyen bir hata oluştu.';
}

function getCalendarContextKey(date: Date = new Date()): string {
  let timeZone = 'unknown';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown';
  } catch {
    // The local offset below still detects most timezone changes.
  }

  return `${getLocalDateKey(date)}:${date.getTimezoneOffset()}:${timeZone}`;
}

/**
 * Keeps the native pedometer active only while the app is in the foreground.
 * iOS/Health Connect totals are refreshed on resume. Android without Health
 * Connect preserves only the steps observed during this app session and marks
 * the total as incomplete.
 */
export function useStepTracking(
  options: UseStepTrackingOptions = {},
): UseStepTrackingResult {
  const { enabled = true, onUpdate } = options;
  const [snapshot, setSnapshot] =
    useState<StepTrackingSnapshot>(initialSnapshot);

  const subscriptionRef = useRef<StepTrackingSubscription | null>(null);
  const generationRef = useRef(0);
  const baselineStepsRef = useRef(0);
  const latestForegroundStepsRef = useRef(0);
  const androidFallbackTotalRef = useRef(0);
  const dayKeyRef = useRef(getLocalDateKey());
  const calendarContextRef = useRef(getCalendarContextKey());
  const lastClockCheckRef = useRef(Date.now());
  const sourceRef = useRef<StepDataSource>('unavailable');
  const onUpdateRef = useRef(onUpdate);

  onUpdateRef.current = onUpdate;

  useEffect(() => {
    onUpdateRef.current?.(snapshot);
  }, [snapshot]);

  const stopSubscription = useCallback((preserveAndroidFallback: boolean) => {
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;

    if (
      preserveAndroidFallback &&
      sourceRef.current === 'android-pedometer-foreground'
    ) {
      androidFallbackTotalRef.current +=
        latestForegroundStepsRef.current;
    }

    latestForegroundStepsRef.current = 0;
  }, []);

  const synchronize = useCallback(async (): Promise<void> => {
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    stopSubscription(true);

    const currentDate = new Date();
    const currentDayKey = getLocalDateKey(currentDate);
    const currentCalendarContext = getCalendarContextKey(currentDate);
    const calendarChanged =
      calendarContextRef.current !== currentCalendarContext;
    dayKeyRef.current = currentDayKey;
    calendarContextRef.current = currentCalendarContext;
    lastClockCheckRef.current = currentDate.getTime();
    if (calendarChanged) {
      androidFallbackTotalRef.current = 0;
    }

    if (!enabled || AppState.currentState !== 'active') {
      return;
    }

    setSnapshot((current) => ({
      ...current,
      status: 'checking',
      error: undefined,
    }));

    try {
      const capability = await getStepTrackingCapability();
      if (generationRef.current !== generation) {
        return;
      }

      if (capability.platform === 'unsupported') {
        sourceRef.current = 'unavailable';
        setSnapshot({
          ...initialSnapshot,
          status: 'unavailable',
          permission: capability.permission.status,
          limitation: 'unsupported-platform',
        });
        return;
      }

      const daily = await getTodayStepCount();
      if (generationRef.current !== generation) {
        return;
      }

      sourceRef.current = daily.source;
      const usesAndroidFallback =
        daily.source === 'android-pedometer-foreground';
      baselineStepsRef.current = usesAndroidFallback
        ? androidFallbackTotalRef.current
        : daily.steps;

      const hasTrustedDailySource =
        daily.source === 'ios-core-motion' ||
        daily.source === 'android-health-connect';

      if (!capability.permission.granted && !hasTrustedDailySource) {
        setSnapshot({
          status: capability.available
            ? 'permission-required'
            : 'unavailable',
          permission: capability.permission.status,
          canAskAgain: capability.permission.canAskAgain,
          sensorAvailable: capability.available,
          todaySteps: baselineStepsRef.current,
          foregroundSteps: 0,
          source: daily.source,
          isCompleteDayCount: false,
          limitation: capability.available
            ? 'permission-required'
            : 'sensor-unavailable',
          lastUpdatedAt: new Date(),
        });
        return;
      }

      setSnapshot({
        status: 'tracking',
        permission: capability.permission.status,
        canAskAgain: capability.permission.canAskAgain,
        sensorAvailable: capability.available,
        todaySteps: baselineStepsRef.current,
        foregroundSteps: 0,
        source: daily.source,
        isCompleteDayCount: daily.completeness === 'complete',
        limitation: daily.limitation,
        lastUpdatedAt: new Date(),
      });

      // Health Connect can still supply an authoritative total on devices
      // without a usable hardware pedometer. In that case we refresh on resume
      // but do not attempt a foreground sensor subscription.
      if (!capability.available || !capability.permission.granted) {
        return;
      }

      const subscription = await startForegroundStepTracking((update) => {
        if (generationRef.current !== generation) {
          return;
        }

        if (update.dateKey !== dayKeyRef.current) {
          void synchronize();
          return;
        }

        latestForegroundStepsRef.current = update.stepsSinceStart;
        setSnapshot((current) => ({
          ...current,
          status: 'tracking',
          todaySteps:
            baselineStepsRef.current + update.stepsSinceStart,
          foregroundSteps: update.stepsSinceStart,
          lastUpdatedAt: update.observedAt,
          error: undefined,
        }));
      });

      if (generationRef.current !== generation) {
        subscription.remove();
        return;
      }

      subscriptionRef.current = subscription;
    } catch (error) {
      if (generationRef.current !== generation) {
        return;
      }

      sourceRef.current = 'unavailable';
      setSnapshot((current) => ({
        ...current,
        status: 'error',
        source: 'unavailable',
        isCompleteDayCount: false,
        error: errorMessage(error),
        lastUpdatedAt: new Date(),
      }));
    }
  }, [enabled, stopSubscription]);

  useEffect(() => {
    if (!enabled) {
      generationRef.current += 1;
      stopSubscription(false);
      setSnapshot(initialSnapshot);
      return;
    }

    void synchronize();

    const appStateSubscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState === 'active') {
          void synchronize();
          return;
        }

        generationRef.current += 1;
        stopSubscription(true);
      },
    );

    // Also catches local day/timezone changes while the app remains open and
    // no new sensor event is delivered.
    const calendarBoundaryCheck = setInterval(() => {
      const wallClockNow = Date.now();
      const elapsedWallClock = wallClockNow - lastClockCheckRef.current;
      lastClockCheckRef.current = wallClockNow;
      const clockChangedManually =
        elapsedWallClock < 30_000 || elapsedWallClock > 90_000;

      if (
        AppState.currentState === 'active' &&
        (calendarContextRef.current !== getCalendarContextKey() ||
          clockChangedManually)
      ) {
        void synchronize();
      }
    }, 60_000);

    return () => {
      appStateSubscription.remove();
      clearInterval(calendarBoundaryCheck);
      generationRef.current += 1;
      stopSubscription(false);
    };
  }, [enabled, stopSubscription, synchronize]);

  const askForPermission = useCallback(async (): Promise<StepPermissionState> => {
    const permission = await requestStepPermission();
    if (permission.granted) {
      await synchronize();
    } else {
      setSnapshot((current) => ({
        ...current,
        status:
          permission.status === 'unavailable'
            ? 'unavailable'
            : 'permission-required',
        permission: permission.status,
        canAskAgain: permission.canAskAgain,
        limitation:
          permission.status === 'unavailable'
            ? 'sensor-unavailable'
            : 'permission-required',
      }));
    }

    return permission.status;
  }, [synchronize]);

  const askForHealthConnect =
    useCallback(async (): Promise<StepPermissionState> => {
      if (getHealthConnectStepAdapter() === null) {
        return 'unavailable';
      }

      const permission = await requestHealthConnectPermission();
      if (permission === 'granted') {
        await synchronize();
      }
      return permission;
    }, [synchronize]);

  return {
    ...snapshot,
    refresh: synchronize,
    requestPermission: askForPermission,
    requestHealthConnectAccess: askForHealthConnect,
  };
}
