import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { spacing, typography, useAppTheme, type AppColors } from '@/theme';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  actionLabel?: string;
  onActionPress?: () => void;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({
  title,
  subtitle,
  leading,
  actionLabel,
  onActionPress,
  trailing,
  style,
}: SectionHeaderProps) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <View style={[styles.root, style]}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {trailing ??
        (actionLabel && onActionPress ? (
          <Pressable
            accessibilityLabel={actionLabel}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onActionPress}
            style={({ pressed }) => pressed && styles.actionPressed}
          >
            <Text style={styles.action}>{actionLabel}</Text>
          </Pressable>
        ) : actionLabel ? (
          <Text accessibilityLiveRegion="polite" style={styles.action}>
            {actionLabel}
          </Text>
        ) : null)}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  root: {
    width: '100%',
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  leading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    minWidth: 0,
    flex: 1,
  },
  title: {
    ...typography.h3,
    color: colors.ink,
  },
  subtitle: {
    ...typography.caption,
    marginTop: spacing.xxs,
    color: colors.inkMuted,
  },
  action: {
    ...typography.label,
    color: colors.brandGreen,
  },
  actionPressed: {
    opacity: 0.58,
  },
});
