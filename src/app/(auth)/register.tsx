import { router } from 'expo-router';
import { useState } from 'react';

import { EmailConfirmationRequiredError } from '@/domain';
import { AuthFormScreen } from '@/features/auth/AuthFormScreen';
import { useI18n } from '@/i18n';
import { useAuthStore } from '@/stores';

export default function RegisterRoute() {
  const { t, localizeError } = useI18n();
  const register = useAuthStore((state) => state.register);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <AuthFormScreen
      error={error}
      loading={loading}
      mode='register'
      notice={notice}
      onSubmit={async ({ email, name, password }) => {
        setLoading(true);
        setError(null);
        setNotice(null);
        try {
          await register({ displayName: name, email, password });
          router.replace('/welcome');
        } catch (cause) {
          if (cause instanceof EmailConfirmationRequiredError) {
            setNotice(localizeError(cause.message));
          } else {
            setError(cause instanceof Error ? localizeError(cause.message) : t('Could not create the account.'));
          }
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}
