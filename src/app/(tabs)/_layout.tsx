import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';

const tabIcon = (emoji: string, color: ColorValue) => (
  <Text style={{ color, fontSize: 20 }}>{emoji}</Text>
);

export default function AppTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#27714B',
        tabBarInactiveTintColor: '#8A887E',
        tabBarStyle: {
          backgroundColor: '#FFFDF6',
          borderTopColor: '#E7E1D3',
          height: 66,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}>
      <Tabs.Screen
        name='index'
        options={{
          title: 'Bugün',
          tabBarIcon: ({ color }) => tabIcon('●', color),
        }}
      />
      <Tabs.Screen
        name='stats'
        options={{
          title: 'İstatistik',
          tabBarIcon: ({ color }) => tabIcon('▥', color),
        }}
      />
      <Tabs.Screen
        name='achievements'
        options={{
          title: 'Başarılar',
          tabBarIcon: ({ color }) => tabIcon('★', color),
        }}
      />
      <Tabs.Screen
        name='wardrobe'
        options={{
          title: 'Dolap',
          tabBarIcon: ({ color }) => tabIcon('◆', color),
        }}
      />
      <Tabs.Screen
        name='profile'
        options={{
          title: 'Profil',
          tabBarIcon: ({ color }) => tabIcon('☺', color),
        }}
      />
    </Tabs>
  );
}
