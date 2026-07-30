import { AuthFormScreen } from '@/features/auth/AuthFormScreen';

export default function ForgotPasswordRoute() {
  return <AuthFormScreen mode='forgot' onSubmit={async () => undefined} />;
}
