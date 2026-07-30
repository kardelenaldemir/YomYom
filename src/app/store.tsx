import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, CharacterRenderer, PrimaryButton, Screen } from '@/components/yomyom';
import type { StoreItem, StoreUnlockRequirement } from '@/domain';
import { useAchievementStore, useAuthStore, useCharacterStore, useInventoryStore, useRewardStore, useStepStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';
import { formatNumber } from '@/utils/format';
import { goBackOrHome } from '@/utils/navigation';

const itemIcons: Record<string, string> = { outfit: '👕', hat: '☀️', shoes: '👟', accessory: '✨', animation: '♫', roomDecoration: '⌂', effect: '★' };

function requirementLabel(requirement: StoreUnlockRequirement) {
  if (requirement.type === 'none') return null;
  if (requirement.type === 'totalSteps') return `${formatNumber(requirement.amount)} toplam adım`;
  if (requirement.type === 'dailyStreak') return `${requirement.amount} günlük seri`;
  if (requirement.type === 'characterLevel') return `Seviye ${requirement.amount}`;
  return 'Başarım ödülü';
}

function isUnlocked(item: StoreItem, context: { totalSteps: number; dailyStreak: number; characterLevel: number; unlockedAchievementIds: string[] }) {
  const rule = item.unlockRequirement;
  if (rule.type === 'none') return true;
  if (rule.type === 'totalSteps') return context.totalSteps >= rule.amount;
  if (rule.type === 'dailyStreak') return context.dailyStreak >= rule.amount;
  if (rule.type === 'characterLevel') return context.characterLevel >= rule.amount;
  return context.unlockedAchievementIds.includes(rule.achievementId);
}

export default function StoreRoute() {
  const items = useInventoryStore((state) => state.storeItems);
  const inventory = useInventoryStore((state) => state.inventory);
  const purchaseItem = useInventoryStore((state) => state.purchaseItem);
  const balance = useRewardStore((state) => state.balance);
  const userId = useAuthStore((state) => state.user?.id) ?? 'anonymous';
  const characterLevel = useCharacterStore((state) => state.level);
  const character = useCharacterStore((state) => state.character);
  const history = useStepStore((state) => state.history);
  const today = useStepStore((state) => state.today);
  const dailyStreak = useStepStore((state) => state.streak.currentDaily);
  const achievements = useAchievementStore((state) => state.userAchievements);
  const [category, setCategory] = useState<'all' | StoreItem['type']>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const totalSteps = useMemo(
    () =>
      history.reduce((sum, record) => sum + record.stepCount, 0) +
      today.stepCount,
    [history, today.stepCount],
  );
  const context = useMemo(() => ({
    totalSteps,
    dailyStreak,
    characterLevel,
    unlockedAchievementIds: achievements.filter((item) => item.unlockedAt).map((item) => item.achievementId),
  }), [achievements, characterLevel, dailyStreak, totalSteps]);
  const visible = category === 'all' ? items : items.filter((item) => item.type === category);

  const buy = (item: StoreItem) => {
    const result = purchaseItem(item.id, userId, context);
    if (result.ok) {
      setNotice(`${item.name} dolabına eklendi!`);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    const messages = { locked: 'Bu eşyanın kilidi henüz açılmadı.', alreadyOwned: 'Bu eşya zaten sende.', insufficientBroccoli: 'Brokoli bakiyen yeterli değil.', notFound: 'Eşya bulunamadı.', unavailable: 'Bu eşya şu an kullanılamıyor.', validationFailed: 'Bu kıyafet rig doğrulaması tamamlanmadan yayınlanamaz.' };
    setNotice(messages[result.reason ?? 'notFound']);
  };

  return (
    <Screen scroll>
      <AppHeader
        onBack={goBackOrHome}
        eyebrow='Adımlarının ödülü'
        title='YomYom mağazası'
        subtitle='Yürüyerek kazandığın brokolilerle görünümünü kişiselleştir.'
        trailing={<View style={styles.balance}><Text style={styles.balanceDot}>●</Text><Text style={styles.balanceText}>{formatNumber(balance)}</Text></View>}
      />
      <Card variant='tinted' style={styles.preview}>
        <CharacterRenderer bodyStage={character?.bodyStage ?? 0} equipment={character?.equippedItems} animation='happy' size={116} />
        <View style={styles.previewCopy}><Text style={styles.previewTitle}>Her eşya adımlarından gelir</Text><Text style={styles.previewDetail}>Gerçek para yok; yeni görünümleri yürüyüşlerin açar.</Text></View>
      </Card>
      <View style={styles.categories}>
        {(['all', 'outfit', 'accessory', 'animation'] as const).map((value) => (
          <Pressable key={value} onPress={() => setCategory(value)} style={[styles.category, category === value && styles.categoryActive]}>
            <Text style={[styles.categoryText, category === value && styles.categoryTextActive]}>{value === 'all' ? 'Tümü' : value === 'outfit' ? 'Kostüm' : value === 'accessory' ? 'Aksesuar' : 'Animasyon'}</Text>
          </Pressable>
        ))}
      </View>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <View style={styles.grid}>
        {visible.map((item) => (
          <StoreItemCard key={item.id} item={item} owned={inventory.some((owned) => owned.storeItemId === item.id)} unlocked={isUnlocked(item, context)} onBuy={() => buy(item)} />
        ))}
      </View>
    </Screen>
  );
}

function StoreItemCard({ item, owned, unlocked, onBuy }: { item: StoreItem; owned: boolean; unlocked: boolean; onBuy: () => void }) {
  return (
    <Card padding='compact' style={styles.itemCard} variant={owned ? 'tinted' : 'elevated'}>
      <View style={styles.itemArt}><Text style={styles.itemIcon}>{itemIcons[item.type] ?? '◆'}</Text><Text style={styles.rarity}>{item.rarity}</Text></View>
      <Text style={styles.itemTitle} numberOfLines={1}>{item.name}</Text>
      <Text style={styles.itemDescription} numberOfLines={2}>{item.description}</Text>
      {!unlocked ? <Text style={styles.locked}>Kilit: {requirementLabel(item.unlockRequirement)}</Text> : null}
      <PrimaryButton
        disabled={!unlocked || owned}
        fullWidth
        label={owned ? 'Sende' : item.broccoliPrice ? `● ${item.broccoliPrice}` : 'Ücretsiz al'}
        onPress={onBuy}
        size='compact'
        variant={owned ? 'secondary' : 'primary'}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  balance: { minWidth: 68, minHeight: 42, borderRadius: radii.pill, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.broccoliLight },
  balanceDot: { color: colors.broccoli },
  balanceText: { ...typography.label, color: colors.broccoliDark },
  preview: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  previewCopy: { flex: 1 },
  previewTitle: { ...typography.h3, color: colors.ink },
  previewDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  categories: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.lg },
  category: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  categoryActive: { backgroundColor: colors.broccoli, borderColor: colors.broccoli },
  categoryText: { ...typography.caption, color: colors.inkMuted },
  categoryTextActive: { color: colors.white },
  notice: { ...typography.label, color: colors.broccoliDark, backgroundColor: colors.broccoliMist, padding: spacing.md, borderRadius: radii.md, marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  itemCard: { width: '47%', gap: spacing.sm },
  itemArt: { minHeight: 92, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.creamDeep },
  itemIcon: { fontSize: 38 },
  rarity: { ...typography.overline, color: colors.inkFaint, marginTop: spacing.xs },
  itemTitle: { ...typography.bodyStrong, color: colors.ink },
  itemDescription: { ...typography.caption, color: colors.inkMuted, minHeight: 32 },
  locked: { ...typography.caption, color: '#9A6B28', minHeight: 32 },
});
