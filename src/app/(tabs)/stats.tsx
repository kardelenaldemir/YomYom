import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppHeader, Card, ProgressBar, Screen, SectionHeader, StatPill } from '@/components/yomyom';
import {
  addDays,
  calculateWalkingStatistics,
  enumerateDateKeys,
  isTrustedStepRecord,
} from '@/domain';
import { useI18n } from '@/i18n';
import { requestInterstitialAd } from '@/services/adsBridge';
import { useAdsStore, useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export default function StatsRoute() {
  const { colors } = useAppTheme();
  const {
    locale,
    t,
    formatDistance,
    formatNumber,
    localizeError,
  } = useI18n();
  const styles = createStyles(colors);
  const history = useStepStore((state) => state.history);
  const today = useStepStore((state) => state.today);
  const streak = useStepStore((state) => state.streak);
  const permissionStatus = useStepStore((state) => state.permissionStatus);
  const syncError = useStepStore((state) => state.syncError);
  const checkStepPermission = useStepStore(
    (state) => state.checkStepPermission,
  );
  const getHistoricalSteps = useStepStore(
    (state) => state.getHistoricalSteps,
  );
  const clearSyncError = useStepStore((state) => state.clearSyncError);
  const [range, setRange] = useState<7 | 30>(7);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshGeneration = useRef(0);
  const rangeStart = addDays(today.date, -(range - 1));

  const records = useMemo(() => {
    const byDate = new Map(history.map((record) => [record.date, record]));
    byDate.set(today.date, today);
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [history, today]);

  const trustedRecords = useMemo(
    () => records.filter(isTrustedStepRecord),
    [records],
  );
  const visibleRecords = useMemo(
    () =>
      trustedRecords.filter(
        (record) => record.date >= rangeStart && record.date <= today.date,
      ),
    [rangeStart, today.date, trustedRecords],
  );
  const chartDates = useMemo(
    () => enumerateDateKeys(rangeStart, today.date),
    [rangeStart, today.date],
  );
  const chartRecords = useMemo(
    () => new Map(visibleRecords.map((record) => [record.date, record])),
    [visibleRecords],
  );
  const recentRecords = trustedRecords.slice(-14);
  const visibleStatistics = useMemo(
    () => calculateWalkingStatistics(visibleRecords),
    [visibleRecords],
  );
  const lifetimeStatistics = useMemo(
    () => calculateWalkingStatistics(trustedRecords),
    [trustedRecords],
  );

  const refreshHistory = useCallback(async () => {
    const generation = refreshGeneration.current + 1;
    refreshGeneration.current = generation;
    setIsRefreshing(true);
    clearSyncError();

    try {
      const permission = await checkStepPermission();
      if (permission === 'granted') {
        await getHistoricalSteps(rangeStart, today.date);
      }
    } finally {
      if (refreshGeneration.current === generation) {
        setIsRefreshing(false);
      }
    }
  }, [checkStepPermission, clearSyncError, getHistoricalSteps, rangeStart, today.date]);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
      return () => {
        refreshGeneration.current += 1;
        setIsRefreshing(false);
      };
    }, [refreshHistory]),
  );

  // Geçiş reklamı günde en fazla bir kez, İstatistikler açılınca gösterilir.
  // Önceden hedef tamamlandığı anda çıkıyordu ve kutlamayı bölüyordu.
  // Reklam hazır değilse (Expo Go, yükleme sürüyor) adsBridge sessiz kalır.
  useFocusEffect(
    useCallback(() => {
      const ads = useAdsStore.getState();
      if (!ads.hasHydrated || !ads.canShowInterstitial(today.date)) return;
      ads.markInterstitialShown(today.date);
      requestInterstitialAd();
    }, [today.date]),
  );

  const statusText = isRefreshing
    ? t('Refreshing history…')
    : syncError
      ? localizeError(syncError)
      : permissionStatus === 'granted'
        ? t('Showing the last {count} days from Health Connect and saved device data.', {
            count: range,
          })
        : t('Health access is off; only saved records are shown.');

  return (
    <Screen
      scroll
      scrollViewProps={{
        refreshControl: (
          <RefreshControl
            colors={[colors.brandGreen]}
            onRefresh={() => void refreshHistory()}
            progressBackgroundColor={colors.paper}
            refreshing={isRefreshing}
            tintColor={colors.brandGreen}
          />
        ),
      }}
    >
      <AppHeader
        eyebrow={t('Your walking history')}
        title={t('Statistics')}
        subtitle={t('See how small steps grow into a strong rhythm over time.')}
      />
      <View style={styles.syncRow}>
        <Text
          accessibilityLiveRegion='polite'
          style={[styles.syncStatus, syncError && styles.syncStatusError]}
        >
          {statusText}
        </Text>
        <Pressable
          accessibilityLabel={t('Refresh history')}
          accessibilityRole='button'
          disabled={isRefreshing}
          onPress={() => void refreshHistory()}
          style={({ pressed }) => [
            styles.refreshButton,
            pressed && styles.refreshButtonPressed,
            isRefreshing && styles.refreshButtonDisabled,
          ]}
        >
          <Text style={styles.refreshButtonText}>
            {isRefreshing ? t('Refreshing…') : t('Refresh history')}
          </Text>
        </Pressable>
      </View>
      <View style={styles.summary}>
        <StatPill label={t('Total steps')} value={formatNumber(visibleStatistics.totalSteps)} tone='green' style={styles.stat} />
        <StatPill label={t('Daily average')} value={formatNumber(visibleStatistics.averageSteps)} tone='sky' style={styles.stat} />
        <StatPill label={t('Best day')} value={formatNumber(visibleStatistics.highestDailySteps)} tone='sun' style={styles.stat} />
        <StatPill label={t('Total distance')} value={formatDistance(visibleStatistics.totalDistance)} tone='peach' style={styles.stat} />
      </View>
      <SectionHeader
        title={t('Step chart')}
        trailing={
          <View style={styles.segmented}>
            {[7, 30].map((value) => (
              <Pressable
                accessibilityLabel={t('{count}D', { count: value })}
                accessibilityRole='button'
                accessibilityState={{ selected: range === value }}
                key={value}
                onPress={() => setRange(value as 7 | 30)}
                style={[styles.segment, range === value && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, range === value && styles.segmentTextActive]}>
                  {t('{count}D', { count: value })}
                </Text>
              </Pressable>
            ))}
          </View>
        }
      />
      <Card style={styles.chartCard}>
        {visibleRecords.length > 0 ? (
          <View style={[styles.chart, range === 30 && styles.chartDense]}>
            {chartDates.map((date, index) => {
              const record = chartRecords.get(date);
              const ratio = record
                ? Math.min(1, record.stepCount / Math.max(record.goal, 1))
                : 0;
              const showLabel =
                range === 7 || index % 5 === 0 || index === chartDates.length - 1;
              const localizedDate = new Date(`${date}T12:00:00`).toLocaleDateString(
                locale,
                { day: 'numeric', month: 'short' },
              );

              return (
                <View
                  accessibilityLabel={
                    record
                      ? t('{date}: {count} steps', {
                          date: localizedDate,
                          count: formatNumber(record.stepCount),
                        })
                      : t('{date}: no trusted data', { date: localizedDate })
                  }
                  key={date}
                  style={styles.barColumn}
                >
                  <View
                    style={[
                      styles.barTrack,
                      range === 30 && styles.barTrackDense,
                      !record && styles.barTrackMissing,
                    ]}
                  >
                    {record && ratio > 0 ? (
                      <View
                        style={[styles.barFill, { height: `${ratio * 100}%` }]}
                      />
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.barLabel, !showLabel && styles.barLabelHidden]}
                  >
                    {showLabel
                      ? new Date(`${date}T12:00:00`).toLocaleDateString(locale, {
                          weekday: 'narrow',
                        })
                      : '·'}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyChart}>
            <Text style={styles.empty}>
              {t('Your chart will appear here after your first walk.')}
            </Text>
          </View>
        )}
      </Card>
      <SectionHeader title={t('Consistency')} />
      <Card variant='sun' style={styles.streakCard}>
        <Text style={styles.streakIcon}>🔥</Text>
        <View style={styles.streakCopy}>
          <Text style={styles.streakValue}>{t('{count}-day streak', { count: streak.currentDaily })}</Text>
          <Text style={styles.streakDetail}>{t('Your longest streak is {days} days · {count} goals completed', { days: streak.longestDaily, count: lifetimeStatistics.completedGoalCount })}</Text>
        </View>
      </Card>
      <SectionHeader title={t('Recent days')} subtitle={t('Days when you complete your goal appear in green.')} />
      <Card style={styles.calendar}>
        {recentRecords.length > 0 ? (
          recentRecords.map((record) => (
            <View key={record.date} style={styles.dayRow}>
              <Text style={styles.dayDate}>{new Date(`${record.date}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</Text>
              <View style={styles.dayProgress}><ProgressBar value={record.stepCount} max={record.goal} size='small' animated={false} /></View>
              <Text style={[styles.dayValue, record.stepCount >= record.goal && styles.dayComplete]}>{formatNumber(record.stepCount)}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>{t('No recorded days yet.')}</Text>
        )}
      </Card>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  syncStatus: { ...typography.caption, color: colors.inkMuted, flex: 1 },
  syncStatusError: { color: colors.rose },
  refreshButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radii.pill, backgroundColor: colors.brandGreenMist },
  refreshButtonPressed: { opacity: 0.65 },
  refreshButtonDisabled: { opacity: 0.55 },
  refreshButtonText: { ...typography.label, color: colors.brandGreenDark },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '47%' },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: radii.pill, backgroundColor: colors.creamDeep },
  segment: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.pill },
  segmentActive: { backgroundColor: colors.brandGreen },
  segmentText: { ...typography.caption, color: colors.inkMuted },
  segmentTextActive: { color: colors.white },
  chartCard: { minHeight: 230 },
  chart: { minHeight: 185, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: spacing.sm },
  chartDense: { gap: spacing.xxs },
  barColumn: { flex: 1, height: 175, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  barTrack: { width: '72%', flex: 1, justifyContent: 'flex-end', borderRadius: radii.pill, backgroundColor: colors.creamDeep, overflow: 'hidden' },
  barTrackDense: { width: '82%' },
  barTrackMissing: { backgroundColor: colors.brandGreenMist, opacity: 0.45 },
  barFill: { width: '100%', borderRadius: radii.pill, backgroundColor: colors.brandGreen },
  barLabel: { ...typography.caption, color: colors.inkMuted },
  barLabelHidden: { color: colors.transparent },
  emptyChart: { minHeight: 185, alignItems: 'center', justifyContent: 'center' },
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
