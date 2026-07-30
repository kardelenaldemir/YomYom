import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, YomYomCharacter } from '@/components/yomyom';
import { useSettingsStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

const goals = [2_000, 4_000, 6_000, 8_000, 10_000];

export default function GoalSettingsRoute() {
  const current = useSettingsStore((state) => state.dailyGoal);
  const save = useSettingsStore((state) => state.setDailyGoal);
  const [selected, setSelected] = useState(current);
  const [custom, setCustom] = useState(goals.includes(current) ? '' : String(current));
  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow='Sana uygun tempo' title='Günlük adım hedefi' subtitle='Başarılabilir bir hedef süreklilik kurmayı kolaylaştırır.' />
      <Card variant='tinted' style={styles.tip}><YomYomCharacter level={1} state='walking' size={88} /><Text style={styles.tipText}>Yeni başlayanlar için 2.000–4.000 adım yumuşak bir başlangıç olabilir.</Text></Card>
      <View style={styles.grid}>
        {goals.map((goal) => (
          <Pressable key={goal} onPress={() => { setSelected(goal); setCustom(''); }} style={[styles.goal, selected === goal && !custom && styles.selected]}>
            <Text style={styles.number}>{goal.toLocaleString('tr-TR')}</Text><Text style={styles.label}>adım</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.field}><Text style={styles.fieldLabel}>Özel hedef</Text><TextInput keyboardType='number-pad' onChangeText={setCustom} placeholder='500–100.000 arası' style={styles.input} value={custom} /></View>
      <PrimaryButton label='Hedefi kaydet' onPress={() => { save(custom ? Number(custom) : selected); goBackOrHome(); }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tipText: { ...typography.body, color: colors.broccoliDark, flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingVertical: spacing.xl },
  goal: { width: '47%', minHeight: 82, alignItems: 'center', justifyContent: 'center', borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  selected: { backgroundColor: colors.broccoliMist, borderColor: colors.broccoli, borderWidth: 2 },
  number: { ...typography.h2, color: colors.ink },
  label: { ...typography.caption, color: colors.inkMuted },
  field: { gap: spacing.sm, marginBottom: spacing.xl },
  fieldLabel: { ...typography.label, color: colors.ink },
  input: { ...typography.body, minHeight: 52, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radii.md, backgroundColor: colors.white, paddingHorizontal: spacing.lg, color: colors.ink },
});
