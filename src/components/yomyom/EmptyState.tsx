import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, spacing, typography } from '@/theme';

import {
  YomYomCharacter,
  type YomYomAnimationState,
  type YomYomLevel,
} from './YomYomCharacter';
import { PrimaryButton } from './PrimaryButton';

export interface EmptyStateProps {
  title: string;
  description?: string;
  illustration?: ReactNode;
  characterLevel?: YomYomLevel;
  characterState?: YomYomAnimationState;
  actionLabel?: string;
  onActionPress?: () => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  title,
  description,
  illustration,
  characterLevel = 1,
  characterState = 'waving',
  actionLabel,
  onActionPress,
  compact = false,
  style,
}: EmptyStateProps) {
  return (
    <View style={[styles.root, compact && styles.rootCompact, style]}>
      {illustration ?? (
        <YomYomCharacter
          level={characterLevel}
          reducedMotion={compact}
          size={compact ? 96 : 138}
          state={characterState}
        />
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

const styles = StyleSheet.create({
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

