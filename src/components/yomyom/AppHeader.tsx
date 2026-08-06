import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useI18n } from '@/i18n';
import { layout, radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export interface AppHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  align?: 'left' | 'center';
  style?: StyleProp<ViewStyle>;
}

export function AppHeader({
  title,
  subtitle,
  eyebrow,
  leading,
  trailing,
  onBack,
  backAccessibilityLabel,
  align = 'left',
  style,
}: AppHeaderProps) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const hasSideContent = Boolean(leading || trailing || onBack);
  const start = leading ??
    (onBack ? (
      <Pressable
        accessibilityLabel={backAccessibilityLabel ?? t('Go back')}
        accessibilityRole="button"
        hitSlop={8}
        onPress={onBack}
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.backButtonPressed,
        ]}
      >
        <Text style={styles.backIcon}>‹</Text>
      </Pressable>
    ) : null);

  return (
    <View
      style={[
        styles.root,
        align === 'center' && styles.rootCentered,
        style,
      ]}
    >
      {hasSideContent ? <View style={styles.side}>{start}</View> : null}

      <View
        style={[
          styles.copy,
          align === 'center' && styles.copyCentered,
        ]}
      >
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        {typeof title === 'string' ? (
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            style={[
              styles.title,
              align === 'center' && styles.textCentered,
            ]}
          >
            {title}
          </Text>
        ) : (
          title
        )}
        {subtitle ? (
          typeof subtitle === 'string' ? (
            <Text
              style={[
                styles.subtitle,
                align === 'center' && styles.textCentered,
              ]}
            >
              {subtitle}
            </Text>
          ) : (
            subtitle
          )
        ) : null}
      </View>

      {hasSideContent ? <View style={styles.side}>{trailing}</View> : null}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  root: {
    minHeight: 64,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  rootCentered: {
    alignItems: 'center',
  },
  side: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: spacing.xs,
  },
  copyCentered: {
    alignItems: 'center',
  },
  eyebrow: {
    ...typography.overline,
    color: colors.brandGreen,
  },
  title: {
    ...typography.h1,
    color: colors.ink,
  },
  subtitle: {
    ...typography.body,
    color: colors.inkMuted,
  },
  textCentered: {
    textAlign: 'center',
  },
  backButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  backButtonPressed: {
    opacity: 0.68,
    transform: [{ scale: 0.96 }],
  },
  backIcon: {
    color: colors.ink,
    fontSize: 35,
    lineHeight: 36,
    fontWeight: '400',
    marginTop: -3,
  },
});
