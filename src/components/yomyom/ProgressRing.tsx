import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { fontFamilies, spacing, typography, useAppTheme, type AppColors } from '@/theme';
import { useI18n } from '@/i18n';

export interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  segments?: number;
  color?: string;
  trackColor?: string;
  centerContent?: ReactNode;
  showPercentage?: boolean;
  label?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

function normalize(value: number, max: number) {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(value / max, 1));
}

/**
 * Dependency-free segmented ring. Each segment is a native View, keeping the
 * same rendering model on iOS, Android and web without an SVG dependency.
 */
export function ProgressRing({
  value,
  max = 1,
  size = 168,
  strokeWidth = 10,
  segments = 48,
  color,
  trackColor,
  centerContent,
  showPercentage = true,
  label,
  accessibilityLabel,
  style,
}: ProgressRingProps) {
  const { colors } = useAppTheme();
  const { t, formatPercent } = useI18n();
  const styles = createStyles(colors);
  const resolvedColor = color ?? colors.brandGreen;
  const resolvedTrackColor = trackColor ?? colors.brandGreenLight;
  const progress = normalize(value, max);
  const safeSegments = Math.max(12, Math.min(Math.round(segments), 96));
  const filledSegments = Math.round(progress * safeSegments);
  const percentage = Math.round(progress * 100);
  const segmentHeight = Math.max(strokeWidth * 1.08, 5);

  return (
    <View
      accessibilityLabel={accessibilityLabel ?? label ?? t('Progress')}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: Math.max(max, 0),
        now: Math.max(0, Math.min(value, Math.max(max, 0))),
        text: formatPercent(percentage),
      }}
      style={[styles.root, { width: size, height: size }, style]}
    >
      {Array.from({ length: safeSegments }, (_, index) => (
        <View
          key={index}
          pointerEvents="none"
          style={[
            styles.segmentOrbit,
            {
              width: size,
              height: size,
              transform: [
                { rotate: `${(index / safeSegments) * 360}deg` },
              ],
            },
          ]}
        >
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: size / 2 - strokeWidth / 2,
              width: strokeWidth,
              height: segmentHeight,
              borderRadius: strokeWidth,
              backgroundColor:
                index < filledSegments ? resolvedColor : resolvedTrackColor,
            }}
          />
        </View>
      ))}

      <View
        pointerEvents="none"
        style={[
          styles.center,
          {
            top: strokeWidth + spacing.sm,
            right: strokeWidth + spacing.sm,
            bottom: strokeWidth + spacing.sm,
            left: strokeWidth + spacing.sm,
          },
        ]}
      >
        {centerContent ?? (
          <>
            {showPercentage ? (
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[
                  styles.percentage,
                  { fontSize: Math.max(22, size * 0.22) },
                ]}
              >
                {formatPercent(percentage)}
              </Text>
            ) : null}
            {label ? (
              <Text numberOfLines={2} style={styles.label}>
                {label}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  root: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOrbit: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentage: {
    fontFamily: fontFamilies.rounded,
    fontWeight: '800',
    lineHeight: 44,
    letterSpacing: -0.8,
    color: colors.ink,
    textAlign: 'center',
  },
  label: {
    ...typography.caption,
    maxWidth: 104,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});
