import { router } from 'expo-router';
import { useState } from 'react';

import { AuthFormScreen } from '@/features/auth/AuthFormScreen';
import { useAuthStore } from '@/stores';

export default function RegisterRoute() {
  const register = useAuthStore((state) => state.register);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <AuthFormScreen
      error={error}
      loading={loading}
      mode='register'
      onSubmit={async ({ email, name, password }) => {
        setLoading(true);
        setError(null);
        try {
          await register({ displayName: name, email, password });
          router.replace('/welcome');
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Hesap oluşturulamadı.');
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}
