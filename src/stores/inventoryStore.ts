import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORE_ITEMS, STORE_STORAGE_VERSION } from '../config/game';
import { CLOTHING_VALIDATION_BY_ITEM_ID } from '../config/clothingCatalog';
import type { ClothingValidationStatus } from '../character/clothingValidation';
import type {
  EquippedItems,
  InventoryAcquisitionSource,
  InventoryItem,
  StoreItem,
  StoreUnlockRequirement,
} from '../domain/models';
import {
  EMPTY_EQUIPPED_ITEMS,
  equipStoreItem,
  getItemEquipmentCategory,
  normalizeEquippedItems,
  unequipCategory,
} from '../domain/equipment';
import { createStorageName, yomyomStorage } from './persist';
import { useCharacterStore } from './characterStore';
import { useRewardStore } from './rewardStore';

export interface UnlockContext {
  totalSteps: number;
  dailyStreak: number;
  characterLevel: number;
  unlockedAchievementIds: readonly string[];
}

export interface PurchaseResult {
  ok: boolean;
  reason?:
    | 'notFound'
    | 'unavailable'
    | 'locked'
    | 'alreadyOwned'
    | 'validationFailed'
    | 'insufficientBroccoli';
  item?: InventoryItem;
}

const emptyEquippedItems: EquippedItems = EMPTY_EQUIPPED_ITEMS;

const emptyUnlockContext: UnlockContext = {
  totalSteps: 0,
  dailyStreak: 0,
  characterLevel: 1,
  unlockedAchievementIds: [],
};

export function isStoreItemUnlocked(
  requirement: StoreUnlockRequirement,
  context: UnlockContext,
): boolean {
  switch (requirement.type) {
    case 'none':
      return true;
    case 'totalSteps':
      return context.totalSteps >= requirement.amount;
    case 'dailyStreak':
      return context.dailyStreak >= requirement.amount;
    case 'characterLevel':
      return context.characterLevel >= requirement.amount;
    case 'achievement':
      return context.unlockedAchievementIds.includes(
        requirement.achievementId,
      );
  }
}

export interface InventoryStore {
  inventory: InventoryItem[];
  storeItems: StoreItem[];
  clothingValidation: Readonly<Record<string, ClothingValidationStatus>>;
  equipped: EquippedItems;
  savedEquipment: EquippedItems;
  hasHydrated: boolean;
  setCatalog: (items: readonly StoreItem[]) => void;
  addItem: (
    storeItemId: string,
    userId: string,
    source: InventoryAcquisitionSource,
  ) => InventoryItem | null;
  purchaseItem: (
    storeItemId: string,
    userId?: string,
    context?: UnlockContext,
  ) => PurchaseResult;
  equipItem: (storeItemId: string) => boolean;
  unequipItem: (storeItemId: string) => void;
  setEquipment: (equipment: EquippedItems) => void;
  clearEquipment: () => void;
  saveCombination: (equipment: EquippedItems) => void;
  ownsItem: (storeItemId: string) => boolean;
  reset: () => void;
  setHasHydrated: (value: boolean) => void;
}

const initialInventoryState = {
  inventory: [] as InventoryItem[],
  storeItems: STORE_ITEMS.map((item) => ({
    ...item,
    isAvailable: item.isAvailable && (
      !item.clothingManifestId ||
      CLOTHING_VALIDATION_BY_ITEM_ID[item.clothingManifestId]?.isProductionReady === true
    ),
  })) as StoreItem[],
  clothingValidation: CLOTHING_VALIDATION_BY_ITEM_ID,
  equipped: emptyEquippedItems,
  savedEquipment: emptyEquippedItems,
};

