import type { ReactNode } from 'react';
import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/stores/settingsStore';

import { colors as lightColors, darkColors, type AppColors } from './tokens';

export type ResolvedAppTheme = 'light' | 'dark';

export interface AppThemeContextValue {
  colors: AppColors;
  isDark: boolean;
  resolvedTheme: ResolvedAppTheme;
}

const defaultValue: AppThemeContextValue = {
  colors: lightColors,
  isDark: false,
  resolvedTheme: 'light',
};

const AppThemeContext = createContext<AppThemeContextValue>(defaultValue);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const selectedTheme = useSettingsStore((state) => state.theme);
  const systemTheme = useColorScheme();
  const resolvedTheme: ResolvedAppTheme =
    selectedTheme === 'system'
      ? systemTheme === 'dark'
        ? 'dark'
        : 'light'
      : selectedTheme;

  const value = useMemo<AppThemeContextValue>(
    () => ({
      colors: resolvedTheme === 'dark' ? darkColors : lightColors,
      isDark: resolvedTheme === 'dark',
      resolvedTheme,
    }),
    [resolvedTheme],
  );

  return (
    <AppThemeContext.Provider value={value}>
      {children}
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppThemeContextValue {
  return useContext(AppThemeContext);
}
