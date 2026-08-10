import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

import { useI18n } from '@/i18n';
import { useAppTheme } from '@/theme';

const tabIcon = (symbol: string, color: ColorValue) => (
  <Text style={{ color, fontSize: 20 }}>{symbol}</Text>
);

export default function AppTabsLayout() {
  const { colors } = useAppTheme();
  const { t } = useI18n();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandGreen,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.paper,
          borderTopColor: colors.line,
          height: 66,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}>
      <Tabs.Screen
        name='index'
        options={{
          title: t('Today'),
          tabBarIcon: ({ color }) => tabIcon('●', color),
        }}
      />
      <Tabs.Screen
        name='stats'
        options={{
          title: t('Statistics'),
          tabBarIcon: ({ color }) => tabIcon('▥', color),
        }}
      />
      <Tabs.Screen
        name='yomyom'
        options={{
          title: 'YomYom',
          tabBarIcon: ({ color }) => tabIcon('◆', color),
        }}
      />
      <Tabs.Screen
        name='achievements'
        options={{
          title: t('Achievements'),
          tabBarIcon: ({ color }) => tabIcon('★', color),
        }}
      />
      <Tabs.Screen
        name='profile'
        options={{
          title: t('Profile'),
          tabBarIcon: ({ color }) => tabIcon('◎', color),
        }}
      />
    </Tabs>
  );
}
