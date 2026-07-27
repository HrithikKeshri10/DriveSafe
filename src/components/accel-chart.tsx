import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';

import { ChartPoint } from '@/engine/detector';
import { Thresholds } from '@/engine/events';
import { useTheme } from '@/theme-context';

const HEIGHT = 65;
const MID = HEIGHT / 2;
/** px per m/s² — puts the ±10 m/s² band comfortably inside the strip. */
const SCALE = 3;

function toPoints(data: ChartPoint[], key: 'lon' | 'lat', width: number): string {
  if (data.length < 2) return '';
  const step = width / (data.length - 1);
  return data
    .map((p, i) => {
      const y = Math.max(3, Math.min(HEIGHT - 3, MID - p[key] * SCALE));
      return `${(i * step).toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Rolling trace of smoothed longitudinal and lateral acceleration. */
export function AccelChart({
  data,
  thresholds,
}: {
  data: ChartPoint[];
  thresholds: Thresholds;
}) {
  const [width, setWidth] = useState(0);
  const { colors } = useTheme();
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          <Line x1={0} y1={MID} x2={width} y2={MID} stroke={colors.hairline} strokeWidth={1} />
          {/* Braking plots below the axis, acceleration above — mirrors the sign of aᵧ. */}
          {[thresholds.brake, -thresholds.accel].map((v) => (
            <Line
              key={v}
              x1={0}
              y1={MID + v * SCALE}
              x2={width}
              y2={MID + v * SCALE}
              stroke={colors.chartThreshold}
              strokeWidth={1}
              strokeDasharray="4 5"
            />
          ))}
          <Polyline
            points={toPoints(data, 'lat', width)}
            fill="none"
            stroke={colors.chartLat}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Polyline
            points={toPoints(data, 'lon', width)}
            fill="none"
            stroke={colors.accent}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: HEIGHT, width: '100%' },
});
