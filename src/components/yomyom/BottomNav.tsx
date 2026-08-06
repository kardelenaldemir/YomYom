import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  layout,
  radii,
  shadows,
  spacing,
  typography,
  useAppTheme,
  type AppColors,
} from '@/theme';

export interface BottomNavItem {
  key: string;
  label: string;
  icon: ReactNode;
  activeIcon?: ReactNode;
  accessibilityLabel?: string;
  badge?: number | string;
  onPress?: () => void;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  activeKey: string;
  onChange?: (key: string) => void;
  style?: StyleProp<ViewStyle>;
}

export function BottomNav({
  items,
  activeKey,
  onChange,
  style,
}: BottomNavProps) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <SafeAreaView edges={['bottom']} style={[styles.safeArea, style]}>
      <View accessibilityRole="tablist" style={styles.bar}>
        {items.map((item) => {
          const active = item.key === activeKey;
          const badge = item.badge;

          return (
            <Pressable
              key={item.key}
              accessibilityLabel={item.accessibilityLabel ?? item.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                item.onPress?.();
                onChange?.(item.key);
              }}
              style={({ pressed }) => [
                styles.item,
                active && styles.itemActive,
                pressed && styles.itemPressed,
              ]}
            >
              <View style={styles.iconWrap}>
                {active && item.activeIcon ? item.activeIcon : item.icon}
                {badge !== undefined ? (
                  <View style={styles.badge}>
                    <Text numberOfLines={1} style={styles.badgeText}>
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, active && styles.labelActive]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  safeArea: {
    width: '100%',
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    ...shadows.floating,
  },
  bar: {
    minHeight: layout.bottomNavHeight,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  item: {
    minWidth: layout.minTouchTarget,
    minHeight: 54,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.lg,
  },
  itemActive: {
    backgroundColor: colors.brandGreenMist,
  },
  itemPressed: {
    opacity: 0.62,
  },
  iconWrap: {
    position: 'relative',
    minWidth: 25,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...typography.caption,
    color: colors.inkMuted,
    fontSize: 11,
  },
  labelActive: {
    color: colors.brandGreenDark,
    fontWeight: '800',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -11,
    minWidth: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.paper,
    borderRadius: radii.pill,
    backgroundColor: colors.peach,
  },
  badgeText: {
    color: colors.ink,
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '800',
  },
});
