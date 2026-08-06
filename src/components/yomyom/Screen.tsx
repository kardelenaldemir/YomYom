import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { layout, spacing, useAppTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Makes the screen vertically scrollable while preserving a centred web layout. */
  scroll?: boolean;
  edges?: Edge[];
  backgroundColor?: string;
  noPadding?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollViewProps?: Omit<
    ScrollViewProps,
    'children' | 'style' | 'contentContainerStyle'
  >;
  testID?: string;
}

/**
 * Safe-area aware page shell used by every YomYom route.
 *
 * The inner column is capped on wide web screens, but remains fluid on phones.
 */
export function Screen({
  children,
  scroll = false,
  edges = ['top', 'left', 'right'],
  backgroundColor,
  noPadding = false,
  style,
  contentContainerStyle,
  scrollViewProps,
  testID,
}: ScreenProps) {
  const { colors } = useAppTheme();
  const resolvedBackgroundColor = backgroundColor ?? colors.cream;
  const contentStyle = [
    styles.content,
    noPadding && styles.contentWithoutPadding,
    contentContainerStyle,
  ];

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.safeArea, { backgroundColor: resolvedBackgroundColor }, style]}
      testID={testID}
    >
      {scroll ? (
        <ScrollView
          {...scrollViewProps}
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps={
            scrollViewProps?.keyboardShouldPersistTaps ?? 'handled'
          }
          showsVerticalScrollIndicator={
            scrollViewProps?.showsVerticalScrollIndicator ?? false
          }
        >
          <View style={contentStyle}>{children}</View>
        </ScrollView>
      ) : (
        <View style={styles.staticContainer}>
          <View style={contentStyle}>{children}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    alignItems: 'center',
  },
  staticContainer: {
    flex: 1,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    boxSizing: 'border-box',
    maxWidth: layout.maxContentWidth,
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  contentWithoutPadding: {
    maxWidth: '100%',
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
});
