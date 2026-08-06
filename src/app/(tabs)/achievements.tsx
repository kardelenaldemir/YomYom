import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, ProgressBar, Screen, SectionHeader } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useAchievementStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

const icons = ['↗', '◎', '◆', '◇', '△', '▥', '●', '★', '☀', '◐', '✓'];

export default function AchievementsRoute() {
  const { colors } = useAppTheme();
  const { t, achievementCopy } = useI18n();
  const styles = createStyles(colors);
  const achievements = useAchievementStore((state) => state.achievements);
  const records = useAchievementStore((state) => state.userAchievements);
  const unlocked = records.filter((record) => record.unlockedAt).length;

  return (
    <Screen scroll>
      <AppHeader
        eyebrow={t('Your steps leave a mark')}
        title={t('Achievements')}
        subtitle={t('Achievements unlocked: {unlocked}/{total}. Each is a milestone in your walking journey.', {
          unlocked,
          total: achievements.length,
        })}
      />
      <Card variant='sun' style={styles.hero}>
        <Text style={styles.trophy}>★</Text>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>{unlocked ? t('Your rhythm is getting stronger') : t('Your first badge is very close')}</Text>
          <ProgressBar value={unlocked} max={achievements.length} showPercentage size='small' />
        </View>
      </Card>
      <SectionHeader title={t('All achievements')} />
      <View style={styles.list}>
        {achievements.map((achievement, index) => {
          const record = records.find((item) => item.achievementId === achievement.id);
          const progress = Math.min(achievement.threshold, record?.progress ?? 0);
          const isUnlocked = Boolean(record?.unlockedAt);
          const [title, description] = achievementCopy(
            achievement.id,
            achievement.title,
            achievement.description,
          );
          return (
            <Card key={achievement.id} variant={isUnlocked ? 'tinted' : 'outlined'} style={styles.item}>
              <View style={[styles.icon, isUnlocked && styles.iconUnlocked]}><Text style={styles.iconText}>{icons[index] ?? '★'}</Text></View>
              <View style={styles.itemCopy}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.description}>{description}</Text>
                <ProgressBar value={progress} max={achievement.threshold} valueLabel={isUnlocked ? t('Completed') : `${progress}/${achievement.threshold}`} size='small' animated={false} />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  trophy: { ...typography.display, color: colors.brandGreenDark },
  heroCopy: { flex: 1, gap: spacing.sm },
  heroTitle: { ...typography.h3, color: colors.ink },
  list: { gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 52, height: 52, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamDeep },
  iconUnlocked: { backgroundColor: colors.brandGreenLight },
  iconText: { fontSize: 25, color: colors.brandGreenDark },
  itemCopy: { flex: 1, gap: spacing.sm },
  title: { ...typography.bodyStrong, color: colors.ink },
  description: { ...typography.caption, color: colors.inkMuted },
});
