import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  BroccoliMascot,
  Card,
  PrimaryButton,
  ProgressBar,
  Screen,
  SectionHeader,
} from '@/components/yomyom';
import {
  addDays,
  calculateMascotJourneyForecast,
  calculateWeeklyCommitmentProgress,
  calculateWeeklyCommitmentStreak,
  enumerateDateKeys,
  getIsoWeekStart,
  mascotStageForId,
  type MascotStageId,
} from '@/domain';
import { useI18n } from '@/i18n';
import {
  useNotificationStore,
  useSettingsStore,
  useStepStore,
} from '@/stores';
import {
  radii,
  spacing,
  typography,
  useAppTheme,
  type AppColors,
} from '@/theme';

const TARGET_STAGES: readonly MascotStageId[] = [
  'balanced',
  'active',
  'fit',
  'very-fit',
];
const WEEKLY_TARGETS = [3, 5, 7] as const;

export default function YomYomJourneyRoute() {
  const { colors } = useAppTheme();
  const { locale, t, formatNumber, mascotStageLabel } = useI18n();
  const styles = createStyles(colors);
  const today = useStepStore((state) => state.today);
  const history = useStepStore((state) => state.history);
  const streak = useStepStore((state) => state.streak);
  const mascotProgress = useStepStore((state) => state.mascotProgress);
  const targetStageId = useSettingsStore(
    (state) => state.yomyomTargetStage,
  );
  const weeklyTargetDays = useSettingsStore(
    (state) => state.weeklyTargetDays,
  );
  const setTargetStage = useSettingsStore(
    (state) => state.setYomYomTargetStage,
  );
  const setWeeklyTargetDays = useSettingsStore(
    (state) => state.setWeeklyTargetDays,
  );
  const notificationsEnabled = useNotificationStore(
    (state) => state.preferences.enabled,
  );

  const currentStage = mascotStageForId(mascotProgress.currentStageId);
  const targetStage = mascotStageForId(targetStageId);
  const forecast = calculateMascotJourneyForecast(
    history,
    today.date,
    mascotProgress.currentStageId,
    targetStageId,
    weeklyTargetDays,
  );
  const projectedDate = new Date(`${forecast.projectedDate}T12:00:00`);
  const projectedDateLabel = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
  }).format(projectedDate);
  const remainingSteps = Math.max(0, today.goal - today.stepCount);

  const allRecords = [...history, today];
  const records = new Map(
    allRecords.map((record) => [record.date, record]),
  );
  const weekStart = getIsoWeekStart(today.date);
  const weekDates = enumerateDateKeys(weekStart, addDays(weekStart, 6));
  const weeklyProgress = calculateWeeklyCommitmentProgress(
    allRecords,
    today.date,
    weeklyTargetDays,
  );
  const weeklyStreak = calculateWeeklyCommitmentStreak(
    allRecords,
    today.date,
    weeklyTargetDays,
  );
  const completedThisWeek = weeklyProgress.completedDays;
  const weeklyRemaining = weeklyProgress.remainingDays;

  const headline = forecast.isComplete
    ? t('You reached your YomYom form goal')
    : t('{count} 10K-step days to the next form', {
        count: forecast.goalDaysRemaining,
      });
  const forecastDetail = forecast.isComplete
    ? t('Choose a new form goal to keep the journey moving.')
    : t('At your {days}-day weekly pace, YomYom can reach {stage} around {date}.', {
        days: weeklyTargetDays,
        stage: mascotStageLabel(targetStage.id),
        date: projectedDateLabel,
      });

  return (
    <Screen scroll edges={['top', 'left', 'right']}>
      <AppHeader
        eyebrow={t('Your YomYom plan')}
        title={t('Form journey')}
        subtitle={t('A clear, gentle plan for when YomYom will change form.')}
        trailing={
          <View style={styles.headerStreak}>
            <Text style={styles.headerStreakIcon}>🔥</Text>
            <Text style={styles.headerStreakText}>{streak.currentDaily}</Text>
          </View>
        }
      />

      <Card variant='sun' padding='none' style={styles.hero}>
        <View style={styles.heroVisual}>
          <BroccoliMascot
            animate={false}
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
          <Text style={styles.heroOverline}>
            {t('{current} → {target}', {
              current: mascotStageLabel(currentStage.id),
              target: mascotStageLabel(targetStage.id),
            })}
          </Text>
          <Text style={styles.heroTitle}>{headline}</Text>
          <Text style={styles.heroDetail}>{forecastDetail}</Text>
          <ProgressBar
            accessibilityLabel={t('Progress toward the selected YomYom form')}
            color={colors.brandGreen}
            max={1}
            showPercentage
            size='large'
            trackColor={colors.paper}
            value={forecast.progress}
          />
        </View>
      </Card>

      <Card
        accessibilityLabel={t('Today’s mission')}
        variant={remainingSteps === 0 ? 'tinted' : 'peach'}
        style={styles.missionCard}
      >
        <View style={styles.missionIcon}>
          <Text style={styles.missionIconText}>
            {remainingSteps === 0 ? '✓' : '↗'}
          </Text>
        </View>
        <View style={styles.missionCopy}>
          <Text style={styles.missionEyebrow}>{t('TODAY’S MISSION')}</Text>
          <Text style={styles.missionTitle}>
            {remainingSteps === 0
              ? t('Today is secured')
              : t('{count} steps protect today’s progress', {
                  count: formatNumber(remainingSteps),
                })}
          </Text>
          <Text style={styles.missionDetail}>
            {remainingSteps === 0
              ? t('Today’s steps will count toward YomYom’s form tomorrow.')
              : streak.currentDaily > 0
                ? t('Finish at your own pace to keep your {count}-day rhythm.', {
                    count: streak.currentDaily,
                  })
                : t('Complete today to start a new rhythm.')}
          </Text>
        </View>
      </Card>

      <SectionHeader
        title={t('This week')}
        subtitle={
          weeklyRemaining === 0
            ? t('Weekly commitment complete. Beautiful rhythm!')
            : t('{done}/{target} goal days · {remaining} left', {
                done: completedThisWeek,
                target: weeklyTargetDays,
                remaining: weeklyRemaining,
              })
        }
      />
      <Card style={styles.weekCard}>
        <View style={styles.weekDays}>
          {weekDates.map((date) => {
            const record = records.get(date);
            const isComplete = Boolean(
              record && record.goal > 0 && record.stepCount >= record.goal,
            );
            const isToday = date === today.date;
            const dateValue = new Date(`${date}T12:00:00`);

            return (
              <View key={date} style={styles.dayItem}>
                <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>
                  {new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(
                    dateValue,
                  )}
                </Text>
                <View
                  accessibilityLabel={
                    isComplete
                      ? t('Goal completed')
                      : isToday
                        ? t('Today in progress')
                        : t('Goal day not completed')
                  }
                  style={[
                    styles.dayDot,
                    isComplete && styles.dayDotComplete,
                    isToday && !isComplete && styles.dayDotToday,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayDotText,
                      (isComplete || isToday) && styles.dayDotTextActive,
                    ]}
                  >
                    {isComplete ? '✓' : dateValue.getDate()}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
        <View style={styles.commitmentRow}>
          <View style={styles.commitmentCopy}>
            <Text style={styles.commitmentTitle}>
              {t('How many days do you want to complete your goal this week?')}
            </Text>
            <Text style={styles.commitmentDetail}>
              {t('This changes only your weekly mini goal. Your daily step goal stays the same.')}
            </Text>
          </View>
          <View style={styles.targetPicker}>
            {WEEKLY_TARGETS.map((days) => (
              <Pressable
                accessibilityLabel={t('{count} days per week', { count: days })}
                accessibilityRole='radio'
                accessibilityState={{ checked: weeklyTargetDays === days }}
                key={days}
                onPress={() => setWeeklyTargetDays(days)}
                style={[
                  styles.targetChip,
                  weeklyTargetDays === days && styles.targetChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.targetChipText,
                    weeklyTargetDays === days && styles.targetChipTextActive,
                  ]}
                >
                  {t('{count} days', { count: days })}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.planImpact}>
            <View style={styles.planImpactCopy}>
              <Text style={styles.planImpactEyebrow}>
                {t('YOUR PLAN')}
              </Text>
              <Text style={styles.planImpactTitle}>
                {t('Estimated form date: {date}', {
                  date: projectedDateLabel,
                })}
              </Text>
              <Text style={styles.planImpactDetail}>
                {t('At {days} days per week, {goalDays} 10K-step days take about {calendarDays} calendar days.', {
                  days: weeklyTargetDays,
                  goalDays: forecast.goalDaysRemaining,
                  calendarDays: forecast.calendarDaysRemaining,
                })}
              </Text>
            </View>
            <View
              accessibilityLabel={t('{count}-week weekly plan streak', {
                count: weeklyStreak.current,
              })}
              style={styles.weeklyStreakBadge}
            >
              <Text style={styles.weeklyStreakIcon}>🔥</Text>
              <Text style={styles.weeklyStreakValue}>{weeklyStreak.current}</Text>
              <Text style={styles.weeklyStreakLabel}>{t('weeks')}</Text>
            </View>
          </View>
        </View>
      </Card>

      <SectionHeader
        title={t('Choose YomYom’s goal form')}
        subtitle={t('You can change this goal whenever your rhythm changes.')}
      />
      <View style={styles.stageChoices}>
        {TARGET_STAGES.map((stageId) => {
          const stage = mascotStageForId(stageId);
          const selected = targetStageId === stageId;
          const reached = currentStage.level >= stage.level;

          return (
            <Pressable
              accessibilityRole='radio'
              accessibilityState={{ checked: selected }}
              key={stageId}
              onPress={() => setTargetStage(stageId)}
              style={[
                styles.stageChoice,
                selected && styles.stageChoiceSelected,
              ]}
            >
              <View
                style={[
                  styles.stageLevel,
                  (selected || reached) && styles.stageLevelActive,
                ]}
              >
                <Text
                  style={[
                    styles.stageLevelText,
                    (selected || reached) && styles.stageLevelTextActive,
                  ]}
                >
                  {reached ? '✓' : stage.level}
                </Text>
              </View>
              <Text style={styles.stageChoiceLabel} numberOfLines={1}>
                {mascotStageLabel(stage.id)}
              </Text>
              <Text style={styles.stageChoiceDetail}>
                {t('{count} steps/day avg', {
                  count: formatNumber(stage.minAverageDailySteps),
                })}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Card variant='tinted' style={styles.reminderCard}>
        <View style={styles.reminderCopy}>
          <Text style={styles.reminderTitle}>
            {notificationsEnabled
              ? t('Your rhythm reminders are active')
              : t('Let YomYom remind you gently')}
          </Text>
          <Text style={styles.reminderDetail}>
            {notificationsEnabled
              ? t('Goal and streak reminders will follow your notification preferences.')
              : t('Turn on reminders to protect streaks and hear about milestones.')}
          </Text>
        </View>
        <PrimaryButton
          label={
            notificationsEnabled
              ? t('Manage reminders')
              : t('Turn on reminders')
          }
          onPress={() => router.push('/settings/notifications')}
          size='compact'
          variant='secondary'
        />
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
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  heroVisual: {
    width: '38%',
    minWidth: 132,
    position: 'relative',
    alignSelf: 'stretch',
    justifyContent: 'center',
    backgroundColor: colors.brandGreenMist,
  },
  mascot: {
    width: '100%',
    maxWidth: 220,
    borderRadius: 0,
  },
  levelBadge: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
  },
  levelBadgeText: { ...typography.overline, color: colors.white },
  heroCopy: { flex: 1, gap: spacing.sm, padding: spacing.lg },
  heroOverline: { ...typography.overline, color: colors.brandGreenDark },
  heroTitle: { ...typography.h2, color: colors.ink },
  heroDetail: { ...typography.caption, color: colors.inkMuted },
  missionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  missionIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.paper,
  },
  missionIconText: { ...typography.h2, color: colors.brandGreenDark },
  missionCopy: { flex: 1 },
  missionEyebrow: { ...typography.overline, color: colors.brandGreenDark },
  missionTitle: { ...typography.bodyStrong, color: colors.ink, marginTop: spacing.xs },
  missionDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  weekCard: { gap: spacing.xl },
  weekDays: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  dayItem: { flex: 1, alignItems: 'center', gap: spacing.sm },
  dayLabel: { ...typography.caption, color: colors.inkFaint },
  dayLabelToday: { color: colors.brandGreenDark, fontWeight: '800' },
  dayDot: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.creamDeep,
  },
  dayDotComplete: { backgroundColor: colors.brandGreen },
  dayDotToday: { backgroundColor: colors.ink },
  dayDotText: { ...typography.caption, color: colors.inkMuted },
  dayDotTextActive: { color: colors.white },
  commitmentRow: {
    alignItems: 'stretch',
    gap: spacing.md,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  commitmentCopy: { flex: 1 },
  commitmentTitle: { ...typography.bodyStrong, color: colors.ink },
  commitmentDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  targetPicker: { flexDirection: 'row', gap: spacing.sm },
  targetChip: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.creamDeep,
  },
  targetChipActive: { backgroundColor: colors.brandGreen },
  targetChipText: { ...typography.label, color: colors.inkMuted },
  targetChipTextActive: { color: colors.white },
  planImpact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.brandGreenMist,
  },
  planImpactCopy: { flex: 1, gap: spacing.xs },
  planImpactEyebrow: { ...typography.overline, color: colors.brandGreenDark },
  planImpactTitle: { ...typography.bodyStrong, color: colors.ink },
  planImpactDetail: { ...typography.caption, color: colors.inkMuted },
  weeklyStreakBadge: {
    minWidth: 70,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.paper,
  },
  weeklyStreakIcon: { fontSize: 16 },
  weeklyStreakValue: { ...typography.h3, color: colors.ink },
  weeklyStreakLabel: { ...typography.caption, color: colors.inkMuted },
  stageChoices: { flexDirection: 'row', gap: spacing.sm },
  stageChoice: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    backgroundColor: colors.paper,
  },
  stageChoiceSelected: {
    borderWidth: 2,
    borderColor: colors.brandGreen,
    backgroundColor: colors.brandGreenMist,
  },
  stageLevel: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.creamDeep,
  },
  stageLevelActive: { backgroundColor: colors.brandGreen },
  stageLevelText: { ...typography.caption, color: colors.inkMuted },
  stageLevelTextActive: { color: colors.white },
  stageChoiceLabel: { ...typography.caption, color: colors.ink, textAlign: 'center' },
  stageChoiceDetail: { fontSize: 10, lineHeight: 13, color: colors.inkFaint, textAlign: 'center' },
  reminderCard: { gap: spacing.lg, marginTop: spacing.xxl },
  reminderCopy: { gap: spacing.xs },
  reminderTitle: { ...typography.h3, color: colors.ink },
  reminderDetail: { ...typography.body, color: colors.inkMuted },
});
