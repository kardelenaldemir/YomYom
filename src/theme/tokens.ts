import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * YomYom's palette is intentionally warm and optimistic. The ink colour is
 * softer than pure black, so longer reading sessions remain comfortable.
 */
export const colors = {
  cream: '#FFF8E8',
  creamDeep: '#F7EED9',
  paper: '#FFFCF4',
  white: '#FFFFFF',
  ink: '#243126',
  inkMuted: '#667066',
  inkFaint: '#8D958D',
  brandGreen: '#2F7D4A',
  brandGreenDark: '#205C36',
  brandGreenLight: '#DDEEDB',
  brandGreenMist: '#EEF6E9',
  peach: '#FFB38A',
  peachLight: '#FFE5D5',
  sun: '#F8C94D',
  sunLight: '#FFF1B8',
  sky: '#A9D8D1',
  lavender: '#DCCCF3',
  rose: '#E88181',
  line: '#E8DFC9',
  lineStrong: '#D8CBAE',
  overlay: 'rgba(36, 49, 38, 0.42)',
  transparent: 'transparent',
} as const;

/** Dark palette keeps the warm YomYom character while meeting dark-mode contrast. */
export const darkColors = {
  cream: '#111A14',
  creamDeep: '#19251D',
  paper: '#1D2921',
  white: '#243329',
  ink: '#F4F6EE',
  inkMuted: '#B8C3B8',
  inkFaint: '#879488',
  brandGreen: '#62C984',
  brandGreenDark: '#9DE1B1',
  brandGreenLight: '#284B34',
  brandGreenMist: '#203A29',
  peach: '#F2A27A',
  peachLight: '#4B3025',
  sun: '#F3C956',
  sunLight: '#493E20',
  sky: '#76C8BE',
  lavender: '#B7A0DE',
  rose: '#F08D8D',
  line: '#344239',
  lineStrong: '#4A5A50',
  overlay: 'rgba(0, 0, 0, 0.62)',
  transparent: 'transparent',
} satisfies Record<keyof typeof colors, string>;

export type AppColors = Record<keyof typeof colors, string>;

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 48,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
  xxl: 32,
  pill: 999,
} as const;

export const fontFamilies = {
  rounded: Platform.select({
    ios: 'ui-rounded',
    android: 'sans-serif',
    web: 'ui-rounded, "Nunito", "Arial Rounded MT Bold", system-ui, sans-serif',
    default: 'System',
  }),
  body: Platform.select({
    ios: 'system-ui',
    android: 'sans-serif',
    web: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    default: 'System',
  }),
} as const;

export const typography = {
  display: {
    fontFamily: fontFamilies.rounded,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: fontFamilies.rounded,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.45,
  },
  h2: {
    fontFamily: fontFamilies.rounded,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  h3: {
    fontFamily: fontFamilies.rounded,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '400',
  },
  bodyStrong: {
    fontFamily: fontFamilies.body,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  label: {
    fontFamily: fontFamilies.rounded,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
  },
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  overline: {
    fontFamily: fontFamilies.rounded,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.15,
    textTransform: 'uppercase',
  },
} satisfies Record<string, TextStyle>;

const iosShadow = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.09,
  shadowRadius: 13,
} satisfies ViewStyle;

export const shadows = {
  card:
    Platform.select<ViewStyle>({
      ios: iosShadow,
      android: { elevation: 3, shadowColor: colors.ink },
      web: { boxShadow: '0 10px 26px rgba(36, 49, 38, 0.10)' },
      default: {},
    }) ?? {},
  floating:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.14,
        shadowRadius: 18,
      },
      android: { elevation: 7, shadowColor: colors.ink },
      web: { boxShadow: '0 14px 34px rgba(36, 49, 38, 0.15)' },
      default: {},
    }) ?? {},
  button:
    Platform.select<ViewStyle>({
      ios: {
        shadowColor: colors.brandGreenDark,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: { elevation: 3, shadowColor: colors.brandGreenDark },
      web: { boxShadow: '0 7px 16px rgba(32, 92, 54, 0.20)' },
      default: {},
    }) ?? {},
} as const;

export const motion = {
  quick: 150,
  standard: 260,
  gentle: 420,
} as const;

export const layout = {
  maxContentWidth: 680,
  screenPadding: spacing.xl,
  compactScreenPadding: spacing.lg,
  minTouchTarget: 44,
  bottomNavHeight: 70,
} as const;

export const yomyomTheme = {
  colors,
  spacing,
  radii,
  typography,
  shadows,
  motion,
  layout,
} as const;

export type YomYomTheme = typeof yomyomTheme;
export type YomYomColor = keyof typeof colors;
