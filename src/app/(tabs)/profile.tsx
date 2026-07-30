import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, YomYomCharacter, type YomYomLevel } from '@/components/yomyom';
import { useAuthStore, useCharacterStore, useSettingsStore, useStepStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';
import { formatNumber } from '@/utils/format';

const settings = [
  { icon: '◎', label: 'Adım hedefi', detail: 'Günlük hedefini değiştir', href: '/settings/goal' },
  { icon: '◉', label: 'Bildirimler', detail: 'Hatırlatmalar ve sessiz saatler', href: '/settings/notifications' },
  { icon: '◐', label: 'Tema ve dil', detail: 'Görünüm ve uygulama dili', href: '/settings/appearance' },
  { icon: '⌁', label: 'Gizlilik', detail: 'Adım verisi ve saklama ilkeleri', href: '/settings/privacy' },
] as const;

export default function ProfileRoute() {
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const character = useCharacterStore((state) => state.character);
  const dailyGoal = useSettingsStore((state) => state.dailyGoal);
  const totalSteps = useStepStore((state) => [...state.history, state.today].reduce((sum, item) => sum + item.stepCount, 0));

  return (
    <Screen scroll>
      <AppHeader eyebrow='YomYom yolculuğun' title='Profil' subtitle='Hedeflerini ve tercihlerini buradan yönet.' />
      <Card variant='tinted' style={styles.profileCard}>
        <YomYomCharacter level={Math.min(5, Math.max(1, character?.level ?? 1)) as YomYomLevel} state='idle' size={110} />
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{user?.displayName ?? 'YomYom Dostu'}</Text>
          <Text style={styles.email}>{user?.email ?? 'Yerel profil'}</Text>
          <Text style={styles.summary}>{formatNumber(totalSteps)} adım · Günlük {formatNumber(dailyGoal)} hedef</Text>
        </View>
      </Card>
      <View style={styles.menu}>
        {settings.map((item) => (
          <Card key={item.href} padding='compact' variant='outlined' onPress={() => router.push(item.href)} style={styles.menuItem}>
            <View style={styles.menuIcon}><Text style={styles.menuIconText}>{item.icon}</Text></View>
            <View style={styles.menuCopy}><Text style={styles.menuLabel}>{item.label}</Text><Text style={styles.menuDetail}>{item.detail}</Text></View>
            <Text style={styles.chevron}>›</Text>
          </Card>
        ))}
      </View>
      <PrimaryButton label='Çıkış yap' variant='ghost' onPress={async () => { await signOut(); router.replace('/'); }} />
      <Pressable onPress={() => router.push('/settings/delete-account')} style={styles.deleteLink}><Text style={styles.deleteText}>Hesabımı sil</Text></Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  profileCopy: { flex: 1 },
  name: { ...typography.h2, color: colors.ink },
  email: { ...typography.body, color: colors.inkMuted },
  summary: { ...typography.caption, color: colors.broccoliDark, marginTop: spacing.sm },
  menu: { gap: spacing.md, paddingVertical: spacing.xl },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  menuIcon: { width: 42, height: 42, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamDeep },
  menuIconText: { ...typography.h3, color: colors.broccoli },
  menuCopy: { flex: 1 },
  menuLabel: { ...typography.bodyStrong, color: colors.ink },
  menuDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  chevron: { fontSize: 28, color: colors.inkFaint },
  deleteLink: { alignItems: 'center', padding: spacing.xl },
  deleteText: { ...typography.caption, color: colors.rose },
});
