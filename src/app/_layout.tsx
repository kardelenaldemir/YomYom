import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState, type ComponentType } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationAutomationBridge } from '@/features/notifications/NotificationAutomationBridge';
import { StepSyncBridge } from '@/features/steps/StepSyncBridge';
import { setHealthConnectStepAdapter } from '@/services/stepTracking';
import { getSupabaseClient } from '@/services/supabase';
import { createSupabaseAuthProvider } from '@/services/supabaseAuthProvider';
import { setAuthProvider, subscribeToAuthProvider, useAuthStore } from '@/stores/authStore';
import { useSettingsStore } from '@/stores/settingsStore';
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
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const onboardingComplete = useSettingsStore(
    (state) => state.hasCompletedOnboarding,
  );
  const [AdsBridge, setAdsBridge] = useState<ComponentType | null>(null);

  useEffect(() => {
    // react-native-google-mobile-ads native kod içerir; Expo Go'da
    // (StoreClient) import edilmesi bile çökmeye yol açar. Dinamik import,
    // dosyayı yalnızca gerçek dev/production build'de yükler.
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
      return;
    }
    let active = true;
    void import('@/services/ads').then(({ AdsBridge: LoadedAdsBridge }) => {
      if (active) setAdsBridge(() => LoadedAdsBridge);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void SplashScreen.hideAsync();
    void removeObsoleteStorageEntries().catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: () => void = () => undefined;

    void useAuthStore.getState().reconcileSession().then(() => {
      if (active) unsubscribe = subscribeToAuthProvider();
    });

    return () => {
      active = false;
      unsubscribe();
    };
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
        {AdsBridge ? <AdsBridge /> : null}
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            contentStyle: { backgroundColor: colors.cream },
          }}
        >
          <Stack.Screen name='index' />
          <Stack.Screen name='(auth)' />
          <Stack.Screen name='privacy' />
          <Stack.Screen name='account-deletion' />
          <Stack.Protected guard={isAuthenticated && !onboardingComplete}>
            <Stack.Screen name='(onboarding)' />
          </Stack.Protected>
          <Stack.Protected guard={isAuthenticated && onboardingComplete}>
            <Stack.Screen name='(tabs)' />
            <Stack.Screen name='settings' />
          </Stack.Protected>
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
