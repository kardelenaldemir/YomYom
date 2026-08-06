import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useI18n } from '@/i18n';
import { motion, radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  showPercentage?: boolean;
  size?: 'small' | 'medium' | 'large';
  color?: string;
  trackColor?: string;
  animated?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

function normalize(value: number, max: number) {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(value / max, 1));
}

export function ProgressBar({
  value,
  max = 1,
  label,
  valueLabel,
  showPercentage = false,
  size = 'medium',
  color,
  trackColor,
  animated = true,
  accessibilityLabel,
  style,
}: ProgressBarProps) {
  const { colors } = useAppTheme();
  const { formatPercent } = useI18n();
  const styles = createStyles(colors);
  const resolvedColor = color ?? colors.brandGreen;
  const resolvedTrackColor = trackColor ?? colors.brandGreenLight;
  const progress = normalize(value, max);
  const [animatedProgress] = useState(() => new Animated.Value(progress));

  useEffect(() => {
    if (!animated) {
      animatedProgress.setValue(progress);
      return;
    }

    const transition = Animated.timing(animatedProgress, {
      toValue: progress,
      duration: motion.gentle,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    transition.start();
    return () => transition.stop();
  }, [animated, animatedProgress, progress]);

  const percentage = Math.round(progress * 100);
  const resolvedValueLabel =
    valueLabel ?? (showPercentage ? formatPercent(percentage) : undefined);

  return (
    <View style={[styles.root, style]}>
      {label || resolvedValueLabel ? (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {resolvedValueLabel ? (
            <Text style={styles.valueLabel}>{resolvedValueLabel}</Text>
          ) : null}
        </View>
      ) : null}
      <View
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: Math.max(max, 0),
          now: Math.max(0, Math.min(value, Math.max(max, 0))),
          text: formatPercent(percentage),
        }}
        style={[
          styles.track,
          heightStyles[size],
          { backgroundColor: resolvedTrackColor },
        ]}
      >
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: resolvedColor },
            {
              width: animatedProgress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </View>
  );
}

const heightStyles = StyleSheet.create({
  small: { height: 6 },
  medium: { height: 10 },
  large: { height: 16 },
});

const createStyles = (colors: AppColors) => StyleSheet.create({
  root: {
    width: '100%',
    gap: spacing.sm,
  },
  labelRow: {
    minHeight: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: {
    ...typography.caption,
    color: colors.inkMuted,
  },
  valueLabel: {
    ...typography.label,
    color: colors.ink,
  },
  track: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radii.pill,
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
  },
});
