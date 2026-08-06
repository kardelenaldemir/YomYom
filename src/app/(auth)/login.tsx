import { router } from 'expo-router';
import { useState } from 'react';

import { AuthFormScreen } from '@/features/auth/AuthFormScreen';
import { useI18n } from '@/i18n';
import { useAuthStore } from '@/stores';

export default function LoginRoute() {
  const { t, localizeError } = useI18n();
  const signIn = useAuthStore((state) => state.signIn);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <AuthFormScreen
      error={error}
      loading={loading}
      mode='login'
      onSubmit={async ({ email, password }) => {
        setLoading(true);
        setError(null);
        try {
          await signIn(email, password);
          router.replace('/');
        } catch (cause) {
          setError(cause instanceof Error ? localizeError(cause.message) : t('Could not log in.'));
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}
