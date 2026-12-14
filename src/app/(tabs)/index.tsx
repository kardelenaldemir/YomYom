import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppHeader, BroccoliMascot, Card, ProgressBar, Screen, StatPill } from '@/components/yomyom';
import { MASCOT_FULL_FORM_DAILY_STEPS, mascotStageForId } from '@/domain';
import { useI18n } from '@/i18n';
import { useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export default function HomeRoute() {
  const { colors } = useAppTheme();
  const { locale, t, formatDistance, formatMinutes, formatNumber, mascotStageLabel } = useI18n();
  const styles = createStyles(colors);
  const today = useStepStore((state) => state.today);
  const mascotProgress = useStepStore((state) => state.mascotProgress);
  const streak = useStepStore((state) => state.streak.currentDaily);
  const remaining = Math.max(0, today.goal - today.stepCount);
  const isGoalComplete = today.goal > 0 && remaining === 0;
  const mascotStage = mascotStageForId(mascotProgress.currentStageId);
  const stageLabel = mascotStageLabel(mascotStage.id);

  // Hedef bu oturumda tamamlandığı an küçük bir başarı titreşimi.
  const previousSteps = useRef<{ date: string; steps: number } | null>(null);
  useEffect(() => {
    const previous = previousSteps.current;
    previousSteps.current = { date: today.date, steps: today.stepCount };
    if (
      previous?.date === today.date &&
      previous.steps < today.goal &&
      today.stepCount >= today.goal
    ) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [today.date, today.goal, today.stepCount]);

  const messageForProgress = () => {
    if (isGoalComplete) return t('Daily goal completed. You found a great rhythm!');
    if (today.stepCount >= today.goal / 2) return t('You’re halfway to today’s goal.');
    if (today.stepCount > 0) return t('Keep going, every step counts.');
    return t('You can start today with a short walk.');
  };

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <AppHeader
        eyebrow={new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
        title={t('Today’s walk')}
        subtitle={messageForProgress()}
      />
      {isGoalComplete ? (
        <Animated.View entering={ZoomIn.springify()}>
          <Card variant='sun' style={styles.celebration}>
            <Text style={styles.celebrationEmoji}>🎉</Text>
            <View style={styles.celebrationCopy}>
              <Text style={styles.celebrationTitle}>{t('Goal complete!')}</Text>
              <Text style={styles.celebrationDetail}>{t('YomYom is proud of you. Every extra step still helps YomYom get fitter.')}</Text>
            </View>
          </Card>
        </Animated.View>
      ) : null}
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
          <View style={styles.stepValueGroup}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.stepValue}>
              {formatNumber(today.stepCount)}
            </Text>
            <Text style={styles.stepUnit}>{t('steps')}</Text>
          </View>
          <ProgressBar value={today.stepCount} max={today.goal} showPercentage size='large' />
          <View style={styles.goalRow}>
            <Text style={styles.stepGoal}>{t('Goal: {count} steps', { count: formatNumber(today.goal) })}</Text>
            <Text style={styles.remaining}>{remaining ? t('{count} more steps', { count: formatNumber(remaining) }) : t('Goal complete!')}</Text>
          </View>
          <View style={styles.yomyomToday}>
            <View style={styles.goalRow}>
              <Text style={styles.yomyomTodayLabel}>{t('For YomYom today')}</Text>
              <Text style={styles.yomyomTodayValue}>
                {t('{count} / {max}', {
                  count: formatNumber(Math.min(today.stepCount, MASCOT_FULL_FORM_DAILY_STEPS)),
                  max: formatNumber(MASCOT_FULL_FORM_DAILY_STEPS),
                })}
              </Text>
            </View>
            <ProgressBar
              accessibilityLabel={t('Today’s steps toward a full YomYom day')}
              color={colors.sun}
              max={MASCOT_FULL_FORM_DAILY_STEPS}
              size='small'
              trackColor={colors.paper}
              value={today.stepCount}
            />
          </View>
        </View>
      </Card>
      <Card
        accessibilityLabel={t('Open YomYom’s week')}
        accessibilityRole='button'
        onPress={() => router.push('/yomyom')}
        padding='compact'
        style={styles.weekLink}
        variant='outlined'
      >
        <Text style={styles.weekLinkText}>{t('YomYom’s week')}</Text>
        <Text style={styles.weekLinkChevron}>›</Text>
      </Card>
      <View style={styles.statsRow}>
        <StatPill label={t('Streak')} value={t('{count} days', { count: streak })} tone='sun' icon={<Text>🔥</Text>} style={styles.stat} />
        <StatPill label={t('Distance')} value={formatDistance(today.distance)} tone='sky' icon={<Text>📍</Text>} style={styles.stat} />
        <StatPill label={t('Active time')} value={formatMinutes(today.activeMinutes)} tone='peach' icon={<Text>⏱️</Text>} style={styles.stat} />
      </View>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  celebration: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  celebrationEmoji: { fontSize: 36 },
  celebrationCopy: { flex: 1, gap: spacing.xs },
  celebrationTitle: { ...typography.h3, color: colors.ink },
  celebrationDetail: { ...typography.caption, color: colors.inkMuted },
  heroCard: { alignItems: 'center', overflow: 'hidden' },
  mascotVisual: { width: '100%', maxWidth: 410, alignSelf: 'center', position: 'relative' },
  mascotBadge: { position: 'absolute', left: spacing.md, bottom: spacing.md, minHeight: 34, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.pill, backgroundColor: colors.paper },
  mascotBadgeText: { ...typography.label, color: colors.brandGreenDark },
  heroCopy: { width: '100%', gap: spacing.md, padding: spacing.xxl },
  stepValueGroup: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, gap: spacing.sm },
  stepValue: { ...typography.display, color: colors.ink, maxWidth: 190 },
  stepUnit: { ...typography.bodyStrong, color: colors.inkMuted },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  stepGoal: { ...typography.bodyStrong, color: colors.inkMuted },
  remaining: { ...typography.label, color: colors.brandGreenDark, textAlign: 'right' },
  yomyomToday: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.line },
  yomyomTodayLabel: { ...typography.caption, color: colors.inkMuted },
  yomyomTodayValue: { ...typography.caption, color: colors.ink, fontWeight: '700' },
  weekLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.lg },
  weekLinkText: { ...typography.bodyStrong, color: colors.brandGreenDark },
  weekLinkChevron: { fontSize: 24, color: colors.inkMuted },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  stat: { flex: 1, minWidth: 0 },
});
