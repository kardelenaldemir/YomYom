import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, SectionHeader, YomYomCharacter } from '@/components/yomyom';
import type { AppLanguage, AppTheme } from '@/domain';
import { useSettingsStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

export default function AppearanceSettingsRoute() {
  const theme = useSettingsStore((state) => state.theme);
  const language = useSettingsStore((state) => state.language);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow='Sana göre YomYom' title='Tema ve dil' subtitle='Uygulamanın görünümünü ve dilini seç.' />
      <Card variant='peach' style={styles.preview}><YomYomCharacter level={2} state='dancing' size={150} /><Text style={styles.previewText}>Sıcak, sade ve hareketli.</Text></Card>
      <SectionHeader title='Tema' />
      <View style={styles.options}>
        {([['system', 'Cihaz ayarı'], ['light', 'Açık'], ['dark', 'Koyu']] as [AppTheme, string][]).map(([value, label]) => (
          <Option key={value} label={label} selected={theme === value} onPress={() => setTheme(value)} />
        ))}
      </View>
      <SectionHeader title='Dil' />
      <View style={styles.options}>
        {([['tr', 'Türkçe'], ['en', 'English']] as [AppLanguage, string][]).map(([value, label]) => (
          <Option key={value} label={label} selected={language === value} onPress={() => setLanguage(value)} />
        ))}
      </View>
      <PrimaryButton label='Kaydet' onPress={goBackOrHome} />
    </Screen>
  );
}

function Option({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.option, selected && styles.selected]}>
      <Text style={[styles.optionText, selected && styles.selectedText]}>{label}</Text><Text style={styles.check}>{selected ? '✓' : ''}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', gap: spacing.sm },
  previewText: { ...typography.h3, color: colors.ink },
  options: { gap: spacing.md },
  option: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: spacing.lg },
  selected: { backgroundColor: colors.broccoliMist, borderColor: colors.broccoli },
  optionText: { ...typography.bodyStrong, color: colors.ink },
  selectedText: { color: colors.broccoliDark },
  check: { ...typography.h3, color: colors.broccoli },
});
