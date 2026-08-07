import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useSettingsStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

const goals = [2_000, 4_000, 6_000, 8_000, 10_000];

export default function GoalSettingsRoute() {
  const { colors } = useAppTheme();
  const { locale, t } = useI18n();
  const styles = createStyles(colors);
  const current = useSettingsStore((state) => state.dailyGoal);
  const save = useSettingsStore((state) => state.setDailyGoal);
  const [selected, setSelected] = useState(current);
  const [custom, setCustom] = useState(goals.includes(current) ? '' : String(current));
  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow={t('A pace that suits you')} title={t('Daily step goal')} subtitle={t('An achievable goal makes consistency easier.')} />
      <Card variant='tinted' style={styles.tip}>
        <Text style={styles.tipTitle}>{t('Choose a gentle start')}</Text>
        <Text style={styles.tipText}>{t('For beginners, 2,000–4,000 steps can be an achievable start.')}</Text>
      </Card>
      <View style={styles.grid}>
        {goals.map((goal) => (
          <Pressable accessibilityLabel={`${goal.toLocaleString(locale)} ${t('steps')}`} accessibilityRole='radio' accessibilityState={{ checked: selected === goal && !custom }} key={goal} onPress={() => { setSelected(goal); setCustom(''); }} style={[styles.goal, selected === goal && !custom && styles.selected]}>
            <Text style={styles.number}>{goal.toLocaleString(locale)}</Text><Text style={styles.label}>{t('steps')}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.field}><Text style={styles.fieldLabel}>{t('Custom goal')}</Text><TextInput accessibilityLabel={t('Custom goal')} keyboardType='number-pad' onChangeText={setCustom} placeholder={t('Between 500 and 100,000')} placeholderTextColor={colors.inkFaint} style={styles.input} value={custom} /></View>
      <PrimaryButton label={t('Save goal')} onPress={() => { save(custom ? Number(custom) : selected); goBackOrHome(); }} />
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  tip: { gap: spacing.sm },
  tipTitle: { ...typography.bodyStrong, color: colors.ink },
  tipText: { ...typography.body, color: colors.brandGreenDark },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingVertical: spacing.xl },
  goal: { width: '47%', minHeight: 82, alignItems: 'center', justifyContent: 'center', borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  selected: { backgroundColor: colors.brandGreenMist, borderColor: colors.brandGreen, borderWidth: 2 },
  number: { ...typography.h2, color: colors.ink },
  label: { ...typography.caption, color: colors.inkMuted },
  field: { gap: spacing.sm, marginBottom: spacing.xl },
  fieldLabel: { ...typography.label, color: colors.ink },
  input: { ...typography.body, minHeight: 52, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radii.md, backgroundColor: colors.white, paddingHorizontal: spacing.lg, color: colors.ink },
});
