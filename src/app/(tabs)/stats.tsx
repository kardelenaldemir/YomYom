import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, ProgressBar, Screen, SectionHeader, StatPill } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export default function StatsRoute() {
  const { colors } = useAppTheme();
  const { locale, t, formatDistance, formatNumber } = useI18n();
  const styles = createStyles(colors);
  const history = useStepStore((state) => state.history);
  const today = useStepStore((state) => state.today);
  const streak = useStepStore((state) => state.streak);
  const [range, setRange] = useState<7 | 30>(7);
  const records = useMemo(() => {
    const byDate = new Map(history.map((record) => [record.date, record]));
    byDate.set(today.date, today);
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [history, today]);
  const visible = records.slice(-range);
  const totalSteps = records.reduce((sum, item) => sum + item.stepCount, 0);
  const average = visible.length ? totalSteps / records.length : 0;
  const best = Math.max(0, ...records.map((item) => item.stepCount));
  const completed = records.filter((item) => item.stepCount >= item.goal).length;

  return (
    <Screen scroll>
      <AppHeader eyebrow={t('Your walking history')} title={t('Statistics')} subtitle={t('See how small steps grow into a strong rhythm over time.')} />
      <View style={styles.summary}>
        <StatPill label={t('Total steps')} value={formatNumber(totalSteps)} tone='green' style={styles.stat} />
        <StatPill label={t('Daily average')} value={formatNumber(average)} tone='sky' style={styles.stat} />
        <StatPill label={t('Best day')} value={formatNumber(best)} tone='sun' style={styles.stat} />
        <StatPill label={t('Total distance')} value={formatDistance(records.reduce((sum, item) => sum + item.distance, 0))} tone='peach' style={styles.stat} />
      </View>
      <SectionHeader
        title={t('Step chart')}
        trailing={
          <View style={styles.segmented}>
            {[7, 30].map((value) => (
              <Pressable key={value} onPress={() => setRange(value as 7 | 30)} style={[styles.segment, range === value && styles.segmentActive]}>
                <Text style={[styles.segmentText, range === value && styles.segmentTextActive]}>{t('{count}D', { count: value })}</Text>
              </Pressable>
            ))}
          </View>
        }
      />
      <Card style={styles.chartCard}>
        <View style={styles.chart}>
          {visible.length ? visible.map((record) => {
            const ratio = Math.min(1, record.stepCount / Math.max(record.goal, 1));
            return (
              <View key={record.date} style={styles.barColumn}>
                <View style={styles.barTrack}><View style={[styles.barFill, { height: `${Math.max(6, ratio * 100)}%` }]} /></View>
                <Text style={styles.barLabel}>{new Date(`${record.date}T12:00:00`).toLocaleDateString(locale, { weekday: 'narrow' })}</Text>
              </View>
            );
          }) : <Text style={styles.empty}>{t('Your chart will appear here after your first walk.')}</Text>}
        </View>
      </Card>
      <SectionHeader title={t('Consistency')} />
      <Card variant='sun' style={styles.streakCard}>
        <Text style={styles.streakIcon}>🔥</Text>
        <View style={styles.streakCopy}>
          <Text style={styles.streakValue}>{t('{count}-day streak', { count: streak.currentDaily })}</Text>
          <Text style={styles.streakDetail}>{t('Your longest streak is {days} days · {count} goals completed', { days: streak.longestDaily, count: completed })}</Text>
        </View>
      </Card>
      <SectionHeader title={t('Recent days')} subtitle={t('Days when you complete your goal appear in green.')} />
      <Card style={styles.calendar}>
        {records.slice(-14).map((record) => (
          <View key={record.date} style={styles.dayRow}>
            <Text style={styles.dayDate}>{new Date(`${record.date}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</Text>
            <View style={styles.dayProgress}><ProgressBar value={record.stepCount} max={record.goal} size='small' animated={false} /></View>
            <Text style={[styles.dayValue, record.stepCount >= record.goal && styles.dayComplete]}>{formatNumber(record.stepCount)}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '47%' },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: radii.pill, backgroundColor: colors.creamDeep },
  segment: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.pill },
  segmentActive: { backgroundColor: colors.brandGreen },
  segmentText: { ...typography.caption, color: colors.inkMuted },
  segmentTextActive: { color: colors.white },
  chartCard: { minHeight: 230 },
  chart: { minHeight: 185, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: spacing.sm },
  barColumn: { flex: 1, height: 175, alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  barTrack: { width: '72%', flex: 1, justifyContent: 'flex-end', borderRadius: radii.pill, backgroundColor: colors.creamDeep, overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: radii.pill, backgroundColor: colors.brandGreen },
  barLabel: { ...typography.caption, color: colors.inkMuted },
  empty: { ...typography.body, color: colors.inkMuted, alignSelf: 'center', textAlign: 'center' },
  streakCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  streakIcon: { fontSize: 30 },
  streakCopy: { flex: 1 },
  streakValue: { ...typography.h3, color: colors.ink },
  streakDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  calendar: { gap: spacing.md },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dayDate: { ...typography.caption, color: colors.inkMuted, width: 52 },
  dayProgress: { flex: 1 },
  dayValue: { ...typography.caption, color: colors.ink, width: 58, textAlign: 'right' },
  dayComplete: { color: colors.brandGreenDark, fontWeight: '800' },
});
