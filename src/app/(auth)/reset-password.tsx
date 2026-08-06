import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { getSupabaseClient } from '@/services/supabase';
import { useAuthStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

type SessionState = 'exchanging' | 'ready' | 'invalid';

/**
 * Şifremi-unuttum e-postasındaki `yomyom://reset-password` bağlantısı
 * buraya düşer. Supabase, PKCE akışında `?code=`, eski implicit akışta
 * `#access_token&refresh_token` döner; ikisini de karşılıyoruz çünkü proje
 * hangi akışı kullandığını Supabase Dashboard'da seçiyor, kodda sabit değil.
 */
export default function ResetPasswordRoute() {
  const { colors } = useAppTheme();
  const { t, localizeError } = useI18n();
  const styles = createStyles(colors);
  const params = useLocalSearchParams<{
    code?: string;
    access_token?: string;
    refresh_token?: string;
  }>();
  const adoptAuthenticatedUser = useAuthStore((state) => state.adoptAuthenticatedUser);
  const client = getSupabaseClient();

  const [sessionState, setSessionState] = useState<SessionState>(
    client ? 'exchanging' : 'invalid',
  );
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client) return;

    (async () => {
      try {
        if (params.code) {
          const { error: exchangeError } = await client.auth.exchangeCodeForSession(params.code);
          if (exchangeError) throw exchangeError;
        } else if (params.access_token && params.refresh_token) {
          const { error: setError_ } = await client.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
          });
          if (setError_) throw setError_;
        } else {
          setSessionState('invalid');
          return;
        }
        setSessionState('ready');
      } catch {
        setSessionState('invalid');
      }
    })();
  }, [client, params.access_token, params.code, params.refresh_token]);

  const submit = async () => {
    const client = getSupabaseClient();
    if (!client) return;
    if (password.length < 6) {
      setError(t('Password must be at least 6 characters.'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { data, error: updateError } = await client.auth.updateUser({ password });
      if (updateError) throw updateError;
      if (data.user) {
        adoptAuthenticatedUser(
          {
            id: data.user.id,
            email: data.user.email ?? '',
            displayName:
              (data.user.user_metadata?.display_name as string | undefined) ||
              data.user.email?.split('@')[0] ||
              t('Walking User'),
            createdAt: data.user.created_at,
            updatedAt: data.user.updated_at ?? data.user.created_at,
            lastLoginAt: new Date().toISOString(),
          },
          (await client.auth.getSession()).data.session?.access_token,
        );
      }
      router.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? localizeError(cause.message) : t('Could not update the password.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (sessionState === 'exchanging') {
    return (
      <Screen scroll>
        <AppHeader eyebrow={t('Password help')} title={t('Verifying link')} subtitle={t('This will only take a second.')} />
      </Screen>
    );
  }

  if (sessionState === 'invalid') {
    return (
      <Screen scroll>
        <AppHeader
          eyebrow={t('Password help')}
          title={t('Invalid link')}
          subtitle={t('This link may have expired or already been used. Start the forgot-password flow again.')}
        />
        <PrimaryButton label={t('Return to forgot password')} onPress={() => router.replace('/forgot-password')} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <AppHeader eyebrow={t('Password help')} title={t('Set your new password')} subtitle={t('You will use this password to log in to your account.')} />
      <Card style={styles.card}>
        <View style={styles.field}>
          <Text style={styles.label}>{t('New password')}</Text>
          <TextInput
            onChangeText={setPassword}
            placeholder={t('At least 6 characters')}
            placeholderTextColor={colors.inkFaint}
            secureTextEntry
            style={styles.input}
            value={password}
          />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton
          disabled={password.length < 6}
          label={t('Update password')}
          loading={submitting}
          onPress={() => void submit()}
          size='large'
        />
      </Card>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  card: { gap: spacing.lg, marginTop: spacing.md },
  field: { gap: spacing.sm },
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
  },
  error: {
    ...typography.caption,
    color: colors.rose,
    backgroundColor: colors.peachLight,
    padding: spacing.md,
    borderRadius: radii.sm,
  },
});
