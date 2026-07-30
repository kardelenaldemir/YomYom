import NetInfo, {
  NetInfoStateType,
  type NetInfoState,
} from '@react-native-community/netinfo';

export type SyncConnectivityStatus = 'online' | 'offline' | 'unknown';

export interface SyncConnectivitySnapshot {
  status: SyncConnectivityStatus;
  /**
   * True only when both a connection and internet reachability are confirmed.
   * This conservative flag is appropriate for dequeueing sensitive sync work.
   */
  canSync: boolean;
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  connectionType: NetInfoStateType;
  isConnectionExpensive: boolean | null;
  observedAt: Date;
}

export type SyncConnectivityListener = (
  snapshot: SyncConnectivitySnapshot,
) => void;

function toSyncConnectivity(
  state: NetInfoState,
): SyncConnectivitySnapshot {
  const isDefinitelyOffline =
    state.type === NetInfoStateType.none ||
    state.isConnected === false ||
    state.isInternetReachable === false;
  const isDefinitelyOnline =
    state.isConnected === true && state.isInternetReachable === true;

  const status: SyncConnectivityStatus = isDefinitelyOffline
    ? 'offline'
    : isDefinitelyOnline
      ? 'online'
      : 'unknown';

  return {
    status,
    canSync: status === 'online',
    isConnected: state.isConnected,
    isInternetReachable: state.isInternetReachable,
    connectionType: state.type,
    isConnectionExpensive:
      state.details === null
        ? null
        : state.details.isConnectionExpensive,
    observedAt: new Date(),
  };
}

export async function getSyncConnectivity(
  forceRefresh = false,
): Promise<SyncConnectivitySnapshot> {
  const state = forceRefresh
    ? await NetInfo.refresh()
    : await NetInfo.fetch();
  return toSyncConnectivity(state);
}

export function subscribeToSyncConnectivity(
  listener: SyncConnectivityListener,
): () => void {
  return NetInfo.addEventListener((state) => {
    listener(toSyncConnectivity(state));
  });
}

/**
 * Runs at most one sync at a time and retries on the next confirmed transition
 * to online. Unknown reachability never drains the queue.
 */
export function createOnlineSyncTrigger(
  sync: () => Promise<void>,
): {
  checkNow: () => Promise<void>;
  dispose: () => void;
} {
  let disposed = false;
  let syncInFlight: Promise<void> | null = null;

  const runIfOnline = async (
    snapshot?: SyncConnectivitySnapshot,
  ): Promise<void> => {
    if (disposed) {
      return;
    }

    const connectivity = snapshot ?? (await getSyncConnectivity());
    if (!connectivity.canSync || syncInFlight !== null) {
      return;
    }

    syncInFlight = sync();
    try {
      await syncInFlight;
    } finally {
      syncInFlight = null;
    }
  };

  const unsubscribe = subscribeToSyncConnectivity((snapshot) => {
    if (snapshot.canSync) {
      void runIfOnline(snapshot).catch(() => {
        // The owner retains queued records and can surface/retry its own error.
      });
    }
  });

  return {
    checkNow: () => runIfOnline(),
    dispose: () => {
      disposed = true;
      unsubscribe();
    },
  };
}
