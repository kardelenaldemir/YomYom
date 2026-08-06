import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { radii, shadows, spacing, useAppTheme, type AppColors } from '@/theme';

export type CardVariant =
  | 'elevated'
  | 'outlined'
  | 'tinted'
  | 'peach'
  | 'sun';

export interface CardProps
  extends Omit<ViewProps, 'children' | 'style'> {
  children: ReactNode;
  variant?: CardVariant;
  padding?: 'none' | 'compact' | 'default' | 'roomy';
  onPress?: PressableProps['onPress'];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const createVariantStyles = (colors: AppColors): Record<CardVariant, ViewStyle> => ({
  elevated: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    ...shadows.card,
  },
  outlined: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
  },
  tinted: {
    backgroundColor: colors.brandGreenMist,
    borderColor: colors.brandGreenLight,
  },
  peach: {
    backgroundColor: colors.peachLight,
    borderColor: colors.peach,
  },
  sun: {
    backgroundColor: colors.sunLight,
    borderColor: colors.sun,
  },
});

const paddingStyles = StyleSheet.create({
  none: { padding: 0 },
  compact: { padding: spacing.md },
  default: { padding: spacing.lg },
  roomy: { padding: spacing.xxl },
});

export function Card({
  children,
  variant = 'elevated',
  padding = 'default',
  onPress,
  disabled = false,
  style,
  accessibilityRole,
  ...viewProps
}: CardProps) {
  const { colors } = useAppTheme();
  const variantStyles = createVariantStyles(colors);
  const cardStyle = [
    styles.base,
    variantStyles[variant],
    paddingStyles[padding],
    disabled && styles.disabled,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        {...viewProps}
        accessibilityRole={accessibilityRole ?? 'button'}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          cardStyle,
          pressed && !disabled && styles.pressed,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View {...viewProps} accessibilityRole={accessibilityRole} style={cardStyle}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    borderWidth: 1,
    borderRadius: radii.xl,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.988 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
