import { useState } from 'react';
import { Linking, StyleSheet, Switch, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import {
  disableAllNotifications,
  reconcileNotificationSchedules,
} from '@/services/notificationCoordinator';
import { requestLocalNotificationPermission } from '@/services/notifications';
import { useNotificationStore, useStepStore } from '@/stores';
import { spacing, typography, useAppTheme, type AppColors } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

export default function NotificationSettingsRoute() {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const preferences = useNotificationStore((state) => state.preferences);
  const setEnabled = useNotificationStore((state) => state.setEnabled);
  const setPermissionStatus = useNotificationStore((state) => state.setPermissionStatus);
  const permissionStatus = useNotificationStore((state) => state.permissionStatus);
  const updatePreferences = useNotificationStore((state) => state.updatePreferences);
  const currentDailyStreak = useStepStore((state) => state.streak.currentDaily);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const enableNotifications = async (enabled: boolean) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);

    if (!enabled) {
      try {
        setEnabled(false);
        await disableAllNotifications();
        setMessage(t('Reminders turned off.'));
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      const permission = await requestLocalNotificationPermission();
      setPermissionStatus(
        permission.canSchedule
          ? 'granted'
          : permission.status === 'undetermined'
            ? 'undetermined'
            : permission.canAskAgain
              ? 'denied'
              : 'blocked',
      );
      if (!permission.canSchedule) {
        setEnabled(false);
        setMessage(t('Notification permission was not granted. You can enable it in device settings.'));
        return;
      }

      const nextPreferences = { ...preferences, enabled: true };
      setEnabled(true);
      await reconcileNotificationSchedules(
        nextPreferences,
        currentDailyStreak > 0,
      );
      setMessage(t('Notifications are enabled and your reminders are ready.'));
    } catch {
      setEnabled(false);
      await disableAllNotifications();
      setMessage(t('Notifications could not be enabled. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const updateNotificationPreference = async (
    updates: Partial<
      Pick<
        typeof preferences,
        | 'goalReminders'
        | 'progressUpdates'
        | 'streakReminders'
        | 'journeyUpdates'
        | 'achievementUpdates'
      >
    >,
  ) => {
    if (busy) return;
    const nextPreferences = { ...preferences, ...updates };
    updatePreferences(updates);
    if (!nextPreferences.enabled) return;

    setBusy(true);
    setMessage(null);
    try {
      await reconcileNotificationSchedules(
        nextPreferences,
        currentDailyStreak > 0,
      );
      setMessage(t('Notification preference updated.'));
    } catch {
      setEnabled(false);
      await disableAllNotifications();
      setMessage(t('Notification permission was not granted. You can enable it in device settings.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow={t('Supportive reminders')} title={t('Notifications')} subtitle={t('Gentle walking reminders are sent only at the times you choose.')} />
      <SettingSwitch label={t('Enable notifications')} detail={t('Turn all walking reminders on or off.')} value={preferences.enabled} disabled={busy} onChange={(value) => void enableNotifications(value)} />
      <SettingSwitch label={t('Goal reminders')} detail={t('A short walk suggestion for your daily goal.')} value={preferences.goalReminders} disabled={!preferences.enabled || busy} onChange={(goalReminders) => void updateNotificationPreference({ goalReminders })} />
      <SettingSwitch label={t('Progress updates')} detail={t('Notifies you at milestones such as 50% and 75%.')} value={preferences.progressUpdates} disabled={!preferences.enabled || busy} onChange={(progressUpdates) => void updateNotificationPreference({ progressUpdates })} />
      <SettingSwitch label={t('Streak reminders')} detail={t('Gently reminds you of your ongoing walking rhythm.')} value={preferences.streakReminders} disabled={!preferences.enabled || busy} onChange={(streakReminders) => void updateNotificationPreference({ streakReminders })} />
      <SettingSwitch label={t('YomYom journey')} detail={t('Personalized updates about the next form and target date.')} value={preferences.journeyUpdates} disabled={!preferences.enabled || busy} onChange={(journeyUpdates) => void updateNotificationPreference({ journeyUpdates })} />
      <SettingSwitch label={t('Achievement updates')} detail={t('Shows when you unlock a new badge.')} value={preferences.achievementUpdates} disabled={!preferences.enabled || busy} onChange={(achievementUpdates) => void updateNotificationPreference({ achievementUpdates })} />
      <Card variant='tinted'><Text style={styles.quietTitle}>{t('Quiet hours · 22:00–08:00')}</Text><Text style={styles.quietDetail}>{t('Walking notifications are not sent during these hours.')}</Text></Card>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {permissionStatus === 'denied' || permissionStatus === 'blocked' ? (
        <PrimaryButton label={t('Open notification settings')} variant='secondary' disabled={busy} onPress={() => void Linking.openSettings()} />
      ) : null}
      <PrimaryButton label={t('Done')} onPress={goBackOrHome} />
    </Screen>
  );
}

function SettingSwitch({ label, detail, value, disabled = false, onChange }: { label: string; detail: string; value: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <Card variant='outlined' padding='compact' style={[styles.row, disabled && styles.disabledRow]}>
      <View style={styles.copy}><Text style={styles.label}>{label}</Text><Text style={styles.detail}>{detail}</Text></View>
      <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onChange} trackColor={{ false: colors.lineStrong, true: colors.brandGreenLight }} thumbColor={value ? colors.brandGreen : colors.paper} />
    </Card>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  disabledRow: { opacity: 0.55 },
  copy: { flex: 1 },
  label: { ...typography.bodyStrong, color: colors.ink },
  detail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  quietTitle: { ...typography.bodyStrong, color: colors.brandGreenDark },
  quietDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  message: { ...typography.caption, color: colors.brandGreenDark, paddingVertical: spacing.lg, textAlign: 'center' },
});
