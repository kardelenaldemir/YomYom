import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, YomYomCharacter } from '@/components/yomyom';
import { useAuthStore, useSettingsStore } from '@/stores';
import { colors, spacing, typography } from '@/theme';

export default function EntryRoute() {
  const authHydrated = useAuthStore((state) => state.hasHydrated);
  const settingsHydrated = useSettingsStore((state) => state.hasHydrated);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const onboardingComplete = useSettingsStore((state) => state.hasCompletedOnboarding);

  if (!authHydrated || !settingsHydrated) {
    return <LoadingSplash />;
  }
  if (isAuthenticated && !onboardingComplete) return <Redirect href='/welcome' />;
  if (isAuthenticated) return <Redirect href='/(tabs)' />;

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.brand}>YomYom</Text>
        <YomYomCharacter level={1} state='waving' size={230} />
        <AppHeader align='center' eyebrow='Her adım bir gelişim' title='Yürüdükçe canlanan yol arkadaşın' subtitle='Gerçek adımlarını takip et, brokoli kazan ve YomYom’un enerjisini birlikte büyüt.' />
      </View>
      <Card variant='tinted' padding='compact'>
        <Text style={styles.promise}>Kilo değil hareket · baskı değil süreklilik · görev listesi değil gerçek yürüyüş</Text>
      </Card>
      <View style={styles.actions}>
        <PrimaryButton label='Hesap oluştur' onPress={() => router.push('/register')} size='large' />
        <PrimaryButton label='Giriş yap' onPress={() => router.push('/login')} variant='ghost' />
      </View>
    </Screen>
  );
}

function LoadingSplash() {
  return (
    <Screen><View style={styles.loading}><YomYomCharacter state='walking' size={160} /><Text style={styles.brand}>YomYom</Text></View></Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  brand: { ...typography.display, color: colors.broccoliDark },
  promise: { ...typography.caption, color: colors.broccoliDark, textAlign: 'center' },
  actions: { gap: spacing.md, paddingTop: spacing.xl, paddingBottom: spacing.lg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
});
