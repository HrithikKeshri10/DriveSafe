import { Platform, TextStyle, ViewStyle } from 'react-native';

/**
 * Every color the app draws with. DriveSense is dark-only: a warm near-black rather
 * than a neutral gray, so the terracotta identity carries.
 */
export type ThemeColors = {
  screen: string;
  card: string;
  cardBorder: string;
  hairline: string;
  wash: string;
  /** Sits above `card` — the selected segment, and anything that must read as lifted. */
  raised: string;
  codeBg: string;

  ink: string;
  body: string;
  muted: string;
  faint: string;

  accent: string;
  accentBorder: string;
  onAccent: string;

  heroTop: string;
  heroMid: string;
  heroBottom: string;
  heroShadow: string;
  onHero: string;
  onHeroDim: string;
  onHeroFaint: string;

  night: string;
  nightDeep: string;
  onNight: string;
  onNightDim: string;
  onNightFaint: string;

  tabBar: string;
  tabBarBorder: string;
  /** The bar sits darker than the screen, so inactive labels don't follow `faint`. */
  tabInactive: string;

  rec: string;
  ok: string;

  warn: string;
  warnBg: string;
  warnBorder: string;
  warnButtonBg: string;
  warnInk: string;

  danger: string;
  dangerBg: string;
  dangerBorder: string;
  dangerInk: string;

  /** High-contrast neutral button (End Drive) — inverts against the screen. */
  neutralBg: string;
  neutralFg: string;

  ringTrack: string;
  timelineRule: string;
  markerBorder: string;
  crosshair: string;
  padDash: string;
  chartLat: string;
  chartThreshold: string;

  /** Rating bands, worst → best. */
  scores: readonly [string, string, string, string, string];

  /** Opacity of the accent bloom behind each screen. */
  bloomOpacity: number;
  cardShadowOpacity: number;
};

export const colors: ThemeColors = {
  screen: '#141210',
  card: '#1E1B17',
  cardBorder: 'rgba(245,240,230,.09)',
  hairline: 'rgba(245,240,230,.16)',
  wash: 'rgba(245,240,230,.07)',
  raised: '#2E2A23',
  codeBg: 'rgba(245,240,230,.05)',

  ink: '#F5F0E6',
  body: '#D3CCBE',
  muted: '#9C9484',
  faint: '#726B5E',

  accent: '#DD7550',
  accentBorder: 'rgba(221,117,80,.35)',
  onAccent: '#1A0F09',

  heroTop: '#B4573A',
  heroMid: '#8E3A22',
  heroBottom: '#712915',
  heroShadow: '#000000',
  onHero: '#FFF7F1',
  onHeroDim: 'rgba(253,243,236,.82)',
  onHeroFaint: 'rgba(253,243,236,.72)',

  // The recording card lifts and warms rather than darkening — on a dark screen it
  // would otherwise flatten into every other card.
  night: '#3E2E22',
  nightDeep: '#261A12',
  onNight: '#F5F0E8',
  onNightDim: 'rgba(245,240,232,.5)',
  onNightFaint: 'rgba(245,240,232,.45)',

  tabBar: 'rgba(24,21,17,.96)',
  tabBarBorder: 'rgba(245,240,230,.1)',
  tabInactive: '#9C9484',

  rec: '#FF6B4A',
  ok: '#3FBE79',

  warn: '#ffd166',
  warnBg: 'rgba(255,209,102,.1)',
  warnBorder: 'rgba(255,209,102,.32)',
  warnButtonBg: 'rgba(255,209,102,.18)',
  warnInk: '#E8C173',

  danger: '#ff8a78',
  dangerBg: 'rgba(255,122,102,.1)',
  dangerBorder: 'rgba(255,122,102,.32)',
  dangerInk: '#FF9E8E',

  neutralBg: '#EFE8DC',
  neutralFg: '#17150F',

  ringTrack: 'rgba(245,240,230,.1)',
  timelineRule: 'rgba(245,240,230,.12)',
  markerBorder: '#1E1B17',
  crosshair: 'rgba(245,240,230,.1)',
  padDash: 'rgba(245,240,230,.12)',
  // Yellow rather than orange: the accent is already a light terracotta, so the two
  // chart traces need the hue separation to stay tellable apart.
  chartLat: '#FFC66B',
  chartThreshold: 'rgba(255,138,120,.4)',

  scores: ['#F2564F', '#F0842F', '#EDB534', '#7CC646', '#3FBE79'],

  bloomOpacity: 0.2,
  cardShadowOpacity: 0.5,
};

export const F = {
  regular: 'SpaceGrotesk_400Regular',
  medium: 'SpaceGrotesk_500Medium',
  semibold: 'SpaceGrotesk_600SemiBold',
  bold: 'SpaceGrotesk_700Bold',
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

/** Spacing scale. Everything vertical and horizontal snaps to these. */
export const S = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

/** Corner radii. Four steps, not the eleven the comp drifted into. */
export const R = {
  sm: 12,
  md: 16,
  lg: 20,
  pill: 999,
} as const;

type TypeOptions = {
  family?: string;
  weight?: string;
  letterSpacing?: number;
  color?: string;
};

/**
 * Builds a text style with an explicit line height and Android's extra font padding
 * switched off. Space Grotesk sits high in its em box, so leaving `includeFontPadding`
 * on pushes text visibly off-centre inside rows and buttons on Android.
 */
export function t(size: number, lineHeight: number, options: TypeOptions = {}): TextStyle {
  return {
    fontFamily: options.family ?? options.weight ?? F.regular,
    fontSize: size,
    lineHeight,
    includeFontPadding: false,
    ...(options.letterSpacing != null ? { letterSpacing: options.letterSpacing } : null),
    ...(options.color ? { color: options.color } : null),
  };
}

/** Screen title — the same treatment on every screen. */
export function titleType(color: string): TextStyle {
  return t(16, 20, { family: F.bold, letterSpacing: 2.2, color });
}

/** Small caps heading used inside cards. */
export function cardLabelType(color: string): TextStyle {
  return t(11, 14, { family: F.semibold, letterSpacing: 1.7, color });
}

export function cardShadow(c: ThemeColors): ViewStyle {
  return {
    shadowColor: '#000000',
    shadowOpacity: c.cardShadowOpacity,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  };
}

export function cardStyle(c: ThemeColors): ViewStyle {
  return {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.cardBorder,
    borderRadius: 16,
    ...cardShadow(c),
  };
}

/** Rating band color for a 0–100 score. */
export function scoreColorFor(c: ThemeColors, score: number): string {
  const i = score >= 90 ? 4 : score >= 75 ? 3 : score >= 60 ? 2 : score >= 40 ? 1 : 0;
  return c.scores[i];
}

export type { TextStyle, ViewStyle };
