import { router } from 'expo-router';
import { useState } from 'react';

import { AuthFormScreen } from '@/features/auth/AuthFormScreen';
import { useAuthStore } from '@/stores';

export default function LoginRoute() {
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
          setError(cause instanceof Error ? cause.message : 'Giriş yapılamadı.');
        } finally {
          setLoading(false);
        }
      }}
    />
  );
}
