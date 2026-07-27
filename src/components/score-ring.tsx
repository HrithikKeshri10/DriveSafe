import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme-context';
import { F } from '@/theme';

const SIZE = 180;
const RADIUS = 78;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** The drive-summary dial: score out of 100 drawn as an arc. */
export function ScoreRing({ score, color }: { score: number; color: string }) {
  const { colors } = useTheme();
  const filled = (CIRCUMFERENCE * Math.max(0, Math.min(100, score))) / 100;
  return (
    <View style={styles.wrap}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Circle
          cx={90}
          cy={90}
          r={RADIUS}
          fill="none"
          stroke={colors.ringTrack}
          strokeWidth={10}
        />
        <Circle
          cx={90}
          cy={90}
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${CIRCUMFERENCE}`}
          transform={`rotate(-90 90 90)`}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.score, { color }]}>{score}</Text>
        <Text style={[styles.outOf, { color: colors.muted }]}>/ 100</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  score: { fontFamily: F.bold, fontSize: 52, lineHeight: 60 },
  outOf: { fontFamily: F.mono, fontSize: 10, letterSpacing: 1.4 },
});
