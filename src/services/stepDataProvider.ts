import { Platform } from 'react-native';

import {
  getHealthConnectStepAdapter,
  getStepCount,
  getStepTrackingCapability,
  requestHealthConnectPermission,
  requestStepPermission,
  StepTrackingError,
  type StepDataSource,
  type StepPermissionSnapshot,
} from './stepTracking';

export type StoreStepSource =
  | 'pedometer'
  | 'healthConnect'
  | 'healthKit'
  | 'device'
  | 'unknown';

export type StoreStepPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'blocked'
  | 'unavailable';

export interface StoreStepReadRequest {
  start: Date;
  end: Date;
  date: string;
}

export interface StoreStepReadResult {
  steps: number;
  source: StoreStepSource;
  sourceRecordId?: string;
}

export interface StoreHistoricalStepReadResult
  extends StoreStepReadResult {
  date: string;
}

/**
 * Structural match for stepStore's StepStoreDataProvider. Keeping the native
 * service free of a store import avoids an infrastructure↔state cycle.
 */
export interface ExpoStepDataProvider {
  readonly source: StoreStepSource;
  isAvailable(): Promise<boolean>;
  getPermissionStatus(): Promise<StoreStepPermissionStatus>;
  requestPermission(): Promise<StoreStepPermissionStatus>;
  readSteps(request: StoreStepReadRequest): Promise<StoreStepReadResult>;
  readHistory(
    startDate: string,
    endDate: string,
  ): Promise<StoreHistoricalStepReadResult[]>;
}

export interface ExpoStepDataProviderOptions {
  /**
   * If true and a Health Connect adapter is registered, the store's single
   * requestPermission call also opens Health Connect permission after Motion.
   * Use only when the preceding UI explains both sources.
   */
  requestHealthConnect?: boolean;
}

export interface TrustedStepSnapshotInput {
  todaySteps: number;
  source: StepDataSource;
}

const MAX_PROVIDER_HISTORY_DAYS = 31;
const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function toStoreStepSource(
  source: StepDataSource,
): StoreStepSource {
  switch (source) {
    case 'android-health-connect':
      return 'healthConnect';
    case 'ios-core-motion':
    case 'android-pedometer-foreground':
      return 'pedometer';
    default:
      return 'unknown';
  }
}

/**
 * Maps the hook's read-only native snapshot to stepStore's cumulative input.
 * Route/UI code must not construct snapshots from user-entered values.
 */
export function toStoreStepReading(
  snapshot: TrustedStepSnapshotInput,
): StoreStepReadResult {
  if (
    !Number.isFinite(snapshot.todaySteps) ||
    snapshot.todaySteps < 0 ||
    snapshot.source === 'unavailable'
  ) {
    throw new StepTrackingError(
      'sensor-read-failed',
      'Yalnızca güvenilir native adım snapshot değerleri kaydedilebilir.',
    );
  }

  return {
    steps: Math.floor(snapshot.todaySteps),
    source: toStoreStepSource(snapshot.source),
  };
}

function toStorePermission(
  permission: StepPermissionSnapshot,
): StoreStepPermissionStatus {
  if (permission.status === 'denied' && !permission.canAskAgain) {
    return 'blocked';
  }

  return permission.status;
}

async function getHealthConnectStatus(): Promise<{
  available: boolean;
  permission: StoreStepPermissionStatus;
}> {
  const adapter = getHealthConnectStepAdapter();
  if (Platform.OS !== 'android' || adapter === null) {
    return { available: false, permission: 'unavailable' };
  }

  try {
    const availability = await adapter.getAvailability();
    if (availability !== 'available') {
      return { available: false, permission: 'unavailable' };
    }

    const permission = await adapter.getPermissionStatus();
    return {
      available: true,
      permission:
        permission === 'unavailable' ? 'unavailable' : permission,
    };
  } catch {
    return { available: false, permission: 'unavailable' };
  }
}

