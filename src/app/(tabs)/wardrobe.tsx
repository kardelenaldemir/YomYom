import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { buildCharacterRenderPlan } from '@/character/renderPlan';
import {
  AppHeader,
  Card,
  CharacterRenderer,
  PrimaryButton,
  Screen,
} from '@/components/yomyom';
import { CLOTHING_MANIFESTS_BY_ITEM_ID } from '@/config/clothingCatalog';
import {
  EMPTY_EQUIPPED_ITEMS,
  equipStoreItem,
  getBodyStageLabel,
  getItemEquipmentCategory,
  normalizeEquippedItems,
  unequipCategory,
} from '@/domain';
import type {
  CharacterFacing,
} from '@/components/yomyom';
import type { BodyStage, EquippedItems, StoreItem } from '@/domain';
import { useCharacterStore, useInventoryStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';

type CategoryFilter = 'all' | 'clothing' | 'head' | 'extras';

const categoryFilters: readonly { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'clothing', label: 'Kıyafet' },
  { id: 'head', label: 'Baş & yüz' },
  { id: 'extras', label: 'Aksesuar' },
];

function categoryMatches(item: StoreItem, filter: CategoryFilter): boolean {
  if (filter === 'all') return Boolean(getItemEquipmentCategory(item));
  const category = getItemEquipmentCategory(item);
  if (filter === 'clothing') return category === 'top' || category === 'bottom' || category === 'fullBody' || category === 'shoes';
  if (filter === 'head') return category === 'headwear' || category === 'glasses' || category === 'faceAccessory';
  return category === 'handAccessory' || category === 'backAccessory' || category === 'tailAccessory';
}

function equipmentIds(equipment: EquippedItems): string[] {
  return [
    equipment.topId,
    equipment.bottomId,
    equipment.fullBodyId,
    equipment.shoesId,
    equipment.headwearId,
    equipment.glassesId,
    equipment.faceAccessoryId,
    equipment.handAccessoryId,
    equipment.backAccessoryId,
    equipment.tailAccessoryId,
  ].filter((id): id is string => Boolean(id));
}

function itemIcon(item: StoreItem): string {
  const category = getItemEquipmentCategory(item);
  if (category === 'top') return '👕';
  if (category === 'bottom') return '🩳';
  if (category === 'fullBody') return '🥋';
  if (category === 'shoes') return '👟';
  if (category === 'headwear') return '👒';
  if (category === 'glasses') return '👓';
  if (category === 'backAccessory') return '🪽';
  if (category === 'tailAccessory') return '🌱';
  if (category === 'faceAccessory') return '⭐';
  return '✨';
}

