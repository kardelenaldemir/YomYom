import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';

export type StepPermissionState =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'unavailable';

export type StepDataSource =
  | 'ios-core-motion'
  | 'android-health-connect'
  | 'android-pedometer-foreground'
  | 'unavailable';

export type StepReadCompleteness = 'complete' | 'partial' | 'foreground-only' | 'unavailable';

export type StepTrackingLimitation =
  | 'unsupported-platform'
  | 'sensor-unavailable'
  | 'permission-required'
  | 'ios-history-limited-to-seven-days'
  | 'android-history-requires-health-connect'
  | 'health-connect-unavailable'
  | 'health-connect-permission-required'
  | 'health-connect-read-failed';

export interface StepPermissionSnapshot {
  status: StepPermissionState;
  granted: boolean;
  canAskAgain: boolean;
}

export interface StepTrackingCapability {
  available: boolean;
  permission: StepPermissionSnapshot;
  platform: 'android' | 'ios' | 'unsupported';
  limitation?: StepTrackingLimitation;
}

export interface StepCountResult {
  steps: number;
  start: Date;
  end: Date;
  source: StepDataSource;
  completeness: StepReadCompleteness;
  limitation?: StepTrackingLimitation;
}

export interface DailyStepResult extends StepCountResult {
  dateKey: string;
}

export interface ForegroundStepUpdate {
  /** Trusted, monotonically increasing count since this subscription started. */
  stepsSinceStart: number;
  startedAt: Date;
  observedAt: Date;
  dateKey: string;
  source: 'ios-core-motion' | 'android-pedometer-foreground';
}

export interface StepTrackingSubscription {
  remove: () => void;
}

export type HealthConnectAvailability =
  | 'available'
  | 'not-installed'
  | 'unsupported'
  | 'unavailable';

export interface HealthConnectStepAdapter {
  /**
   * Stable adapter identifier for diagnostics, for example
   * "react-native-health-connect".
   */
  readonly id: string;
  getAvailability(): Promise<HealthConnectAvailability>;
  getPermissionStatus(): Promise<StepPermissionState>;
  requestPermission(): Promise<StepPermissionState>;
  /**
   * Return the de-duplicated step total for [start, end).
   * Implementations must never include manually entered step records.
   */
  readStepCount(start: Date, end: Date): Promise<number>;
  /** Opens the Health Connect app so the user can review/revoke access. */
  openSettings?(): void;
}

export type StepTrackingErrorCode =
  | 'invalid-date-range'
  | 'unsupported-platform'
  | 'sensor-unavailable'
  | 'permission-required'
  | 'sensor-read-failed'
  | 'sensor-subscription-failed';

export class StepTrackingError extends Error {
  readonly code: StepTrackingErrorCode;
  readonly causeValue?: unknown;

  constructor(
    code: StepTrackingErrorCode,
    message: string,
    causeValue?: unknown,
  ) {
    super(message);
    this.name = 'StepTrackingError';
    this.code = code;
    this.causeValue = causeValue;
  }
}

const IOS_HISTORY_DAYS = 7;
const MAX_HISTORY_DAYS = 31;

let healthConnectStepAdapter: HealthConnectStepAdapter | null = null;

/**
 * Registers the native Health Connect bridge without coupling this service to
 * a particular third-party package. Passing null removes the current adapter.
 */
export function setHealthConnectStepAdapter(
  adapter: HealthConnectStepAdapter | null,
): void {
  healthConnectStepAdapter = adapter;
}

export function getHealthConnectStepAdapter(): HealthConnectStepAdapter | null {
  return healthConnectStepAdapter;
}

function unsupportedPermission(): StepPermissionSnapshot {
  return {
    status: 'unavailable',
    granted: false,
    canAskAgain: false,
  };
}

function mapPedometerPermission(
  permission: Awaited<ReturnType<typeof Pedometer.getPermissionsAsync>>,
): StepPermissionSnapshot {
  const status: StepPermissionState =
    permission.status === 'granted'
      ? 'granted'
      : permission.status === 'denied'
        ? 'denied'
        : 'undetermined';

  return {
    status,
    granted: permission.granted,
    canAskAgain: permission.canAskAgain,
  };
}

function getSupportedPlatform(): StepTrackingCapability['platform'] {
  if (Platform.OS === 'android' || Platform.OS === 'ios') {
    return Platform.OS;
  }

  return 'unsupported';
}

export async function getStepPermission(): Promise<StepPermissionSnapshot> {
  if (getSupportedPlatform() === 'unsupported') {
    return unsupportedPermission();
  }

  try {
    return mapPedometerPermission(await Pedometer.getPermissionsAsync());
  } catch {
    return unsupportedPermission();
  }
}

/**
 * Checks hardware and permission state without opening a native permission
 * prompt. Permission requests should only follow the onboarding explanation.
 */
