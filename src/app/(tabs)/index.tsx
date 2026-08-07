import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, BroccoliMascot, Card, ProgressBar, Screen, SectionHeader, StatPill } from '@/components/yomyom';
import { MASCOT_STAGES, mascotStageForId } from '@/domain';
import { useI18n } from '@/i18n';
import { requestInterstitialAd } from '@/services/adsBridge';
import { useAdsStore, useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export default function HomeRoute() {
  const { colors } = useAppTheme();
  const { locale, t, formatDistance, formatMinutes, formatNumber, formatPercent, mascotStageLabel } = useI18n();
  const styles = createStyles(colors);
  const today = useStepStore((state) => state.today);
  const mascotProgress = useStepStore((state) => state.mascotProgress);
  const streak = useStepStore((state) => state.streak.currentDaily);
  const longestStreak = useStepStore((state) => state.streak.longestDaily);
  const isSyncing = useStepStore((state) => state.isSyncing);
  const canShowInterstitial = useAdsStore((state) => state.canShowInterstitial);
  const markInterstitialShown = useAdsStore((state) => state.markInterstitialShown);
  const progress = today.goal > 0 ? today.stepCount / today.goal : 0;
  const remaining = Math.max(0, today.goal - today.stepCount);

  useEffect(() => {
    // Günlük hedef tamamlanınca, günde en fazla bir kez geçiş reklamı
    // gösterilir. Reklam hazır değilse (Expo Go, yükleme sürüyor) adsBridge
    // sessizce hiçbir şey yapmaz.
    if (today.goal <= 0 || today.stepCount < today.goal) return;
    if (!canShowInterstitial(today.date)) return;
    markInterstitialShown(today.date);
    requestInterstitialAd();
  }, [canShowInterstitial, markInterstitialShown, today.date, today.goal, today.stepCount]);
  const mascotStage = mascotStageForId(mascotProgress.currentStageId);
  const bestMascotStage = mascotStageForId(mascotProgress.bestStageId);
  const stageLabel = mascotStageLabel(mascotStage.id);
  const bestStageLabel = mascotStageLabel(bestMascotStage.id);
  const messageForProgress = () => {
    if (today.stepCount >= today.goal) return t('Daily goal completed. You found a great rhythm!');
    if (today.stepCount >= today.goal / 2) return t('You’re halfway to today’s goal.');
    if (today.stepCount > 0) {
      return t('{count} steps left to reach your goal.', {
        count: formatNumber(today.goal - today.stepCount),
      });
    }
    return t('You can start today with a short walk.');
  };

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <AppHeader
        eyebrow={new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
        title={t('Today’s walk')}
        subtitle={messageForProgress()}
      />
      <Card style={styles.heroCard} variant='tinted' padding='none'>
        <View style={styles.mascotVisual}>
          <BroccoliMascot
            outfit='orange-active'
            stage={mascotStage.id}
            stageLabel={stageLabel}
            testID='home-broccoli-mascot'
          />
          <View style={styles.mascotBadge}>
            <Text style={styles.mascotBadgeText}>YomYom · {stageLabel}</Text>
          </View>
        </View>
        <View style={styles.heroCopy}>
          <View style={styles.stepSummary}>
            <View style={styles.stepValueGroup}>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.stepValue}>
                {formatNumber(today.stepCount)}
              </Text>
              <Text style={styles.stepUnit}>{t('steps')}</Text>
            </View>
          </View>
          <View
            accessibilityLabel={t('YomYom movement level: {level} of 7', { level: mascotStage.level })}
            accessibilityRole='progressbar'
            accessibilityValue={{ min: 1, max: 7, now: mascotStage.level }}
            style={styles.stageBar}
          >
            {MASCOT_STAGES.map((stage) => (
              <View
                key={stage.id}
                style={[
                  styles.stageSegment,
                  stage.level <= mascotStage.level && styles.stageSegmentActive,
                  stage.level === mascotStage.level && styles.stageSegmentCurrent,
                ]}
              />
            ))}
          </View>
          <Text style={styles.stageCaption}>{t('Movement form from the last 14 valid days · {level}/7 · Best: {best}', { level: mascotStage.level, best: bestStageLabel })}</Text>
          <ProgressBar value={today.stepCount} max={today.goal} showPercentage size='large' />
          <View style={styles.goalRow}>
            <Text style={styles.stepGoal}>{t('Goal: {count} steps', { count: formatNumber(today.goal) })}</Text>
            <Text style={styles.remaining}>{remaining ? t('{count} more steps', { count: formatNumber(remaining) }) : t('Goal complete!')}</Text>
          </View>
        </View>
      </Card>
      <SectionHeader title={t('Today’s summary')} actionLabel={isSyncing ? t('Syncing') : t('Live')} />
      <View style={styles.statsGrid}>
        <StatPill label={t('Streak')} value={t('{count} days', { count: streak })} tone='sun' icon={<Text>↗</Text>} style={styles.stat} />
        <StatPill label={t('Distance')} value={formatDistance(today.distance)} tone='sky' icon={<Text>—</Text>} style={styles.stat} />
        <StatPill label={t('Active time')} value={formatMinutes(today.activeMinutes)} tone='peach' icon={<Text>◷</Text>} style={styles.stat} />
        <StatPill label={t('Goal progress')} value={formatPercent(progress * 100)} tone='green' icon={<Text>✓</Text>} style={styles.stat} />
      </View>
      <Card style={styles.streakCard}>
        <View style={styles.streakBadge}><Text style={styles.streakNumber}>{longestStreak}</Text></View>
        <View style={styles.streakCopy}>
          <Text style={styles.streakTitle}>{t('Your longest goal streak')}</Text>
          <Text style={styles.streakDetail}>{t('Total number of consecutive days you kept your rhythm')}</Text>
        </View>
      </Card>
      <View style={styles.quickRow}>
        <Pressable accessibilityRole='button' onPress={() => router.push('/stats')} style={styles.quickButton}><Text style={styles.quickIcon}>▥</Text><Text style={styles.quickText}>{t('History')}</Text></Pressable>
        <Pressable accessibilityRole='button' onPress={() => router.push('/achievements')} style={styles.quickButton}><Text style={styles.quickIcon}>★</Text><Text style={styles.quickText}>{t('Achievements')}</Text></Pressable>
        <Pressable accessibilityRole='button' onPress={() => router.push('/settings/goal')} style={styles.quickButton}><Text style={styles.quickIcon}>◎</Text><Text style={styles.quickText}>{t('Goal')}</Text></Pressable>
      </View>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  heroCard: { alignItems: 'center', overflow: 'hidden' },
  mascotVisual: { width: '100%', maxWidth: 410, alignSelf: 'center', position: 'relative' },
  mascotBadge: { position: 'absolute', left: spacing.md, bottom: spacing.md, minHeight: 34, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.pill, backgroundColor: colors.paper },
  mascotBadgeText: { ...typography.label, color: colors.brandGreenDark },
  heroCopy: { width: '100%', gap: spacing.md, padding: spacing.xxl },
  stepSummary: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md },
  stepValueGroup: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, gap: spacing.sm },
  stepValue: { ...typography.display, color: colors.ink, maxWidth: 190 },
  stepUnit: { ...typography.bodyStrong, color: colors.inkMuted },
  stageBar: { width: '100%', flexDirection: 'row', gap: spacing.xs },
  stageSegment: { flex: 1, height: 8, borderRadius: radii.pill, backgroundColor: colors.brandGreenLight },
  stageSegmentActive: { backgroundColor: colors.brandGreen },
  stageSegmentCurrent: { backgroundColor: colors.sun },
  stageCaption: { ...typography.caption, color: colors.inkMuted },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  stepGoal: { ...typography.bodyStrong, color: colors.inkMuted },
  remaining: { ...typography.label, color: colors.brandGreenDark, textAlign: 'right' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '47%' },
  streakCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xl },
  streakBadge: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sunLight },
  streakNumber: { ...typography.h2, color: colors.ink },
  streakCopy: { flex: 1 },
  streakTitle: { ...typography.bodyStrong, color: colors.ink },
  streakDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  quickRow: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.xl },
  quickButton: { flex: 1, minHeight: 82, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  quickIcon: { ...typography.h3, color: colors.brandGreen },
  quickText: { ...typography.caption, color: colors.ink },
});
