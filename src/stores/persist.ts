import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

export const yomyomStorage = createJSONStorage(() => AsyncStorage);

export function createStorageName(storeName: string): string {
  return `yomyom:${storeName}`;
}
