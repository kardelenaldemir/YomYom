import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { clearSecureSession } from '@/services/session';
import { useAchievementStore, useAuthStore, useNotificationStore, useSettingsStore, useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

export default function DeleteAccountRoute() {
  const { colors } = useAppTheme();
  const { locale, t, localizeError } = useI18n();
  const styles = createStyles(colors);
  const confirmationKeyword = t('DELETE');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleteAccount = useAuthStore((state) => state.deleteAccount);

  const removeEverything = async () => {
    setLoading(true);
    setError(null);
    try {
      // Sunucu tarafı silme başarısız olursa burada durur; yerel veriyi
      // silip kullanıcıya "silindi" demek, hesap backend'de dururken yanlış
      // olur.
      await deleteAccount();
      useStepStore.getState().reset();
      useAchievementStore.getState().reset();
      useNotificationStore.getState().reset();
      useSettingsStore.getState().reset();
      const storageKeys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith('yomyom:'));
      await AsyncStorage.multiRemove(storageKeys);
      try { await clearSecureSession(); } catch { /* SecureStore web'de bulunmayabilir. */ }
      router.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? localizeError(cause.message) : t('Could not delete the account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow={t('Irreversible action')} title={t('Delete account and data')} subtitle={t('Walking history, achievements, profile, and preferences on this device will be removed.')} />
      <Card variant='peach' style={styles.warning}>
        <Text style={styles.warningIcon}>!</Text>
        <Text style={styles.warningText}>{t('We cannot restore this local data after deletion.')}</Text>
      </Card>
      <Card variant='outlined' style={styles.list}>
        <Text style={styles.listTitle}>{t('What will be deleted')}</Text>
        <Text style={styles.item}>{t('• Daily and historical step records')}</Text>
        <Text style={styles.item}>{t('• Goal streaks and achievements')}</Text>
        <Text style={styles.item}>{t('• Profile and app preferences')}</Text>
      </Card>
      <Text style={styles.prompt}>{t('Type DELETE to confirm')}</Text>
      <TextInput autoCapitalize='characters' onChangeText={setConfirmation} placeholder={confirmationKeyword} placeholderTextColor={colors.inkFaint} style={styles.input} value={confirmation} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton disabled={confirmation.trim().toLocaleUpperCase(locale) !== confirmationKeyword.toLocaleUpperCase(locale)} label={t('Permanently delete account')} loading={loading} onPress={() => void removeEverything()} variant='danger' />
      <PrimaryButton label={t('Cancel')} onPress={goBackOrHome} variant='ghost' />
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  warning: { alignItems: 'center', gap: spacing.sm },
  warningIcon: { ...typography.display, color: colors.rose },
  warningText: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
  list: { gap: spacing.sm, marginVertical: spacing.xl },
  listTitle: { ...typography.h3, color: colors.ink },
  item: { ...typography.body, color: colors.inkMuted },
  prompt: { ...typography.label, color: colors.ink, marginBottom: spacing.sm },
  input: { ...typography.body, minHeight: 52, borderWidth: 1, borderColor: colors.rose, borderRadius: radii.md, backgroundColor: colors.white, paddingHorizontal: spacing.lg, color: colors.ink, marginBottom: spacing.xl },
  error: {
    ...typography.caption,
    color: colors.rose,
    backgroundColor: colors.peachLight,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.lg,
  },
});
