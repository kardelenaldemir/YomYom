import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { cancelAllGoalReminders, replaceDailyGoalReminder, requestLocalNotificationPermission } from '@/services/notifications';
import { useNotificationStore } from '@/stores';
import { colors, spacing, typography } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

export default function NotificationSettingsRoute() {
  const preferences = useNotificationStore((state) => state.preferences);
  const setEnabled = useNotificationStore((state) => state.setEnabled);
  const setPermissionStatus = useNotificationStore((state) => state.setPermissionStatus);
  const updatePreferences = useNotificationStore((state) => state.updatePreferences);
  const [message, setMessage] = useState<string | null>(null);

  const enableNotifications = async (enabled: boolean) => {
    if (!enabled) {
      setEnabled(false);
      await cancelAllGoalReminders();
      setMessage('Hatırlatmalar kapatıldı.');
      return;
    }
    const permission = await requestLocalNotificationPermission();
    if (permission.status === 'unsupported') {
      setEnabled(false);
      setPermissionStatus('blocked');
      setMessage('Bildirimleri denemek için Expo Go yerine development build kullanmalısın.');
      return;
    }
    setPermissionStatus(permission.canSchedule ? 'granted' : 'denied');
    if (!permission.canSchedule) {
      setMessage('Bildirim izni verilmedi. İzni cihaz ayarlarından açabilirsin.');
      return;
    }
    setEnabled(true);
    await replaceDailyGoalReminder(null, { hour: 18, minute: 0 });
    setMessage('Her gün 18.00 için destekleyici bir hatırlatma ayarlandı.');
  };

  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow='Destekleyici hatırlatmalar' title='Bildirimler' subtitle='YomYom seni suçlamaz; yalnızca seçtiğin zamanlarda nazikçe hatırlatır.' />
      <SettingSwitch label='Bildirimleri etkinleştir' detail='Tüm yürüyüş hatırlatmalarını aç veya kapat.' value={preferences.enabled} onChange={(value) => void enableNotifications(value)} />
      <SettingSwitch label='Hedef hatırlatmaları' detail='Günlük hedefin için kısa bir yürüyüş önerisi.' value={preferences.goalReminders} onChange={(goalReminders) => updatePreferences({ goalReminders })} />
      <SettingSwitch label='İlerleme güncellemeleri' detail='%50 ve %75 gibi önemli eşiklerde haber verir.' value={preferences.progressUpdates} onChange={(progressUpdates) => updatePreferences({ progressUpdates })} />
      <SettingSwitch label='Seri hatırlatmaları' detail='Devam eden yürüyüş ritmini nazikçe hatırlatır.' value={preferences.streakReminders} onChange={(streakReminders) => updatePreferences({ streakReminders })} />
      <SettingSwitch label='Başarım haberleri' detail='Yeni bir rozet veya kostüm açıldığında gösterir.' value={preferences.achievementUpdates} onChange={(achievementUpdates) => updatePreferences({ achievementUpdates })} />
      <Card variant='tinted'><Text style={styles.quietTitle}>Sessiz saatler · 22.00–08.00</Text><Text style={styles.quietDetail}>Bu saatlerde yürüyüş bildirimi gönderilmez.</Text></Card>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <PrimaryButton label='Bitti' onPress={goBackOrHome} />
    </Screen>
  );
}

function SettingSwitch({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <Card variant='outlined' padding='compact' style={styles.row}>
      <View style={styles.copy}><Text style={styles.label}>{label}</Text><Text style={styles.detail}>{detail}</Text></View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: colors.lineStrong, true: colors.broccoliLight }} thumbColor={value ? colors.broccoli : colors.paper} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  copy: { flex: 1 },
  label: { ...typography.bodyStrong, color: colors.ink },
  detail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  quietTitle: { ...typography.bodyStrong, color: colors.broccoliDark },
  quietDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  message: { ...typography.caption, color: colors.broccoliDark, paddingVertical: spacing.lg, textAlign: 'center' },
});
