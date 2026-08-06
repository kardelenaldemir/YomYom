import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, SectionHeader } from '@/components/yomyom';
import type { AppLanguage, AppTheme } from '@/domain';
import { useI18n } from '@/i18n';
import { useSettingsStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

export default function AppearanceSettingsRoute() {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const theme = useSettingsStore((state) => state.theme);
  const language = useSettingsStore((state) => state.language);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  return (
    <Screen scroll>
      <AppHeader
        onBack={goBackOrHome}
        eyebrow={t('For you')}
        title={t('Theme and language')}
        subtitle={t('Choose the app appearance and language.')}
      />
      <Card variant='peach' style={styles.preview}>
        <View style={styles.palette}>
          <View style={[styles.swatch, styles.swatchGreen]} />
          <View style={[styles.swatch, styles.swatchSun]} />
          <View style={[styles.swatch, styles.swatchPaper]} />
        </View>
        <Text style={styles.previewText}>{t('Warm, simple, and easy to read.')}</Text>
      </Card>
      <SectionHeader title={t('Theme')} />
      <View style={styles.options}>
        {([['system', t('Device setting')], ['light', t('Light')], ['dark', t('Dark')]] as [AppTheme, string][]).map(([value, label]) => (
          <Option key={value} label={label} selected={theme === value} onPress={() => setTheme(value)} />
        ))}
      </View>
      <SectionHeader title={t('Language')} />
      <View style={styles.options}>
        {([['tr', t('Turkish')], ['en', t('English')]] as [AppLanguage, string][]).map(([value, label]) => (
          <Option key={value} label={label} selected={language === value} onPress={() => setLanguage(value)} />
        ))}
      </View>
      <PrimaryButton label={t('Save')} onPress={goBackOrHome} />
    </Screen>
  );
}

function Option({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <Pressable
      accessibilityRole='radio'
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.optionText, selected && styles.selectedText]}>{label}</Text><Text style={styles.check}>{selected ? '✓' : ''}</Text>
    </Pressable>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  preview: { alignItems: 'center', gap: spacing.md },
  palette: { flexDirection: 'row', gap: spacing.sm },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line },
  swatchGreen: { backgroundColor: colors.brandGreen },
  swatchSun: { backgroundColor: colors.sun },
  swatchPaper: { backgroundColor: colors.paper },
  previewText: { ...typography.h3, color: colors.ink },
  options: { gap: spacing.md },
  option: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: spacing.lg },
  selected: { backgroundColor: colors.brandGreenMist, borderColor: colors.brandGreen },
  optionText: { ...typography.bodyStrong, color: colors.ink },
  selectedText: { color: colors.brandGreenDark },
  check: { ...typography.h3, color: colors.brandGreen },
  pressed: { opacity: 0.72 },
});
