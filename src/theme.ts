import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Material Design 3 tokens, light scheme. Direction "Libreta de campo": a surveyor's notebook where
 * each entry is stamped with place and time. Seed: map green #1D6B4F; tertiary amber marks pending
 * work. Every text/background pair meets WCAG AA; __tests__/a11y.test.tsx checks the ratios.
 */
export const md3 = {
  primary: '#1D6B4F',
  onPrimary: '#FFFFFF',
  primaryContainer: '#B3EFD0',
  onPrimaryContainer: '#002115',
  secondary: '#4D6357',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#CFE9D9',
  onSecondaryContainer: '#0A1F15',
  tertiary: '#8A5A00',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#FFDDB3',
  onTertiaryContainer: '#2B1700',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  background: '#F3F6F4',
  onBackground: '#171D1A',
  surface: '#F3F6F4',
  onSurface: '#171D1A',
  surfaceVariant: '#DCE5DE',
  onSurfaceVariant: '#46524C',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#EDF1EE',
  surfaceContainer: '#E7ECE8',
  surfaceContainerHigh: '#E1E7E3',
  outline: '#6F7A73',
  outlineVariant: '#C3CDC7',
  scrim: '#000000',
} as const;

/**
 * Atkinson Hyperlegible (Braille Institute, designed for low vision). One family per weight:
 * Android ignores fontWeight on custom fonts, so each style names its exact face. Until the fonts
 * load (or if they fail) React Native falls back to the system font.
 */
export const fonts = {
  regular: 'AtkinsonHyperlegibleNext_400Regular',
  medium: 'AtkinsonHyperlegibleNext_500Medium',
  semiBold: 'AtkinsonHyperlegibleNext_600SemiBold',
  bold: 'AtkinsonHyperlegibleNext_700Bold',
  mono: 'AtkinsonHyperlegibleMono_400Regular',
  monoMedium: 'AtkinsonHyperlegibleMono_500Medium',
} as const;

/** MD3 type scale. Sizes scale with the OS font setting (allowFontScaling is on by default). */
export const typography = {
  headlineSmall: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32 },
  titleLarge: { fontFamily: fonts.semiBold, fontSize: 22, lineHeight: 28 },
  titleMedium: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 24, letterSpacing: 0.15 },
  titleSmall: { fontFamily: fonts.semiBold, fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  bodyLarge: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, letterSpacing: 0.3 },
  bodyMedium: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, letterSpacing: 0.2 },
  bodySmall: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, letterSpacing: 0.3 },
  labelLarge: { fontFamily: fonts.semiBold, fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  labelMedium: { fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.5 },
  /** Signature "stamp": place, accuracy and time of an entry, in the mono face. */
  stamp: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 18, letterSpacing: 0.2 },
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

/** MD3 outlined card: the notebook's entries sit on paper-white with a hairline edge, no shadow. */
export const outlinedCard = {
  backgroundColor: md3.surfaceContainerLowest,
  borderWidth: 1,
  borderColor: md3.outlineVariant,
  borderRadius: shape.medium,
} satisfies ViewStyle;
