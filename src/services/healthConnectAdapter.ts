import { Platform } from 'react-native';
import {
  RecordingMethod,
  SdkAvailabilityStatus,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
} from 'react-native-health-connect';

import type {
  HealthConnectAvailability,
  HealthConnectStepAdapter,
  StepPermissionState,
} from './stepTracking';

const STEPS_READ_PERMISSION = { accessType: 'read', recordType: 'Steps' } as const;

let sdkInitialized = false;

async function ensureInitialized(): Promise<boolean> {
  if (sdkInitialized) return true;
  sdkInitialized = await initialize();
  return sdkInitialized;
}

async function mapAvailability(): Promise<HealthConnectAvailability> {
  const status = await getSdkStatus();
  switch (status) {
    case SdkAvailabilityStatus.SDK_AVAILABLE:
      return (await ensureInitialized()) ? 'available' : 'unavailable';
    case SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED:
      return 'not-installed';
    case SdkAvailabilityStatus.SDK_UNAVAILABLE:
    default:
      return 'unsupported';
  }
}

/**
 * `react-native-health-connect` ile `HealthConnectStepAdapter` sözleşmesini
 * dolduran gerçek Android implementasyonu. Yalnızca development/production
 * build'de çalışır — native modül Expo Go'ya gömülü değildir.
 */
export function createHealthConnectStepAdapter(): HealthConnectStepAdapter {
  return {
    id: 'react-native-health-connect',

    async getAvailability(): Promise<HealthConnectAvailability> {
      if (Platform.OS !== 'android') return 'unsupported';
      return mapAvailability();
    },

    async getPermissionStatus(): Promise<StepPermissionState> {
      if (Platform.OS !== 'android') return 'unavailable';
      const availability = await mapAvailability();
      if (availability !== 'available') return 'unavailable';

      const granted = await getGrantedPermissions();
      const hasStepsRead = granted.some(
        (permission) =>
          'recordType' in permission &&
          permission.recordType === 'Steps' &&
          permission.accessType === 'read',
      );
      // Health Connect, kullanıcı hiç sorulmamışla reddetmiş durumu ayrı
      // döndürmüyor; ikisi de "undetermined" olarak ele alınır.
      return hasStepsRead ? 'granted' : 'undetermined';
    },

    async requestPermission(): Promise<StepPermissionState> {
      if (Platform.OS !== 'android') return 'unavailable';
      const availability = await mapAvailability();
      if (availability !== 'available') return 'unavailable';

      const granted = await requestPermission([STEPS_READ_PERMISSION]);
      const hasStepsRead = granted.some(
        (permission) =>
          'recordType' in permission &&
          permission.recordType === 'Steps' &&
          permission.accessType === 'read',
      );
      return hasStepsRead ? 'granted' : 'denied';
    },

    async readStepCount(start: Date, end: Date): Promise<number> {
      let total = 0;
      let pageToken: string | undefined;

      do {
        const result = await readRecords('Steps', {
          timeRangeFilter: {
            operator: 'between',
            startTime: start.toISOString(),
            endTime: end.toISOString(),
          },
          pageToken,
        });

        for (const record of result.records) {
          // Adaptör sözleşmesi elle girilmiş kayıtları hariç tutmayı
          // zorunlu kılıyor; recordingMethod bunun için güvenilir alan.
          if (record.metadata?.recordingMethod === RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY) {
            continue;
          }
          total += record.count;
        }

        pageToken = result.pageToken;
      } while (pageToken);

      return total;
    },

    openSettings(): void {
      openHealthConnectSettings();
    },
  };
}
