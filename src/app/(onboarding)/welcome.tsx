import { router } from 'expo-router';

import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { useSettingsStore } from '@/stores';

export default function WelcomeRoute() {
  const completeOnboarding = useSettingsStore((state) => state.completeOnboarding);
  return (
    <OnboardingScreen
      onComplete={() => {
        completeOnboarding();
        router.replace('/');
      }}
    />
  );
}
