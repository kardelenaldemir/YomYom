import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useAuthStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

import DeleteAccountRoute from './settings/delete-account';

/**
 * Public web route required by Google Play's account-deletion policy. The
 * actual deletion still requires the account credentials and invokes the same
 * authenticated server function as the in-app flow.
 */
export default function AccountDeletionRoute() {
  const { colors } = useAppTheme();
  const { t, localizeError } = useI18n();
  const styles = createStyles(colors);
  const sessionReady = useAuthStore((state) => state.hasSessionReady);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const signIn = useAuthStore((state) => state.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!sessionReady) {
    return (
      <Screen>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.brandGreen} size='large' />
        </View>
      </Screen>
    );
  }

  if (isAuthenticated) return <DeleteAccountRoute />;

  const continueToDeletion = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn({ email, password });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? localizeError(cause.message)
          : t('Could not log in.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll>
      <AppHeader
        onBack={() => router.replace('/')}
        eyebrow={t('Account deletion')}
        title={t('Delete your YomYom account')}
        subtitle={t('Sign in to verify that this account belongs to you.')}
      />
      <Card variant='tinted'>
        <Text style={styles.note}>
          {t('After verification, you can permanently delete your account and the YomYom data stored on this device.')}
        </Text>
      </Card>
      <View style={styles.form}>
        <Text style={styles.label}>{t('Email')}</Text>
        <TextInput
          accessibilityLabel={t('Email')}
          autoCapitalize='none'
          autoComplete='email'
          keyboardType='email-address'
          onChangeText={setEmail}
          style={styles.input}
          value={email}
        />
        <Text style={styles.label}>{t('Password')}</Text>
        <TextInput
          accessibilityLabel={t('Password')}
          autoCapitalize='none'
          autoComplete='current-password'
          onChangeText={setPassword}
          secureTextEntry
          style={styles.input}
          value={password}
        />
      </View>
      {error ? <Text accessibilityRole='alert' style={styles.error}>{error}</Text> : null}
      <PrimaryButton
        disabled={!email.trim() || password.length < 6}
        label={t('Continue to account deletion')}
        loading={busy}
        onPress={() => void continueToDeletion()}
        variant='danger'
      />
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { ...typography.body, color: colors.brandGreenDark },
  form: { gap: spacing.sm, paddingVertical: spacing.xl },
  label: { ...typography.label, color: colors.ink },
  input: {
    ...typography.body,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    color: colors.ink,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  error: { ...typography.caption, color: colors.rose, marginBottom: spacing.lg },
});
