import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  layout,
  radii,
  shadows,
  spacing,
  typography,
  useAppTheme,
  type AppColors,
} from '@/theme';

export type PrimaryButtonVariant =
  | 'primary'
  | 'secondary'
  | 'peach'
  | 'ghost'
  | 'danger';

export interface PrimaryButtonProps
  extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: PrimaryButtonVariant;
  size?: 'compact' | 'default' | 'large';
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

const backgroundByVariant = (colors: AppColors): Record<PrimaryButtonVariant, string> => ({
  primary: colors.brandGreen,
  secondary: colors.brandGreenLight,
  peach: colors.peach,
  ghost: colors.transparent,
  danger: colors.rose,
});

const foregroundByVariant = (colors: AppColors): Record<PrimaryButtonVariant, string> => ({
  primary: colors.white,
  secondary: colors.brandGreenDark,
  peach: colors.ink,
  ghost: colors.brandGreenDark,
  danger: colors.white,
});

const borderByVariant = (colors: AppColors): Record<PrimaryButtonVariant, string> => ({
  primary: colors.brandGreen,
  secondary: colors.brandGreen,
  peach: colors.peach,
  ghost: colors.lineStrong,
  danger: colors.rose,
});

export function PrimaryButton({
  label,
  variant = 'primary',
  size = 'default',
  leadingIcon,
  trailingIcon,
  loading = false,
  fullWidth = true,
  disabled = false,
  style,
  accessibilityLabel,
  ...pressableProps
}: PrimaryButtonProps) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;
  const foreground = foregroundByVariant(colors)[variant];

  return (
    <Pressable
      {...pressableProps}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        sizeStyles[size],
        {
          backgroundColor: backgroundByVariant(colors)[variant],
          borderColor: borderByVariant(colors)[variant],
        },
        variant === 'primary' && shadows.button,
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      <View
        collapsable={false}
        style={[styles.content, loading && styles.hidden]}
      >
        {leadingIcon ? <View style={styles.icon}>{leadingIcon}</View> : null}
        <Text style={[styles.label, { color: foreground }]}>{label}</Text>
        {trailingIcon ? <View style={styles.icon}>{trailingIcon}</View> : null}
      </View>
      {loading ? (
        <ActivityIndicator
          color={foreground}
          pointerEvents="none"
          style={styles.loader}
        />
      ) : null}
    </Pressable>
  );
}

const sizeStyles = StyleSheet.create({
  compact: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  default: {
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  large: {
    minHeight: 58,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.lg,
  },
});

const styles = StyleSheet.create({
  base: {
    position: 'relative',
    alignSelf: 'flex-start',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radii.lg,
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  hidden: {
    opacity: 0,
  },
  label: {
    ...typography.label,
    fontSize: 16,
    lineHeight: 20,
    textAlign: 'center',
  },
  icon: {
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loader: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  disabled: {
    opacity: 0.48,
  },
  pressed: {
    transform: [{ translateY: 1 }, { scale: 0.985 }],
    opacity: 0.92,
  },
});
