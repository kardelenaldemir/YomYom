import { Redirect, Stack } from 'expo-router';

export default function DevLayout() {
  if (!__DEV__) return <Redirect href='/' />;

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name='clothing-lab' />
    </Stack>
  );
}
