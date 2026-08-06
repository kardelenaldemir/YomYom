import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationAutomationBridge } from '@/features/notifications/NotificationAutomationBridge';
import { StepSyncBridge } from '@/features/steps/StepSyncBridge';
import { setHealthConnectStepAdapter } from '@/services/stepTracking';
import { getSupabaseClient } from '@/services/supabase';
import { createSupabaseAuthProvider } from '@/services/supabaseAuthProvider';
import { setAuthProvider } from '@/stores/authStore';
import { removeObsoleteStorageEntries } from '@/stores/persist';
import { AppThemeProvider, useAppTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

const supabaseClient = getSupabaseClient();
if (supabaseClient) {
  setAuthProvider(createSupabaseAuthProvider(supabaseClient));
}

// react-native-health-connect'in native tarafı yalnızca development/production
// build'de gömülü; Expo Go'da (StoreClient) bu modülü import etmek bile
// çökmeye yol açar. Dinamik import, dosyayı yalnızca gerçek build'de yükler.
if (
  Platform.OS === 'android' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
) {
  void import('@/services/healthConnectAdapter').then(({ createHealthConnectStepAdapter }) => {
    setHealthConnectStepAdapter(createHealthConnectStepAdapter());
  });
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <ThemedRootLayout />
    </AppThemeProvider>
  );
}

function ThemedRootLayout() {
  const { colors, isDark } = useAppTheme();

  useEffect(() => {
    void SplashScreen.hideAsync();
    void removeObsoleteStorageEntries().catch(() => undefined);
  }, []);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.cream);
  }, [colors.cream]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.cream }}>
      <SafeAreaProvider>
        <StatusBar animated style={isDark ? 'light' : 'dark'} />
        <NotificationAutomationBridge />
        <StepSyncBridge />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            contentStyle: { backgroundColor: colors.cream },
          }}
        >
          <Stack.Screen name='index' />
          <Stack.Screen name='(auth)' />
          <Stack.Screen name='(onboarding)' />
          <Stack.Screen name='(tabs)' />
          <Stack.Screen name='settings' />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