export async function getStepTrackingCapability(): Promise<StepTrackingCapability> {
  const platform = getSupportedPlatform();

  if (platform === 'unsupported') {
    return {
      available: false,
      permission: unsupportedPermission(),
      platform,
      limitation: 'unsupported-platform',
    };
  }

  try {
    const available = await Pedometer.isAvailableAsync();
    const permission = await getStepPermission();

    return {
      available,
      permission,
      platform,
      limitation: available ? undefined : 'sensor-unavailable',
    };
  } catch {
    return {
      available: false,
      permission: unsupportedPermission(),
      platform,
      limitation: 'sensor-unavailable',
    };
  }
}

/**
 * Opens the native Motion/Fitness permission prompt. Call this only after the
 * app has shown its own explanatory screen.
 */
export async function requestStepPermission(): Promise<StepPermissionSnapshot> {
  const platform = getSupportedPlatform();

  if (platform === 'unsupported') {
    return unsupportedPermission();
  }

  let available = false;
  try {
    available = await Pedometer.isAvailableAsync();
  } catch {
    return unsupportedPermission();
  }

  if (!available) {
    return unsupportedPermission();
  }

  try {
    return mapPedometerPermission(await Pedometer.requestPermissionsAsync());
  } catch (error) {
    throw new StepTrackingError(
      'permission-required',
      'Adım izni istenirken cihaz servisine erişilemedi.',
      error,
    );
  }
}

export async function getHealthConnectPermission(): Promise<StepPermissionState> {
  if (Platform.OS !== 'android' || healthConnectStepAdapter === null) {
    return 'unavailable';
  }

  try {
    const availability = await healthConnectStepAdapter.getAvailability();
    if (availability !== 'available') {
      return 'unavailable';
    }

    return await healthConnectStepAdapter.getPermissionStatus();
  } catch {
    return 'unavailable';
  }
}

/**
 * Health Connect has a separate permission surface from ACTIVITY_RECOGNITION,
 * so integrations must invoke this explicitly from the explained permission
 * flow.
 */
export async function requestHealthConnectPermission(): Promise<StepPermissionState> {
  if (Platform.OS !== 'android' || healthConnectStepAdapter === null) {
    return 'unavailable';
  }

  const availability = await healthConnectStepAdapter.getAvailability();
  if (availability !== 'available') {
    return 'unavailable';
  }

  return healthConnectStepAdapter.requestPermission();
}

function assertValidDateRange(start: Date, end: Date): void {
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    start.getTime() >= end.getTime()
  ) {
    throw new StepTrackingError(
      'invalid-date-range',
      'Başlangıç tarihi bitiş tarihinden önce olmalıdır.',
    );
  }
}

function normalizeStepCount(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new StepTrackingError(
      'sensor-read-failed',
      'Adım kaynağı geçersiz bir değer döndürdü.',
    );
  }

  return Math.floor(value);
}

interface HealthConnectReadAttempt {
  steps?: number;
  limitation?: StepTrackingLimitation;
}

async function tryReadHealthConnect(
  start: Date,
  end: Date,
): Promise<HealthConnectReadAttempt> {
  const adapter = healthConnectStepAdapter;
  if (Platform.OS !== 'android' || adapter === null) {
    return { limitation: 'health-connect-unavailable' };
  }

  try {
    const availability = await adapter.getAvailability();
    if (availability !== 'available') {
      return { limitation: 'health-connect-unavailable' };
    }

    const permission = await adapter.getPermissionStatus();
    if (permission !== 'granted') {
      return { limitation: 'health-connect-permission-required' };
    }

    return {
      steps: normalizeStepCount(await adapter.readStepCount(start, end)),
    };
  } catch {
    return { limitation: 'health-connect-read-failed' };
  }
}

function unavailableResult(
  start: Date,
  end: Date,
  source: StepDataSource,
  completeness: StepReadCompleteness,
  limitation: StepTrackingLimitation,
): StepCountResult {
  return {
    steps: 0,
    start,
    end,
    source,
    completeness,
    limitation,
  };
}

/**
 * Reads authoritative historical data when the platform supports it.
 *
 * Android's Expo Pedometer cannot query history. Without a configured Health
 * Connect adapter this intentionally returns a foreground-only result with
 * zero historical steps instead of inventing or persisting an unsafe total.
 */
