import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, ProgressBar, Screen, SectionHeader } from '@/components/yomyom';
import { useAchievementStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';

function rewardText(reward: { type: string; amount?: number }) {
  if (reward.type === 'broccoli') return `+${reward.amount ?? 0} brokoli`;
  if (reward.type === 'animation') return 'Özel animasyon';
  return 'Özel kostüm';
}

const icons = ['🌱', '🎯', '🔥', '🌈', '🏔️', '🗺️', '👟', '🏆', '☀️', '🌙', '✨'];

export default function AchievementsRoute() {
  const achievements = useAchievementStore((state) => state.achievements);
  const records = useAchievementStore((state) => state.userAchievements);
  const unlocked = records.filter((record) => record.unlockedAt).length;

  return (
    <Screen scroll>
      <AppHeader eyebrow='Adımların iz bırakıyor' title='Başarımlar' subtitle={`${unlocked}/${achievements.length} başarım açıldı. Her biri yürüyüş yolculuğundan bir anı.`} />
      <Card variant='sun' style={styles.hero}>
        <Text style={styles.trophy}>🏆</Text>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>{unlocked ? 'Ritmin güçleniyor' : 'İlk rozetin çok yakın'}</Text>
          <ProgressBar value={unlocked} max={achievements.length} showPercentage size='small' />
        </View>
      </Card>
      <SectionHeader title='Tüm başarımlar' />
      <View style={styles.list}>
        {achievements.map((achievement, index) => {
          const record = records.find((item) => item.achievementId === achievement.id);
          const progress = Math.min(achievement.threshold, record?.progress ?? 0);
          const isUnlocked = Boolean(record?.unlockedAt);
          return (
            <Card key={achievement.id} variant={isUnlocked ? 'tinted' : 'outlined'} style={styles.item}>
              <View style={[styles.icon, isUnlocked && styles.iconUnlocked]}><Text style={styles.iconText}>{icons[index] ?? '★'}</Text></View>
              <View style={styles.itemCopy}>
                <View style={styles.titleRow}><Text style={styles.title}>{achievement.title}</Text><Text style={styles.reward}>{rewardText(achievement.reward)}</Text></View>
                <Text style={styles.description}>{achievement.description}</Text>
                <ProgressBar value={progress} max={achievement.threshold} valueLabel={isUnlocked ? 'Tamamlandı' : `${progress}/${achievement.threshold}`} size='small' animated={false} />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  trophy: { fontSize: 42 },
  heroCopy: { flex: 1, gap: spacing.sm },
  heroTitle: { ...typography.h3, color: colors.ink },
  list: { gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 52, height: 52, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamDeep },
  iconUnlocked: { backgroundColor: colors.broccoliLight },
  iconText: { fontSize: 25 },
  itemCopy: { flex: 1, gap: spacing.sm },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.bodyStrong, color: colors.ink, flex: 1 },
  reward: { ...typography.caption, color: colors.broccoliDark },
  description: { ...typography.caption, color: colors.inkMuted },
});
