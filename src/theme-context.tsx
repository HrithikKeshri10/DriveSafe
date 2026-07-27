import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { colors, ThemeColors } from '@/theme';

/**
 * DriveSense is dark-only. These hooks stay so screens can keep declaring styles
 * against a named palette rather than importing raw colours everywhere.
 */
export function useTheme(): { colors: ThemeColors } {
  return { colors };
}

/** Builds a StyleSheet from the palette, memoized on the factory. */
export function useThemedStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (c: ThemeColors) => T
): T {
  return useMemo(() => StyleSheet.create(factory(colors)), [factory]);
}
