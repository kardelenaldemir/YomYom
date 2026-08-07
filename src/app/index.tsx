import { Redirect, router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useAuthStore, useSettingsStore } from '@/stores';
import { spacing, typography, useAppTheme, type AppColors } from '@/theme';

export default function EntryRoute() {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const authHydrated = useAuthStore((state) => state.hasHydrated);
  const sessionReady = useAuthStore((state) => state.hasSessionReady);
  const settingsHydrated = useSettingsStore((state) => state.hasHydrated);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const onboardingComplete = useSettingsStore((state) => state.hasCompletedOnboarding);

  if (!authHydrated || !sessionReady || !settingsHydrated) {
    return <LoadingSplash />;
  }
  if (isAuthenticated && !onboardingComplete) return <Redirect href='/welcome' />;
  if (isAuthenticated) return <Redirect href='/(tabs)' />;

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.brand}>YomYom</Text>
        <AppHeader
          align='center'
          eyebrow={t('Every step is progress')}
          title={t('Make your walking rhythm visible')}
          subtitle={t('Track your real steps, maintain your daily goal, and follow your progress with clear statistics.')}
        />
      </View>
      <Card variant='tinted' padding='compact'>
        <Text style={styles.promise}>{t('Movement, not weight · consistency, not pressure · clear progress, not confusion')}</Text>
      </Card>
      <View style={styles.actions}>
        <PrimaryButton label={t('Create account')} onPress={() => router.push('/register')} size='large' />
        <PrimaryButton label={t('Log in')} onPress={() => router.push('/login')} variant='ghost' />
      </View>
    </Screen>
  );
}

function LoadingSplash() {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <Screen>
      <View style={styles.loading}>
        <ActivityIndicator color={colors.brandGreen} size='large' />
        <Text style={styles.brand}>YomYom</Text>
      </View>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  brand: { ...typography.display, color: colors.brandGreenDark },
  promise: { ...typography.caption, color: colors.brandGreenDark, textAlign: 'center' },
  actions: { gap: spacing.md, paddingTop: spacing.xl, paddingBottom: spacing.lg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
});
