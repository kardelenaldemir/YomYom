import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

import { PrimaryButton } from './PrimaryButton';

export interface EmptyStateProps {
  title: string;
  description?: string;
  illustration?: ReactNode;
  actionLabel?: string;
  onActionPress?: () => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  title,
  description,
  illustration,
  actionLabel,
  onActionPress,
  compact = false,
  style,
}: EmptyStateProps) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <View style={[styles.root, compact && styles.rootCompact, style]}>
      {illustration ?? (
        <View style={[styles.placeholder, compact && styles.placeholderCompact]}>
        <Text style={styles.placeholderText}>—</Text>
        </View>
      )}
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {description ? (
          <Text style={styles.description}>{description}</Text>
        ) : null}
      </View>
      {actionLabel && onActionPress ? (
        <PrimaryButton
          fullWidth={!compact}
          label={actionLabel}
          onPress={onActionPress}
          size={compact ? 'compact' : 'default'}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  root: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
  },
  rootCompact: {
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  placeholder: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.brandGreenMist,
  },
  placeholderCompact: {
    width: 64,
    height: 64,
  },
  placeholderText: {
    ...typography.h1,
    color: colors.brandGreenDark,
  },
  copy: {
    maxWidth: 390,
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.ink,
    textAlign: 'center',
  },
  description: {
    ...typography.body,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});
