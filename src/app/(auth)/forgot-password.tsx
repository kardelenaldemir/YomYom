import { useState } from 'react';

import { AuthFormScreen } from '@/features/auth/AuthFormScreen';
import { useI18n } from '@/i18n';
import { useAuthStore } from '@/stores';

export default function ForgotPasswordRoute() {
  const { t, localizeError } = useI18n();
  const resetPassword = useAuthStore((state) => state.resetPassword);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <AuthFormScreen
      error={error}
      loading={loading}
      mode='forgot'
      notice={notice}
      onSubmit={async ({ email }) => {
        setLoading(true);
        setError(null);
        setNotice(null);
        try {
          await resetPassword(email);
          setNotice(t('If the address is registered, a link has been sent.'));
        } catch (cause) {
          setError(cause instanceof Error ? localizeError(cause.message) : t('The link could not be sent.'));
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}
