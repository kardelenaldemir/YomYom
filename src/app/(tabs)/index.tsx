import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, CharacterRenderer, ProgressBar, ProgressRing, Screen, SectionHeader, StatPill, type YomYomAnimationState } from '@/components/yomyom';
import { useCharacterStore, useRewardStore, useStepStore } from '@/stores';
import { getBodyStageLabel } from '@/domain';
import { colors, radii, spacing, typography } from '@/theme';
import { formatDistance, formatMinutes, formatNumber } from '@/utils/format';

function animationForProgress(progress: number): YomYomAnimationState {
  if (progress >= 1) return 'celebrating';
  if (progress >= 0.75) return 'running';
  if (progress >= 0.5) return 'happy';
  if (progress >= 0.25) return 'waving';
  return progress > 0 ? 'walking' : 'wakingUp';
}

function messageForProgress(steps: number, goal: number) {
  if (steps >= goal) return 'Günlük hedef tamamlandı! YomYom seninle kutluyor.';
  if (steps >= goal / 2) return 'Bugünkü hedefinin yarısını tamamladın!';
  if (steps > 0) return `Hedefine ${formatNumber(goal - steps)} adım kaldı.`;
  return 'Bugün küçük bir yürüyüşle başlayabiliriz.';
}

export default function HomeRoute() {
  const today = useStepStore((state) => state.today);
  const streak = useStepStore((state) => state.streak.currentDaily);
  const isSyncing = useStepStore((state) => state.isSyncing);
  const balance = useRewardStore((state) => state.balance);
  const character = useCharacterStore((state) => state.character);
  const lastBodyMessage = useCharacterStore((state) => state.lastBodyMessage);
  const level = Math.min(5, Math.max(1, character?.level ?? 1));
  const progress = today.goal > 0 ? today.stepCount / today.goal : 0;
  const remaining = Math.max(0, today.goal - today.stepCount);
  const animation = animationForProgress(progress);
  const setAnimation = useCharacterStore((state) => state.setAnimation);
  const feedBroccoli = useCharacterStore((state) => state.feedBroccoli);
  const [mockNotice, setMockNotice] = useState<string | null>(null);

  useEffect(() => {
    if (character?.animation !== 'transforming') return undefined;
    const timeout = setTimeout(() => setAnimation('happy'), 1_600);
    return () => clearTimeout(timeout);
  }, [character?.animation, setAnimation]);

  const reactToTap = () => {
    setAnimation('surprised');
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => setAnimation(animation), 900);
  };

  const addMockSteps = () => {
    const stepState = useStepStore.getState();
    const outcome = stepState.synchronizeSteps({
      steps: stepState.today.stepCount + 500,
      source: 'mock',
      sourceRecordId: `mock-walk:${Date.now()}`,
    });
    const rewardMessage = outcome.broccoliAwarded > 0
      ? `+${outcome.broccoliAwarded} brokoli kazandın!`
      : '500 test adımı eklendi.';
    setMockNotice(rewardMessage);
    void Haptics.notificationAsync(
      outcome.broccoliAwarded > 0
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
  };

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <AppHeader
        eyebrow={new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
        title='Bugünün yürüyüşü'
        subtitle={messageForProgress(today.stepCount, today.goal)}
        trailing={
          <Pressable onPress={() => router.push('/store')} style={styles.balance}>
            <Text style={styles.broccoli}>●</Text>
            <Text style={styles.balanceText}>{formatNumber(balance)}</Text>
          </Pressable>
        }
      />
      <Card style={styles.heroCard} variant='tinted' padding='roomy'>
        <View style={styles.ringWrap}>
          <ProgressRing
            value={today.stepCount}
            max={today.goal}
            size={236}
            showPercentage={false}
            centerContent={
              <CharacterRenderer
                bodyStage={character?.bodyStage ?? 0}
                equipment={character?.equippedItems}
                animation={character?.animation || animation}
                size={188}
                onPress={reactToTap}
              />
            }
          />
        </View>
        <View style={styles.stepCopy}>
          <Text style={styles.stepCount}>{formatNumber(today.stepCount)}</Text>
          <Text style={styles.stepGoal}>/ {formatNumber(today.goal)} adım</Text>
        </View>
        <ProgressBar value={today.stepCount} max={today.goal} showPercentage size='large' />
        <Text style={styles.remaining}>{remaining ? `${formatNumber(remaining)} adım daha` : 'Bugünün hedefi tamam!'}</Text>
      </Card>
      {__DEV__ ? (
        <Card variant='outlined' padding='compact' style={styles.mockCard}>
          <View style={styles.mockCopy}>
            <Text style={styles.mockTitle}>Mock yürüyüş</Text>
            <Text style={styles.mockDetail}>500 adım = 1 brokoli · %50 hedefte +3 · %100’de +10 · %150’de +5 bonus.</Text>
            {mockNotice ? <Text style={styles.mockNotice}>{mockNotice}</Text> : null}
          </View>
          <Pressable onPress={addMockSteps} style={styles.mockButton}>
            <Text style={styles.mockButtonText}>+500 adım</Text>
          </Pressable>
        </Card>
      ) : null}
      <Card variant='peach' padding='compact' style={styles.bodyStageCard}>
        <View style={styles.bodyStageHeader}>
          <View>
            <Text style={styles.bodyStageEyebrow}>7 günlük YomYom değişimi</Text>
            <Text style={styles.bodyStageTitle}>{getBodyStageLabel(character?.bodyStage ?? 0)}</Text>
          </View>
          <Text style={styles.bodyStageValue}>{(character?.bodyStage ?? 0) > 0 ? '+' : ''}{character?.bodyStage ?? 0}</Text>
        </View>
        <View style={styles.stageTrack}>
          {Array.from({ length: 15 }, (_, index) => index - 7).map((stage) => (
            <View key={stage} style={[styles.stageDot, stage === (character?.bodyStage ?? 0) && styles.stageDotActive]} />
          ))}
        </View>
        <Text style={styles.bodyStageMessage}>{lastBodyMessage ?? 'Gövde aşaması yalnızca kapanan günler için bir kez hesaplanır.'}</Text>
      </Card>
      <SectionHeader title='Bugünün özeti' actionLabel={isSyncing ? 'Senkronize ediliyor' : 'Canlı'} />
      <View style={styles.statsGrid}>
        <StatPill label='Seri' value={`${streak} gün`} tone='sun' icon={<Text>🔥</Text>} style={styles.stat} />
        <StatPill label='Mesafe' value={formatDistance(today.distance)} tone='sky' icon={<Text>↗</Text>} style={styles.stat} />
        <StatPill label='Aktif süre' value={formatMinutes(today.activeMinutes)} tone='peach' icon={<Text>◷</Text>} style={styles.stat} />
        <StatPill label='Bugün kazanılan' value={`${today.broccoliEarned} brokoli`} tone='green' icon={<Text>●</Text>} style={styles.stat} />
      </View>
      <Card style={styles.levelCard}>
        <View style={styles.levelBadge}><Text style={styles.levelNumber}>{level}</Text></View>
        <View style={styles.levelCopy}>
          <Text style={styles.levelTitle}>{character?.evolution.displayName ?? 'Başlangıç YomYom'}</Text>
          <Text style={styles.levelDetail}>{formatNumber(character?.fitnessPoints ?? 0)} kondisyon puanı</Text>
        </View>
        <Pressable onPress={() => { const fed = feedBroccoli(1); if (fed) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }} style={styles.feedButton}>
          <Text style={styles.feedText}>Besle</Text>
        </Pressable>
      </Card>
      <View style={styles.quickRow}>
        <Pressable onPress={() => router.push('/store')} style={styles.quickButton}><Text style={styles.quickIcon}>◇</Text><Text style={styles.quickText}>Mağaza</Text></Pressable>
        <Pressable onPress={() => router.push('/wardrobe')} style={styles.quickButton}><Text style={styles.quickIcon}>◆</Text><Text style={styles.quickText}>Kostümler</Text></Pressable>
        <Pressable onPress={() => router.push('/stats')} style={styles.quickButton}><Text style={styles.quickIcon}>▥</Text><Text style={styles.quickText}>Geçmiş</Text></Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  balance: { minWidth: 68, height: 42, paddingHorizontal: spacing.md, borderRadius: radii.pill, backgroundColor: colors.broccoliLight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  broccoli: { color: colors.broccoli, fontSize: 16 },
  balanceText: { ...typography.label, color: colors.broccoliDark },
  heroCard: { alignItems: 'center', gap: spacing.md },
  ringWrap: { height: 240, alignItems: 'center', justifyContent: 'center' },
  stepCopy: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  stepCount: { ...typography.display, color: colors.ink },
  stepGoal: { ...typography.bodyStrong, color: colors.inkMuted },
  remaining: { ...typography.label, color: colors.broccoliDark },
  mockCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
  mockCopy: { flex: 1 },
  mockTitle: { ...typography.bodyStrong, color: colors.ink },
  mockDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  mockNotice: { ...typography.label, color: colors.broccoliDark, marginTop: spacing.sm },
  mockButton: { minHeight: 44, minWidth: 112, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.broccoli },
  mockButtonText: { ...typography.label, color: colors.white },
  bodyStageCard: { gap: spacing.md, marginTop: spacing.md },
  bodyStageHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bodyStageEyebrow: { ...typography.overline, color: colors.broccoli },
  bodyStageTitle: { ...typography.h3, color: colors.ink, marginTop: spacing.xs },
  bodyStageValue: { ...typography.h2, color: colors.broccoliDark },
  stageTrack: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stageDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lineStrong },
  stageDotActive: { width: 15, height: 15, borderRadius: 8, backgroundColor: colors.broccoli },
  bodyStageMessage: { ...typography.caption, color: colors.inkMuted },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '47%' },
  levelCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xl },
  levelBadge: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sunLight },
  levelNumber: { ...typography.h2, color: colors.ink },
  levelCopy: { flex: 1 },
  levelTitle: { ...typography.bodyStrong, color: colors.ink },
  levelDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  feedButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.pill, backgroundColor: colors.broccoliMist },
  feedText: { ...typography.label, color: colors.broccoliDark },
  quickRow: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.xl },
  quickButton: { flex: 1, minHeight: 82, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  quickIcon: { ...typography.h3, color: colors.broccoli },
  quickText: { ...typography.caption, color: colors.ink },
});
