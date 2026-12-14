import { StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  BroccoliMascot,
  Card,
  ProgressBar,
  Screen,
  SectionHeader,
} from '@/components/yomyom';
import {
  MASCOT_ACTIVITY_WINDOW_DAYS,
  MASCOT_FULL_FORM_DAILY_STEPS,
  MASCOT_STAGES,
  addDays,
  calculateMascotAverageDailySteps,
  mascotStageForId,
  nextMascotStage,
} from '@/domain';
import { useI18n } from '@/i18n';
import { useStepStore } from '@/stores';
import {
  radii,
  spacing,
  typography,
  useAppTheme,
  type AppColors,
} from '@/theme';

/**
 * YomYom'un haftası: maskot, son 7 günün ortalaması, o günlerin adımları ve
 * formların hangi ortalamayla açıldığı. Tek kural var: ne kadar çok yürürsen
 * YomYom o kadar fit olur.
 */
export default function YomYomWeekRoute() {
  const { colors } = useAppTheme();
  const { locale, t, formatNumber, mascotStageLabel } = useI18n();
  const styles = createStyles(colors);
  const today = useStepStore((state) => state.today);
  const history = useStepStore((state) => state.history);
  const streak = useStepStore((state) => state.streak.currentDaily);
  const mascotProgress = useStepStore((state) => state.mascotProgress);

  const currentStage = mascotStageForId(mascotProgress.currentStageId);
  const nextStage = nextMascotStage(currentStage.id);
  const isTopForm = nextStage.level === currentStage.level;
  const averageSteps = calculateMascotAverageDailySteps(history, today.date);

  // Formu belirleyen günler: dünden geriye 7 takvim günü, eskiden yeniye.
  const windowDates = Array.from(
    { length: MASCOT_ACTIVITY_WINDOW_DAYS },
    (_, index) => addDays(today.date, index - MASCOT_ACTIVITY_WINDOW_DAYS),
  );
  const stepsByDate = new Map<string, number>();
  for (const record of history) {
    if (record.source === 'unknown' || record.lastSyncedAt === null) continue;
    stepsByDate.set(
      record.date,
      Math.max(stepsByDate.get(record.date) ?? 0, record.stepCount),
    );
  }
  const compactNumber = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  });

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <AppHeader
        eyebrow={t('YomYom’s week')}
        title={mascotStageLabel(currentStage.id)}
        subtitle={t('The more you walk, the fitter YomYom gets.')}
        trailing={
          <View
            accessibilityLabel={t('{count}-day streak', { count: streak })}
            style={styles.headerStreak}
          >
            <Text style={styles.headerStreakIcon}>🔥</Text>
            <Text style={styles.headerStreakText}>{streak}</Text>
          </View>
        }
      />

      <Card variant='sun' padding='none' style={styles.hero}>
        <View style={styles.heroVisual}>
          <BroccoliMascot
            stage={currentStage.id}
            stageLabel={mascotStageLabel(currentStage.id)}
            style={styles.mascot}
          />
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>
              {t('LEVEL {level}', { level: currentStage.level })}
            </Text>
          </View>
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>
            {t('This week: {count} steps a day on average', {
              count: formatNumber(averageSteps),
            })}
          </Text>
          <Text style={styles.heroDetail}>
            {isTopForm
              ? t('YomYom is in top shape. Keep averaging 10,000 steps to stay here.')
              : t('Average {count} steps a day and YomYom becomes {stage} 💪', {
                  count: formatNumber(nextStage.minAverageDailySteps),
                  stage: mascotStageLabel(nextStage.id),
                })}
          </Text>
          <ProgressBar
            accessibilityLabel={t('Progress toward the next YomYom form')}
            color={colors.brandGreen}
            max={
              isTopForm
                ? MASCOT_FULL_FORM_DAILY_STEPS
                : nextStage.minAverageDailySteps
            }
            size='large'
            trackColor={colors.paper}
            value={averageSteps}
          />
        </View>
      </Card>

      <SectionHeader
        title={t('Last 7 days')}
        subtitle={t('YomYom’s form comes from these days. 10,000 steps fills a bar.')}
      />
      <Card style={styles.weekCard}>
        <View style={styles.weekDays}>
          {windowDates.map((date) => {
            const steps = stepsByDate.get(date) ?? 0;
            const fill = Math.min(1, steps / MASCOT_FULL_FORM_DAILY_STEPS);
            const dateValue = new Date(`${date}T12:00:00`);
            const dayName = new Intl.DateTimeFormat(locale, {
              weekday: 'short',
            }).format(dateValue);

            return (
              <View
                accessibilityLabel={t('{date}: {count} steps', {
                  date: dayName,
                  count: formatNumber(steps),
                })}
                key={date}
                style={styles.dayItem}
              >
                <Text numberOfLines={1} style={styles.dayValue}>
                  {steps > 0 ? compactNumber.format(steps) : '–'}
                </Text>
                <View style={styles.dayTrack}>
                  <View
                    style={[
                      styles.dayFill,
                      fill >= 1 && styles.dayFillFull,
                      { height: `${Math.max(fill * 100, steps > 0 ? 6 : 0)}%` },
                    ]}
                  />
                </View>
                <Text numberOfLines={1} style={styles.dayLabel}>
                  {dayName}
                </Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.weekNote}>
          {t('Today’s steps will count toward YomYom’s form tomorrow.')}
        </Text>
      </Card>

      <SectionHeader
        title={t('YomYom’s forms')}
        subtitle={t('Average daily steps over the last 7 days')}
      />
      <Card padding='none' style={styles.stageList}>
        {MASCOT_STAGES.map((stage, index) => {
          const reached = currentStage.level >= stage.level;
          const isCurrent = currentStage.id === stage.id;

          return (
            <View
              key={stage.id}
              style={[
                styles.stageRow,
                index > 0 && styles.stageRowDivider,
                isCurrent && styles.stageRowCurrent,
              ]}
            >
              <View
                style={[styles.stageLevel, reached && styles.stageLevelReached]}
              >
                <Text
                  style={[
                    styles.stageLevelText,
                    reached && styles.stageLevelTextReached,
                  ]}
                >
                  {reached && !isCurrent ? '✓' : stage.level}
                </Text>
              </View>
              <Text style={styles.stageLabel}>
                {mascotStageLabel(stage.id)}
              </Text>
              {isCurrent ? (
                <View style={styles.nowTag}>
                  <Text style={styles.nowTagText}>{t('Now')}</Text>
                </View>
              ) : null}
              <Text style={styles.stageSteps}>
                {stage.minAverageDailySteps === 0
                  ? t('Start')
                  : t('{count} steps/day avg', {
                      count: formatNumber(stage.minAverageDailySteps),
                    })}
              </Text>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  headerStreak: {
    minWidth: 52,
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.sunLight,
  },
  headerStreakIcon: { fontSize: 16 },
  headerStreakText: { ...typography.label, color: colors.ink },
  hero: {
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  heroVisual: {
    position: 'relative',
    alignItems: 'center',
    backgroundColor: colors.brandGreenMist,
  },
  mascot: {
    width: '100%',
    maxWidth: 300,
    borderRadius: 0,
  },
  levelBadge: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
  },
  levelBadgeText: { ...typography.overline, color: colors.white },
  heroCopy: { gap: spacing.sm, padding: spacing.xl },
  heroTitle: { ...typography.h2, color: colors.ink },
  heroDetail: { ...typography.body, color: colors.inkMuted },
  weekCard: { gap: spacing.lg },
  weekDays: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  dayItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  dayValue: { ...typography.caption, color: colors.ink, fontWeight: '700' },
  dayTrack: {
    width: '70%',
    maxWidth: 28,
    height: 88,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderRadius: radii.md,
    backgroundColor: colors.creamDeep,
  },
  dayFill: {
    width: '100%',
    borderRadius: radii.md,
    backgroundColor: colors.brandGreenLight,
  },
  dayFillFull: { backgroundColor: colors.brandGreen },
  dayLabel: { ...typography.caption, color: colors.inkFaint },
  weekNote: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  stageList: { overflow: 'hidden' },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  stageRowDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  stageRowCurrent: { backgroundColor: colors.brandGreenMist },
  stageLevel: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.creamDeep,
  },
  stageLevelReached: { backgroundColor: colors.brandGreen },
  stageLevelText: { ...typography.caption, color: colors.inkMuted },
  stageLevelTextReached: { color: colors.white },
  stageLabel: { ...typography.bodyStrong, color: colors.ink, flexShrink: 1 },
  nowTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.sun,
  },
  nowTagText: { ...typography.overline, color: colors.ink },
  stageSteps: {
    ...typography.caption,
    color: colors.inkMuted,
    marginLeft: 'auto',
    textAlign: 'right',
  },
});