function parseLocalDateKey(dateKey: string): Date {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (match === null) {
    throw new RangeError('Tarih YYYY-MM-DD biçiminde olmalıdır.');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new RangeError('Geçersiz yerel takvim tarihi.');
  }

  return date;
}

function addLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

function differenceInCalendarDays(start: Date, end: Date): number {
  const utcStart = Date.UTC(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  );
  const utcEnd = Date.UTC(
    end.getFullYear(),
    end.getMonth(),
    end.getDate(),
  );
  return Math.floor((utcEnd - utcStart) / 86_400_000);
}

export function createExpoStepDataProvider(
  options: ExpoStepDataProviderOptions = {},
): ExpoStepDataProvider {
  const configuredSource: StoreStepSource =
    Platform.OS === 'android' &&
    getHealthConnectStepAdapter() !== null
      ? 'healthConnect'
      : 'pedometer';

  return {
    source: configuredSource,

    isAvailable: async () => {
      const [pedometer, healthConnect] = await Promise.all([
        getStepTrackingCapability(),
        getHealthConnectStatus(),
      ]);
      return pedometer.available || healthConnect.available;
    },

    getPermissionStatus: async () => {
      const [pedometer, healthConnect] = await Promise.all([
        getStepTrackingCapability(),
        getHealthConnectStatus(),
      ]);

      if (healthConnect.permission === 'granted') {
        return 'granted';
      }
      if (pedometer.permission.granted) {
        return 'granted';
      }
      if (pedometer.available) {
        return toStorePermission(pedometer.permission);
      }
      if (healthConnect.available) {
        return healthConnect.permission;
      }
      return 'unavailable';
    },

    requestPermission: async () => {
      const pedometer = await requestStepPermission();
      let healthConnect: StoreStepPermissionStatus = 'unavailable';

      if (
        options.requestHealthConnect === true &&
        Platform.OS === 'android' &&
        getHealthConnectStepAdapter() !== null
      ) {
        healthConnect =
          (await requestHealthConnectPermission()) as StoreStepPermissionStatus;
      }

      if (pedometer.granted || healthConnect === 'granted') {
        return 'granted';
      }
      return toStorePermission(pedometer);
    },

    readSteps: async (request) => {
      const result = await getStepCount(request.start, request.end);
      if (result.completeness === 'unavailable') {
        throw new StepTrackingError(
          result.limitation === 'permission-required'
            ? 'permission-required'
            : 'sensor-read-failed',
          'Günlük adım toplamı güvenilir native kaynaktan okunamadı.',
        );
      }

      return {
        steps: result.steps,
        source: toStoreStepSource(result.source),
      };
    },

    readHistory: async (startDate, endDate) => {
      const start = parseLocalDateKey(startDate);
      const inclusiveEnd = parseLocalDateKey(endDate);
      const dayCount = differenceInCalendarDays(start, inclusiveEnd) + 1;

      if (
        dayCount < 1 ||
        dayCount > MAX_PROVIDER_HISTORY_DAYS
      ) {
        throw new RangeError(
          `Geçmiş aralığı 1-${MAX_PROVIDER_HISTORY_DAYS} gün olmalıdır.`,
        );
      }

      const now = new Date();
      const readings: StoreHistoricalStepReadResult[] = [];
      let cursor = start;

      while (cursor.getTime() <= inclusiveEnd.getTime()) {
        if (cursor.getTime() > now.getTime()) {
          break;
        }

        const nextDay = addLocalDay(cursor);
        const rangeEnd =
          nextDay.getTime() > now.getTime() ? now : nextDay;
        const result = await getStepCount(cursor, rangeEnd);

        if (result.completeness !== 'unavailable') {
          readings.push({
            date: [
              cursor.getFullYear(),
              String(cursor.getMonth() + 1).padStart(2, '0'),
              String(cursor.getDate()).padStart(2, '0'),
            ].join('-'),
            steps: result.steps,
            source: toStoreStepSource(result.source),
          });
        }

        cursor = nextDay;
      }

      return readings;
    },
  };
}