export default function WardrobeRoute() {
  const inventory = useInventoryStore((state) => state.inventory);
  const catalog = useInventoryStore((state) => state.storeItems);
  const equipped = useInventoryStore((state) => state.equipped);
  const savedEquipment = useInventoryStore((state) => state.savedEquipment);
  const saveCombination = useInventoryStore((state) => state.saveCombination);
  const character = useCharacterStore((state) => state.character);
  const [draft, setDraft] = useState(() => normalizeEquippedItems(equipped));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [facing, setFacing] = useState<CharacterFacing>('front');
  const [zoom, setZoom] = useState(1);
  const [previewStage, setPreviewStage] = useState<BodyStage>(character?.bodyStage ?? 0);
  const [message, setMessage] = useState('Bir ürüne dokunarak YomYom üzerinde dene.');
  const ownedIds = useMemo(
    () => new Set(inventory.map((item) => item.storeItemId)),
    [inventory],
  );
  const visibleItems = useMemo(
    () => catalog.filter((item) => item.isAvailable && categoryMatches(item, filter)),
    [catalog, filter],
  );
  const selected = catalog.find((item) => item.id === selectedId);
  const unownedDraftIds = equipmentIds(draft).filter((id) => !ownedIds.has(id));
  const renderPlan = useMemo(
    () => buildCharacterRenderPlan({
      animationName: 'idle',
      bodyStage: previewStage,
      equipment: draft,
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
      progress: 0,
    }),
    [draft, previewStage],
  );
  const hiddenItemIds = useMemo(
    () => new Set(renderPlan.suppressedItemIds),
    [renderPlan.suppressedItemIds],
  );

  const previewItem = (item: StoreItem) => {
    const result = equipStoreItem(draft, item, catalog);
    setSelectedId(item.id);
    if (!result.ok) {
      setMessage(result.message ?? 'Bu ürün şu an birlikte kullanılamıyor.');
      return;
    }
    setDraft(result.equipment);
    setMessage(
      ownedIds.has(item.id)
        ? `${item.name} kombinasyona eklendi.`
        : `${item.name} yalnızca önizleniyor; kaydetmek için önce satın almalısın.`,
    );
    void Haptics.selectionAsync();
  };

  const removeSelected = () => {
    if (!selected) return;
    const category = getItemEquipmentCategory(selected);
    if (!category) return;
    setDraft((current) => unequipCategory(current, category));
    setMessage(`${selected.name} çıkarıldı.`);
  };

  const persistCombination = () => {
    if (unownedDraftIds.length > 0) {
      setMessage('Satın alınmamış ürünler kalıcı olarak giyilemez.');
      return;
    }
    saveCombination(draft);
    setMessage('Kombinasyon kaydedildi ve tüm ekranlara uygulandı.');
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  return (
    <Screen scroll>
      <AppHeader
        eyebrow='Katmanlı prova stüdyosu'
        title='YomYom’un dolabı'
        subtitle={`${getBodyStageLabel(previewStage)} · ${previewStage > 0 ? '+' : ''}${previewStage} · ${equipmentIds(draft).length} katman`}
        trailing={(
          <View style={styles.headerActions}>
            {__DEV__ ? <PrimaryButton fullWidth={false} label='Lab' onPress={() => router.push('/dev/clothing-lab')} size='compact' variant='ghost' /> : null}
            <PrimaryButton fullWidth={false} label='Mağaza' onPress={() => router.push('/store')} size='compact' variant='secondary' />
          </View>
        )}
      />

      <Card variant='peach' style={styles.preview}>
        <CharacterRenderer
          bodyStage={previewStage}
          equipment={draft}
          animation='idle'
          facing={facing}
          zoom={zoom}
          size={252}
        />
        <View style={styles.previewControls}>
          <Control label='↶' onPress={() => setFacing(facing === 'left' ? 'right' : 'left')} />
          <Control label='−' onPress={() => setZoom((value) => Math.max(0.8, value - 0.1))} />
          <Text style={styles.zoomLabel}>%{Math.round(zoom * 100)}</Text>
          <Control label='+' onPress={() => setZoom((value) => Math.min(1.3, value + 0.1))} />
          <Control label='↷' onPress={() => setFacing(facing === 'right' ? 'left' : 'right')} />
        </View>
        <View style={styles.stageControls}>
          <Control label='−' onPress={() => setPreviewStage((value) => Math.max(-7, value - 1) as BodyStage)} />
          <View style={styles.stageCopy}>
            <Text style={styles.stageTitle}>{getBodyStageLabel(previewStage)}</Text>
            <Text style={styles.stageHint}>Beden önizlemesi · kaydedilmez</Text>
          </View>
          <Control label='+' onPress={() => setPreviewStage((value) => Math.min(7, value + 1) as BodyStage)} />
        </View>
        <Text style={styles.message}>{message}</Text>
      </Card>

      <View style={styles.filters}>
        {categoryFilters.map((item) => (
          <Pressable key={item.id} onPress={() => setFilter(item.id)} style={[styles.filter, filter === item.id && styles.filterActive]}>
            <Text style={[styles.filterText, filter === item.id && styles.filterTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.grid}>
        {visibleItems.map((item) => {
          const active = equipmentIds(draft).includes(item.id);
          const owned = ownedIds.has(item.id);
          const hidden = active && hiddenItemIds.has(item.id);
          const wornLabel = hidden ? 'Gizli' : 'Üzerinde';
          return (
            <Pressable key={item.id} onPress={() => previewItem(item)} style={[styles.item, active && styles.itemActive]}>
              <Text style={styles.itemIcon}>{itemIcon(item)}</Text>
              <Text numberOfLines={2} style={styles.itemName}>{item.name}</Text>
              <Text style={[styles.itemState, owned ? styles.owned : styles.previewOnly]}>{owned ? (active ? wornLabel : 'Sende') : 'Dene'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.actions}>
        {selected && !ownedIds.has(selected.id) ? <PrimaryButton label='Mağazada satın al' onPress={() => router.push('/store')} /> : null}
        <PrimaryButton disabled={!selected} label='Seçileni çıkar' onPress={removeSelected} variant='secondary' />
        <PrimaryButton label='Tümünü çıkar' onPress={() => { setDraft(normalizeEquippedItems(EMPTY_EQUIPPED_ITEMS)); setMessage('Tüm katmanlar geçici olarak çıkarıldı.'); }} variant='ghost' />
        <PrimaryButton label='Son kayda dön' onPress={() => { setDraft(normalizeEquippedItems(savedEquipment)); setMessage('Son kaydedilen kombinasyon geri yüklendi.'); }} variant='secondary' />
        <PrimaryButton disabled={unownedDraftIds.length > 0} label='Kombinasyonu kaydet' onPress={persistCombination} />
      </View>
    </Screen>
  );
}

function Control({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole='button' onPress={onPress} style={styles.control}><Text style={styles.controlText}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  preview: { alignItems: 'center', gap: spacing.md },
  previewControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  stageControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  stageCopy: { minWidth: 150, alignItems: 'center' },
  stageTitle: { ...typography.bodyStrong, color: colors.ink },
  stageHint: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  control: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },
  controlText: { ...typography.h3, color: colors.broccoliDark },
  zoomLabel: { ...typography.caption, minWidth: 48, textAlign: 'center', color: colors.inkMuted },
  message: { ...typography.caption, color: colors.broccoliDark, textAlign: 'center' },
  filters: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.lg },
  filter: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  filterActive: { backgroundColor: colors.broccoli, borderColor: colors.broccoli },
  filterText: { ...typography.caption, color: colors.inkMuted },
  filterTextActive: { color: colors.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  item: { width: '30%', minHeight: 142, padding: spacing.sm, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  itemActive: { borderColor: colors.broccoli, backgroundColor: colors.broccoliMist },
  itemIcon: { fontSize: 33 },
  itemName: { ...typography.caption, color: colors.ink, textAlign: 'center' },
  itemState: { ...typography.overline, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radii.pill },
  owned: { color: colors.broccoliDark, backgroundColor: colors.broccoliLight },
  previewOnly: { color: '#8B6424', backgroundColor: colors.sunLight },
  actions: { gap: spacing.sm, paddingVertical: spacing.xl },
});
