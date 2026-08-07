import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useAuthStore, useSettingsStore, useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export default function ProfileRoute() {
  const { colors } = useAppTheme();
  const { locale, t, formatNumber } = useI18n();
  const styles = createStyles(colors);
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const dailyGoal = useSettingsStore((state) => state.dailyGoal);
  const totalSteps = useStepStore((state) => [...state.history, state.today].reduce((sum, item) => sum + item.stepCount, 0));
  const displayName = user?.displayName?.trim() || t('Walking User');
  const initial = displayName.slice(0, 1).toLocaleUpperCase(locale);
  const settings = [
    { icon: '◎', label: t('Step goal'), detail: t('Change your daily goal'), href: '/settings/goal' },
    { icon: '◉', label: t('Notifications'), detail: t('Reminders and quiet hours'), href: '/settings/notifications' },
    { icon: '◐', label: t('Theme and language'), detail: t('Appearance and app language'), href: '/settings/appearance' },
    { icon: '⌁', label: t('Privacy'), detail: t('Step data and storage policies'), href: '/privacy' },
  ] as const;

  return (
    <Screen scroll>
      <AppHeader eyebrow={t('Your walking journey')} title={t('Profile')} subtitle={t('Manage your goals and preferences here.')} />
      <Card variant='tinted' style={styles.profileCard}>
        <View style={styles.initialBadge}><Text style={styles.initial}>{initial}</Text></View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{user?.email ?? t('Local profile')}</Text>
          <Text style={styles.summary}>{t('{steps} steps · Daily goal {goal}', { steps: formatNumber(totalSteps), goal: formatNumber(dailyGoal) })}</Text>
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
      <PrimaryButton label={t('Log out')} variant='ghost' onPress={async () => { await signOut(); router.replace('/'); }} />
      <Pressable accessibilityRole='link' onPress={() => router.push('/settings/delete-account')} style={styles.deleteLink}><Text style={styles.deleteText}>{t('Delete my account')}</Text></Pressable>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  initialBadge: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandGreenLight },
  initial: { ...typography.h1, color: colors.brandGreenDark },
  profileCopy: { flex: 1 },
  name: { ...typography.h2, color: colors.ink },
  email: { ...typography.body, color: colors.inkMuted },
  summary: { ...typography.caption, color: colors.brandGreenDark, marginTop: spacing.sm },
  menu: { gap: spacing.md, paddingVertical: spacing.xl },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  menuIcon: { width: 42, height: 42, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamDeep },
  menuIconText: { ...typography.h3, color: colors.brandGreen },
  menuCopy: { flex: 1 },
  menuLabel: { ...typography.bodyStrong, color: colors.ink },
  menuDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  chevron: { fontSize: 28, color: colors.inkFaint },
  deleteLink: { alignItems: 'center', padding: spacing.xl },
  deleteText: { ...typography.caption, color: colors.rose },
});