export const useInventoryStore = create<InventoryStore>()(
  persist(
    (set, get) => ({
      ...initialInventoryState,
      hasHydrated: false,
      setCatalog: (storeItems) => set({
        storeItems: storeItems.map((item) => ({
          ...item,
          isAvailable: item.isAvailable && (
            !item.clothingManifestId ||
            CLOTHING_VALIDATION_BY_ITEM_ID[item.clothingManifestId]?.isProductionReady === true
          ),
        })),
      }),
      addItem: (storeItemId, userId, source) => {
        const state = get();
        const storeItem = state.storeItems.find(
          (item) => item.id === storeItemId,
        );
        if (!storeItem) {
          return null;
        }
        const owned = state.inventory.find(
          (item) => item.storeItemId === storeItemId,
        );
        if (owned) {
          return owned;
        }
        const acquiredAt = new Date().toISOString();
        const item: InventoryItem = {
          id: `inventory:${userId}:${storeItemId}`,
          userId,
          storeItemId,
          type: storeItem.type,
          quantity: 1,
          acquiredAt,
          source,
        };
        set({ inventory: [...state.inventory, item] });
        return item;
      },
      purchaseItem: (
        storeItemId,
        userId = 'anonymous',
        context = emptyUnlockContext,
      ) => {
        const state = get();
        const storeItem = state.storeItems.find(
          (item) => item.id === storeItemId,
        );
        if (!storeItem) {
          return { ok: false, reason: 'notFound' };
        }
        if (!storeItem.isAvailable) {
          return { ok: false, reason: 'unavailable' };
        }
        if (
          storeItem.clothingManifestId &&
          !state.clothingValidation[storeItem.clothingManifestId]?.isProductionReady
        ) {
          return { ok: false, reason: 'validationFailed' };
        }
        if (
          !isStoreItemUnlocked(storeItem.unlockRequirement, context)
        ) {
          return { ok: false, reason: 'locked' };
        }
        if (
          state.inventory.some(
            (item) => item.storeItemId === storeItemId,
          )
        ) {
          return { ok: false, reason: 'alreadyOwned' };
        }

        if (
          storeItem.broccoliPrice > 0 &&
          !useRewardStore
            .getState()
            .spendBroccoli(
              storeItem.broccoliPrice,
              `store-purchase:${storeItemId}`,
            )
        ) {
          return { ok: false, reason: 'insufficientBroccoli' };
        }

        const item = get().addItem(storeItemId, userId, 'store');
        return item
          ? { ok: true, item }
          : { ok: false, reason: 'notFound' };
      },
      equipItem: (storeItemId) => {
        const state = get();
        const inventoryItem = state.inventory.find(
          (item) => item.storeItemId === storeItemId,
        );
        if (!inventoryItem) {
          return false;
        }

        if (inventoryItem.type === 'animation') {
          useCharacterStore.getState().unlockAnimation(storeItemId);
          return true;
        }
        const storeItem = state.storeItems.find((item) => item.id === storeItemId);
        if (!storeItem) return false;
        if (
          storeItem.clothingManifestId &&
          !state.clothingValidation[storeItem.clothingManifestId]?.isProductionReady
        ) return false;
        const result = equipStoreItem(state.equipped, storeItem, state.storeItems);
        if (!result.ok) return false;
        set({ equipped: result.equipment });
        useCharacterStore.getState().setEquipment(result.equipment);
        return true;
      },
      unequipItem: (storeItemId) => {
        const state = get();
        const storeItem = state.storeItems.find((item) => item.id === storeItemId);
        const category = storeItem ? getItemEquipmentCategory(storeItem) : null;
        if (!category) return;
        const next = unequipCategory(state.equipped, category);
        set({ equipped: next });
        useCharacterStore.getState().setEquipment(next);
      },
      setEquipment: (equipment) => {
        const normalized = normalizeEquippedItems(equipment);
        set({ equipped: normalized });
        useCharacterStore.getState().setEquipment(normalized);
      },
      clearEquipment: () => {
        const next = normalizeEquippedItems();
        set({ equipped: next });
        useCharacterStore.getState().setEquipment(next);
      },
      saveCombination: (equipment) => {
        const normalized = normalizeEquippedItems(equipment);
        set({ equipped: normalized, savedEquipment: normalized });
        useCharacterStore.getState().setEquipment(normalized);
      },
      ownsItem: (storeItemId) =>
        get().inventory.some((item) => item.storeItemId === storeItemId),
      reset: () => set(initialInventoryState),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('inventory'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        inventory: state.inventory,
        storeItems: state.storeItems,
        equipped: state.equipped,
        savedEquipment: state.savedEquipment,
      }),
      merge: (persisted, current) => {
        const stored = persisted as Partial<InventoryStore>;
        return {
          ...current,
          ...stored,
          storeItems: initialInventoryState.storeItems,
          clothingValidation: CLOTHING_VALIDATION_BY_ITEM_ID,
          equipped: normalizeEquippedItems(stored.equipped),
          savedEquipment: normalizeEquippedItems(
            stored.savedEquipment ?? stored.equipped,
          ),
        };
      },
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const inventoryStore = useInventoryStore;
