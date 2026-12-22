import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Material Design 3 tokens (light scheme, blue seed). Every text/background pair used by the
 * app meets WCAG AA; __tests__/a11y.test.tsx checks the ratios so a palette change can't regress it.
 */
export const md3 = {
  primary: '#1F5FBF',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D8E2FF',
  onPrimaryContainer: '#001A41',
  secondary: '#565E71',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#DAE2F9',
  onSecondaryContainer: '#131C2B',
  tertiary: '#0F766E',
  onTertiary: '#FFFFFF',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  background: '#F8F9FF',
  onBackground: '#191C20',
  surface: '#F8F9FF',
  onSurface: '#191C20',
  surfaceVariant: '#E0E2EC',
  onSurfaceVariant: '#44474E',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F2F3FA',
  surfaceContainer: '#ECEEF4',
  surfaceContainerHigh: '#E6E8EE',
  outline: '#74777F',
  outlineVariant: '#C4C6D0',
  scrim: '#000000',
} as const;

/** MD3 type scale. Sizes scale with the OS font setting (allowFontScaling is on by default). */
export const typography = {
  headlineSmall: { fontSize: 24, lineHeight: 32, fontWeight: '500' },
  titleLarge: { fontSize: 22, lineHeight: 28, fontWeight: '500' },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '600', letterSpacing: 0.15 },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '600', letterSpacing: 0.1 },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400', letterSpacing: 0.5 },
  bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: '400', letterSpacing: 0.25 },
  bodySmall: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0.4 },
  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '600', letterSpacing: 0.1 },
  labelMedium: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.5 },
} satisfies Record<string, TextStyle>;

/** MD3 shape scale (corner radii). */
export const shape = { extraSmall: 4, small: 8, medium: 12, large: 16, extraLarge: 28, full: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** Minimum touch target (48x48dp, MD3 / WCAG 2.5.8). */
export const TOUCH_TARGET = 48;

/** Max content width on wide viewports (Expo Web, tablets): keeps line length readable. */
export const MAX_CONTENT_WIDTH = 720;

/** Tonal elevation: MD3 conveys depth with surface tones; a soft shadow keeps it visible on iOS. */
export const elevation = {
  level0: { backgroundColor: md3.surface },
  level1: {
    backgroundColor: md3.surfaceContainerLow,
    shadowColor: md3.scrim,
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  level2: {
    backgroundColor: md3.surfaceContainer,
    shadowColor: md3.scrim,
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
} satisfies Record<string, ViewStyle>;
