import type {
  EquipmentCategory,
  EquippedItems,
  StoreItem,
} from './models';

export const EMPTY_EQUIPPED_ITEMS: EquippedItems = {
  topId: null,
  bottomId: null,
  fullBodyId: null,
  shoesId: null,
  headwearId: null,
  glassesId: null,
  faceAccessoryId: null,
  handAccessoryId: null,
  backAccessoryId: null,
  tailAccessoryId: null,
  accessoryIds: [],
  roomDecorationIds: [],
};

export const EQUIPMENT_CATEGORY_SLOT: Readonly<Record<EquipmentCategory, keyof EquippedItems>> = {
  top: 'topId',
  bottom: 'bottomId',
  fullBody: 'fullBodyId',
  shoes: 'shoesId',
  headwear: 'headwearId',
  glasses: 'glassesId',
  faceAccessory: 'faceAccessoryId',
  handAccessory: 'handAccessoryId',
  backAccessory: 'backAccessoryId',
  tailAccessory: 'tailAccessoryId',
};

export function getItemEquipmentCategory(item: StoreItem): EquipmentCategory | null {
  if (item.category) return item.category;
  if (item.type === 'outfit') return 'fullBody';
  if (item.type === 'hat') return 'headwear';
  if (item.type === 'shoes') return 'shoes';
  if (item.type === 'accessory') return 'handAccessory';
  return null;
}

export function normalizeEquippedItems(
  equipment?: Partial<EquippedItems> | null,
): EquippedItems {
  return {
    ...EMPTY_EQUIPPED_ITEMS,
    ...equipment,
    fullBodyId: equipment?.fullBodyId ?? equipment?.outfitId ?? null,
    headwearId: equipment?.headwearId ?? equipment?.hatId ?? null,
    shoesId: equipment?.shoesId ?? null,
    accessoryIds: equipment?.accessoryIds ?? [],
    roomDecorationIds: equipment?.roomDecorationIds ?? [],
  };
}

export interface EquipmentChangeResult {
  ok: boolean;
  equipment: EquippedItems;
  message?: string;
}

export function equipStoreItem(
  current: EquippedItems,
  item: StoreItem,
  catalog: readonly StoreItem[],
): EquipmentChangeResult {
  const category = getItemEquipmentCategory(item);
  if (!category) {
    return { ok: false, equipment: current, message: 'Bu ürün giyilebilir bir katman değil.' };
  }
  const normalized = normalizeEquippedItems(current);
  const activeIds = Object.values(normalized).filter(
    (value): value is string => typeof value === 'string',
  );
  const incompatibleIds = new Set(item.equipmentRules?.incompatibleItemIds ?? []);
  const incompatible = activeIds.find((id) => {
    const active = catalog.find((candidate) => candidate.id === id);
    return incompatibleIds.has(id) || active?.equipmentRules?.incompatibleItemIds?.includes(item.id);
  });
  if (incompatible) {
    return {
      ok: false,
      equipment: normalized,
      message: 'Bu iki ürün aynı anda kullanılamıyor.',
    };
  }

  const slot = EQUIPMENT_CATEGORY_SLOT[category];
  const next = { ...normalized, [slot]: item.id } as EquippedItems;
  // A full-body item only suppresses under-layers while it is rendered. Keep
  // the user's actual combination intact so removing the costume restores the
  // top, bottom and shoes without a second wardrobe operation.
  return { ok: true, equipment: next };
}

export function unequipCategory(
  current: EquippedItems,
  category: EquipmentCategory,
): EquippedItems {
  const normalized = normalizeEquippedItems(current);
  return { ...normalized, [EQUIPMENT_CATEGORY_SLOT[category]]: null } as EquippedItems;
}
