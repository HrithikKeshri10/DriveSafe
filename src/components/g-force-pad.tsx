import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/theme-context';
import { F } from '@/theme';

const SIZE = 140;
const PUCK = 14;

/**
 * Live g-force target. Braking pushes the puck up toward BRAKE, accelerating pushes
 * it down; lateral force moves it sideways.
 */
export function GForcePad({ x, y }: { x: number; y: number }) {
  const { colors } = useTheme();
  const puck = useAnimatedStyle(
    () => ({
      transform: [
        { translateX: withTiming(x, { duration: 180 }) },
        { translateY: withTiming(y, { duration: 180 }) },
      ],
    }),
    [x, y]
  );

  return (
    <View style={styles.wrap}>
      <Text style={[styles.axisLabel, styles.axisTop, { color: colors.faint }]}>BRAKE</Text>
      <View style={[styles.pad, { borderColor: colors.hairline }]}>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="ds-pad" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.07} />
              <Stop offset="0.72" stopColor={colors.accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 1} fill="url(#ds-pad)" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={SIZE / 2 - 23}
            fill="none"
            stroke={colors.padDash}
            strokeWidth={1}
            strokeDasharray="3 4"
          />
        </Svg>
        <View style={[styles.crosshairV, { backgroundColor: colors.crosshair }]} />
        <View style={[styles.crosshairH, { backgroundColor: colors.crosshair }]} />
        <Animated.View
          style={[styles.puck, { backgroundColor: colors.accent, shadowColor: colors.accent }, puck]}
        />
      </View>
      <Text style={[styles.axisLabel, styles.axisBottom, { color: colors.faint }]}>ACCEL</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, justifyContent: 'center' },
  pad: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crosshairV: { position: 'absolute', top: 6, bottom: 6, width: 1 },
  crosshairH: { position: 'absolute', left: 6, right: 6, height: 1 },
  puck: {
    position: 'absolute',
    width: PUCK,
    height: PUCK,
    borderRadius: PUCK / 2,
    shadowOpacity: 0.45,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  axisLabel: { fontFamily: F.mono, fontSize: 8.5, letterSpacing: 1, textAlign: 'center' },
  axisTop: { marginBottom: 6 },
  axisBottom: { marginTop: 6 },
});