export async function getStepCount(
  start: Date,
  end: Date,
): Promise<StepCountResult> {
  assertValidDateRange(start, end);

  if (Platform.OS === 'android') {
    const healthConnect = await tryReadHealthConnect(start, end);
    if (healthConnect.steps !== undefined) {
      return {
        steps: healthConnect.steps,
        start,
        end,
        source: 'android-health-connect',
        completeness: 'complete',
      };
    }

    const capability = await getStepTrackingCapability();
    if (!capability.available) {
      return unavailableResult(
        start,
        end,
        'unavailable',
        'unavailable',
        'sensor-unavailable',
      );
    }
    if (!capability.permission.granted) {
      return unavailableResult(
        start,
        end,
        'android-pedometer-foreground',
        'foreground-only',
        'permission-required',
      );
    }

    return unavailableResult(
      start,
      end,
      'android-pedometer-foreground',
      'foreground-only',
      healthConnect.limitation ?? 'android-history-requires-health-connect',
    );
  }

  if (Platform.OS !== 'ios') {
    return unavailableResult(
      start,
      end,
      'unavailable',
      'unavailable',
      'unsupported-platform',
    );
  }

  const capability = await getStepTrackingCapability();
  if (!capability.available) {
    return unavailableResult(
      start,
      end,
      'unavailable',
      'unavailable',
      'sensor-unavailable',
    );
  }
  if (!capability.permission.granted) {
    return unavailableResult(
      start,
      end,
      'ios-core-motion',
      'unavailable',
      'permission-required',
    );
  }

  const earliestAvailable = new Date();
  earliestAvailable.setDate(earliestAvailable.getDate() - IOS_HISTORY_DAYS);
  if (end.getTime() <= earliestAvailable.getTime()) {
    return unavailableResult(
      start,
      end,
      'ios-core-motion',
      'unavailable',
      'ios-history-limited-to-seven-days',
    );
  }

  const effectiveStart =
    start.getTime() < earliestAvailable.getTime() ? earliestAvailable : start;

  try {
    const result = await Pedometer.getStepCountAsync(effectiveStart, end);
    const wasClipped = effectiveStart.getTime() !== start.getTime();

    return {
      steps: normalizeStepCount(result.steps),
      start,
      end,
      source: 'ios-core-motion',
      completeness: wasClipped ? 'partial' : 'complete',
      limitation: wasClipped
        ? 'ios-history-limited-to-seven-days'
        : undefined,
    };
  } catch (error) {
    throw new StepTrackingError(
      'sensor-read-failed',
      'iOS adım geçmişi okunamadı.',
      error,
    );
  }
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getStartOfLocalDay(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addLocalDays(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

export async function getTodayStepCount(
  now: Date = new Date(),
): Promise<DailyStepResult> {
  const result = await getStepCount(getStartOfLocalDay(now), now);
  return {
    ...result,
    dateKey: getLocalDateKey(now),
  };
}

/**
 * Returns oldest-to-newest local calendar days. iOS can authoritatively query
 * at most seven days; longer analytics must come from persisted DailyStepRecord
 * values. Health Connect adapters may provide the full requested range.
 */
export async function getDailyStepHistory(
  days: number,
  now: Date = new Date(),
): Promise<DailyStepResult[]> {
  if (!Number.isInteger(days) || days < 1 || days > MAX_HISTORY_DAYS) {
    throw new RangeError(
      `days, 1 ile ${MAX_HISTORY_DAYS} arasında bir tam sayı olmalıdır.`,
    );
  }

  const today = getStartOfLocalDay(now);
  const oldest = addLocalDays(today, -(days - 1));
  const results: DailyStepResult[] = [];

  for (let index = 0; index < days; index += 1) {
    const start = addLocalDays(oldest, index);
    const nextDay = addLocalDays(start, 1);
    const end = nextDay.getTime() > now.getTime() ? now : nextDay;

    if (
      Platform.OS === 'ios' &&
      start.getTime() < addLocalDays(today, -(IOS_HISTORY_DAYS - 1)).getTime()
    ) {
      results.push({
        ...unavailableResult(
          start,
          end,
          'ios-core-motion',
          'unavailable',
          'ios-history-limited-to-seven-days',
        ),
        dateKey: getLocalDateKey(start),
      });
      continue;
    }

    const result = await getStepCount(start, end);
    results.push({
      ...result,
      dateKey: getLocalDateKey(start),
    });
  }

  return results;
}

/**
 * Starts a foreground-only native subscription. Returned values are never
 * writable by callers and are sanitized into a monotonic session counter.
 */
export async function startForegroundStepTracking(
  listener: (update: ForegroundStepUpdate) => void,
): Promise<StepTrackingSubscription> {
  const capability = await getStepTrackingCapability();
  if (capability.platform === 'unsupported') {
    throw new StepTrackingError(
      'unsupported-platform',
      'Bu platform gerçek adım takibini desteklemiyor.',
    );
  }
  if (!capability.available) {
    throw new StepTrackingError(
      'sensor-unavailable',
      'Bu cihazda kullanılabilir bir adım sensörü bulunamadı.',
    );
  }
  if (!capability.permission.granted) {
    throw new StepTrackingError(
      'permission-required',
      'Adım takibini başlatmak için hareket ve fitness izni gerekir.',
    );
  }

  const startedAt = new Date();
  let lastSteps = 0;
  let removed = false;

  try {
    const nativeSubscription = Pedometer.watchStepCount((result) => {
      if (removed) {
        return;
      }

      let normalized: number;
      try {
        normalized = normalizeStepCount(result.steps);
      } catch {
        return;
      }

      lastSteps = Math.max(lastSteps, normalized);
      const observedAt = new Date();
      listener({
        stepsSinceStart: lastSteps,
        startedAt,
        observedAt,
        dateKey: getLocalDateKey(observedAt),
        source:
          Platform.OS === 'ios'
            ? 'ios-core-motion'
            : 'android-pedometer-foreground',
      });
    });

    return {
      remove: () => {
        if (removed) {
          return;
        }
        removed = true;
        nativeSubscription.remove();
      },
    };
  } catch (error) {
    throw new StepTrackingError(
      'sensor-subscription-failed',
      'Ön plan adım takibi başlatılamadı.',
      error,
    );
  }
}
