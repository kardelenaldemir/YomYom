import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

const STORAGE_NAMESPACE = 'yomyom';
const ACTIVE_STORAGE_NAMES = new Set([
  'achievements',
  'ads',
  'auth',
  'notifications',
  'settings',
  'steps',
  'user',
]);

export const yomyomStorage = createJSONStorage(() => AsyncStorage);

export function createStorageName(storeName: string): string {
  return `${STORAGE_NAMESPACE}:${storeName}`;
}

export async function removeObsoleteStorageEntries(): Promise<void> {
  const prefix = `${STORAGE_NAMESPACE}:`;
  const storageKeys = await AsyncStorage.getAllKeys();
  const obsoleteKeys = storageKeys.filter(
    (key) => key.startsWith(prefix) && !ACTIVE_STORAGE_NAMES.has(key.slice(prefix.length)),
  );

  if (obsoleteKeys.length > 0) {
    await AsyncStorage.multiRemove(obsoleteKeys);
  }
}
