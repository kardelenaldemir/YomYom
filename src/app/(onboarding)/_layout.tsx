import { Stack } from 'expo-router';

import { useAppTheme } from '@/theme';

export default function OnboardingLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack screenOptions={{ headerShown: false, gestureEnabled: false, contentStyle: { backgroundColor: colors.cream } }}>
      <Stack.Screen name='welcome' />
    </Stack>
  );
}
