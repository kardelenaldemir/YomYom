import { Stack } from 'expo-router';

import { useAppTheme } from '@/theme';

export default function SettingsLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.cream },
      }}
    />
  );
}
