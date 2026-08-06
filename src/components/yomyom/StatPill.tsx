import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export type StatPillTone =
  | 'green'
  | 'peach'
  | 'sun'
  | 'sky'
  | 'neutral';

export interface StatPillProps {
  label: string;
  value: string | number;
  icon?: ReactNode;
  tone?: StatPillTone;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const createToneMap = (colors: AppColors): Record<
  StatPillTone,
  { backgroundColor: string; borderColor: string; iconBackground: string }
> => ({
  green: {
    backgroundColor: colors.brandGreenMist,
    borderColor: colors.brandGreenLight,
    iconBackground: colors.brandGreenLight,
  },
  peach: {
    backgroundColor: colors.peachLight,
    borderColor: colors.peach,
    iconBackground: colors.peachLight,
  },
  sun: {
    backgroundColor: colors.sunLight,
    borderColor: colors.sun,
    iconBackground: colors.sunLight,
  },
  sky: {
    backgroundColor: colors.paper,
    borderColor: colors.sky,
    iconBackground: colors.creamDeep,
  },
  neutral: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    iconBackground: colors.creamDeep,
  },
});

export function StatPill({
  label,
  value,
  icon,
  tone = 'neutral',
  compact = false,
  style,
  accessibilityLabel,
}: StatPillProps) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  const palette = createToneMap(colors)[tone];

  return (
    <View
      accessible
      accessibilityLabel={
        accessibilityLabel ?? `${label}: ${String(value)}`
      }
      style={[
        styles.root,
        compact && styles.rootCompact,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        style,
      ]}
    >
      {icon ? (
        <View
          style={[
            styles.icon,
            compact && styles.iconCompact,
            { backgroundColor: palette.iconBackground },
          ]}
        >
          {icon}
        </View>
      ) : null}
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.value}>
          {value}
        </Text>
        <Text numberOfLines={1} style={styles.label}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  root: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radii.lg,
  },
  rootCompact: {
    minHeight: 48,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  icon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  iconCompact: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
  },
  copy: {
    minWidth: 0,
    flex: 1,
  },
  value: {
    ...typography.label,
    color: colors.ink,
  },
  label: {
    ...typography.caption,
    color: colors.inkMuted,
  },
});
