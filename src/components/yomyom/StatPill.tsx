import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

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

const toneMap: Record<
  StatPillTone,
  { backgroundColor: string; borderColor: string; iconBackground: string }
> = {
  green: {
    backgroundColor: colors.broccoliMist,
    borderColor: colors.broccoliLight,
    iconBackground: colors.broccoliLight,
  },
  peach: {
    backgroundColor: '#FFF3EC',
    borderColor: colors.peachLight,
    iconBackground: colors.peachLight,
  },
  sun: {
    backgroundColor: '#FFF9E2',
    borderColor: colors.sunLight,
    iconBackground: colors.sunLight,
  },
  sky: {
    backgroundColor: '#EFF9F7',
    borderColor: '#D1ECE7',
    iconBackground: '#DDF1ED',
  },
  neutral: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    iconBackground: colors.creamDeep,
  },
};

export function StatPill({
  label,
  value,
  icon,
  tone = 'neutral',
  compact = false,
  style,
  accessibilityLabel,
}: StatPillProps) {
  const palette = toneMap[tone];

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

const styles = StyleSheet.create({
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

