import { beforeEach, describe, expect, it, vi } from 'vitest';

const healthConnect = vi.hoisted(() => ({
  aggregateRecord: vi.fn(),
}));

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('react-native-health-connect', () => ({
  SdkAvailabilityStatus: {
    SDK_AVAILABLE: 3,
    SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2,
    SDK_UNAVAILABLE: 1,
  },
  aggregateRecord: healthConnect.aggregateRecord,
  getGrantedPermissions: vi.fn(),
  getSdkStatus: vi.fn(),
  initialize: vi.fn(),
  openHealthConnectSettings: vi.fn(),
  requestPermission: vi.fn(),
}));

import { createHealthConnectStepAdapter } from '../src/services/healthConnectAdapter';

describe('Health Connect step aggregation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the cumulative aggregate API for the requested interval', async () => {
    healthConnect.aggregateRecord.mockResolvedValue({ COUNT_TOTAL: 4321.4 });
    const start = new Date('2026-08-06T00:00:00.000Z');
    const end = new Date('2026-08-06T12:00:00.000Z');

    const count = await createHealthConnectStepAdapter().readStepCount(start, end);

    expect(count).toBe(4321);
    expect(healthConnect.aggregateRecord).toHaveBeenCalledWith({
      recordType: 'Steps',
      timeRangeFilter: {
        operator: 'between',
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      },
    });
  });

  it('never returns a negative step count', async () => {
    healthConnect.aggregateRecord.mockResolvedValue({ COUNT_TOTAL: -5 });

    await expect(
      createHealthConnectStepAdapter().readStepCount(new Date(0), new Date(1)),
    ).resolves.toBe(0);
  });
});
