import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccelChart } from '@/components/accel-chart';
import { GForcePad } from '@/components/g-force-pad';
import { Screen } from '@/components/screen';
import { Card, Dot, PrimaryButton, SectionLabel, StatTile } from '@/components/ui';
import { EVENT_TYPES, EVENTS, thresholdsFor } from '@/engine/events';
import { fmtClock, signed } from '@/engine/format';
import { rating } from '@/engine/scoring';
import { driveStore, FEED_LENGTH, useDriveMeta, useLiveTelemetry } from '@/store/drive-store';
import { useTheme, useThemedStyles } from '@/theme-context';
import { cardStyle, F, R, S, scoreColorFor, t, ThemeColors } from '@/theme';

function RecordingDot({ color }: { color: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.25, { duration: 600 }), -1, true);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        {
          width: 9,
          height: 9,
          borderRadius: 4.5,
          backgroundColor: color,
          shadowColor: color,
          shadowOpacity: 0.7,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 0 },
        },
        style,
      ]}
    />
  );
}

export default function DriveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { simMode, noData, motionDenied, autoDemo, settings } = useDriveMeta();
  const { elapsed, score, events, sample, raw, gx, gy, gMag, chart } = useLiveTelemetry();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  // Safety net: if this screen goes away without End Drive (e.g. Android back),
  // still detach the sensors and timers.
  useEffect(() => () => driveStore.abandonDrive(), []);

  const onEnd = () => {
    driveStore.endDrive();
    router.replace('/summary');
  };

  const color = scoreColorFor(colors, score);
  const feed = events.slice(-FEED_LENGTH).reverse();
  // Simulation replaces the sensor source, so the individual sensors aren't subscribed.
  const offLabel = simMode ? ' · not subscribed in simulation' : '';

  return (
    <Screen bottomInset={insets.bottom} contentStyle={styles.content}>
      <LinearGradient
        colors={[colors.night, colors.nightDeep]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={styles.recCard}>
        <View style={styles.recTop}>
          <RecordingDot color={colors.rec} />
          <SectionLabel color={colors.onNightDim}>
            RECORDING DRIVE
          </SectionLabel>
          <View style={styles.grow} />
          <Text style={styles.elapsed}>{elapsed}</Text>
        </View>
        <View style={styles.recBottom}>
          <Text style={[styles.bigScore, { color }]}>{score}</Text>
          <View style={styles.recMeta}>
            <SectionLabel color={colors.onNightFaint}>
              LIVE SCORE
            </SectionLabel>
            <Text style={[styles.liveRating, { color }]}>{rating(score)}</Text>
          </View>
          <View style={styles.grow} />
          <View style={[styles.recMeta, styles.alignEnd]}>
            <SectionLabel color={colors.onNightFaint}>
              EVENTS
            </SectionLabel>
            <Text style={styles.eventCount}>{events.length}</Text>
          </View>
        </View>
      </LinearGradient>

      {noData && (
        <View style={styles.warnBox}>
          <Text style={styles.warnText}>
            {motionDenied
              ? 'No motion data received. Motion access is off — turn on Motion & Fitness for this app in Settings, or switch to Simulation.'
              : 'No motion data received — this device may not expose sensors.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => driveStore.switchToSimulation()}
            style={styles.warnButton}>
            <Text style={styles.warnButtonLabel}>Switch to Simulation</Text>
          </Pressable>
        </View>
      )}

      <Card style={styles.padCard}>
        <GForcePad x={gx} y={gy} />
        <View style={styles.padReadouts}>
          <View>
            <Text style={styles.microLabel}>G-FORCE</Text>
            <Text style={styles.gValue}>{gMag}</Text>
          </View>
          <View>
            <Text style={styles.microLabel}>SENSORS</Text>
            <Text style={styles.sensorsValue}>Live · {simMode ? '25 Hz' : '20 Hz'}</Text>
          </View>
        </View>
      </Card>

      <Card style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <SectionLabel>ACCELERATION</SectionLabel>
          <View style={styles.grow} />
          <View style={styles.legendItem}>
            <View style={[styles.legendDash, { backgroundColor: colors.accent }]} />
            <Text style={[styles.legendLabel, { color: colors.accent }]}>LON</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDash, { backgroundColor: colors.chartLat }]} />
            <Text style={[styles.legendLabel, { color: colors.chartLat }]}>LAT</Text>
          </View>
        </View>
        <AccelChart data={chart} thresholds={thresholdsFor(settings.sensitivity)} />
      </Card>

      <Card style={styles.streamsCard}>
        <SectionLabel>SENSOR STREAMS</SectionLabel>

        <Text style={styles.streamLabel}>
          {simMode
            ? 'SIMULATED STREAM · linear m/s² · drives detection'
            : 'DEVICE MOTION · linear m/s² · fused, drives detection'}
        </Text>
        <View style={styles.grid}>
          <StatTile label="ACC X" value={signed(sample.ax, 2)} valueSize={14} />
          <StatTile label="ACC Y" value={signed(sample.ay, 2)} valueSize={14} />
          <StatTile label="ACC Z" value={signed(sample.az, 2)} valueSize={14} />
        </View>

        <Text style={styles.streamLabel}>ACCELEROMETER · g · includes gravity{offLabel}</Text>
        <View style={styles.grid}>
          <StatTile label="ACC X" value={signed(raw.accelerometer.x, 2)} valueSize={14} />
          <StatTile label="ACC Y" value={signed(raw.accelerometer.y, 2)} valueSize={14} />
          <StatTile label="ACC Z" value={signed(raw.accelerometer.z, 2)} valueSize={14} />
        </View>

        <Text style={styles.streamLabel}>GYROSCOPE · rad/s{offLabel}</Text>
        <View style={styles.grid}>
          <StatTile label="GYR X" value={signed(raw.gyroscope.x, 2)} valueSize={14} />
          <StatTile label="GYR Y" value={signed(raw.gyroscope.y, 2)} valueSize={14} />
          <StatTile label="GYR Z" value={signed(raw.gyroscope.z, 2)} valueSize={14} />
        </View>

        <Text style={styles.streamLabel}>
          MAGNETOMETER · µT{offLabel || (raw.magnetometer ? '' : ' · unavailable')}
        </Text>
        <View style={styles.grid}>
          <StatTile
            label="MAG X"
            value={raw.magnetometer ? signed(raw.magnetometer.x, 1) : '—'}
            valueSize={14}
          />
          <StatTile
            label="MAG Y"
            value={raw.magnetometer ? signed(raw.magnetometer.y, 1) : '—'}
            valueSize={14}
          />
          <StatTile
            label="MAG Z"
            value={raw.magnetometer ? signed(raw.magnetometer.z, 1) : '—'}
            valueSize={14}
          />
        </View>
      </Card>

      {simMode && (
        <Card style={styles.simCard}>
          <View style={styles.simHeader}>
            <SectionLabel color={colors.accent}>
              SIMULATE EVENT
            </SectionLabel>
            <View style={styles.grow} />
            <Pressable
              accessibilityRole="button"
              onPress={() => driveStore.toggleAutoDemo()}
              style={[styles.demoButton, autoDemo && styles.demoButtonOn]}>
              <Text style={[styles.demoLabel, autoDemo && styles.demoLabelOn]}>
                {autoDemo ? 'Stop auto demo' : 'Auto demo'}
              </Text>
            </Pressable>
          </View>
          <View style={styles.simGrid}>
            {EVENT_TYPES.map((type) => (
              <Pressable
                key={type}
                accessibilityRole="button"
                onPress={() => driveStore.injectEvent(type)}
                style={styles.simButton}>
                <Text style={styles.simButtonLabel}>{EVENTS[type].label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      )}

      <View style={styles.feed}>
        {feed.map((event, i) => (
          <View key={`${event.type}-${event.at}-${i}`} style={styles.feedRow}>
            <Dot color={event.color} />
            <Text style={styles.feedLabel} numberOfLines={1}>
              {event.label}
            </Text>
            <Text style={styles.feedTime}>{fmtClock(event.at)}</Text>
            <Text style={[styles.feedPenalty, { color: event.color }]}>−{event.penalty}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grow} />
      <PrimaryButton
        label="End Drive"
        onPress={onEnd}
        color={colors.neutralBg}
        textColor={colors.neutralFg}
        icon={<View style={styles.stopSquare} />}
      />
    </Screen>
  );
}

const makeStyles = (c: ThemeColors) => ({
  content: { gap: S.md },
  grow: { flex: 1 },
  alignEnd: { alignItems: 'flex-end' as const },

  recCard: {
    borderRadius: R.lg,
    padding: S.xl,
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  recTop: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.sm },
  elapsed: t(20, 24, { family: F.mono, letterSpacing: 0.8, color: c.onNight }),
  recBottom: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    gap: S.md,
    marginTop: S.lg,
  },
  bigScore: t(56, 56, { family: F.bold, letterSpacing: -1.7 }),
  recMeta: { paddingBottom: 6 },
  liveRating: { ...t(13, 17, { family: F.semibold }), marginTop: 2 },
  eventCount: { ...t(22, 26, { family: F.bold, color: c.onNight }), marginTop: 2 },

  warnBox: {
    borderWidth: 1,
    borderColor: c.warnBorder,
    backgroundColor: c.warnBg,
    borderRadius: R.sm,
    padding: S.lg,
    gap: S.md,
  },
  warnText: t(13, 19, { color: c.warnInk }),
  warnButton: {
    alignSelf: 'flex-start' as const,
    minHeight: 44,
    justifyContent: 'center' as const,
    paddingHorizontal: S.lg,
    borderRadius: R.sm,
    backgroundColor: c.warnButtonBg,
  },
  warnButtonLabel: t(13, 17, { family: F.semibold, color: c.warnInk }),

  padCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.xl },
  padReadouts: { flex: 1, gap: S.md },
  microLabel: t(10, 13, { family: F.mono, letterSpacing: 0.9, color: c.muted }),
  gValue: { ...t(24, 28, { family: F.mono, color: c.ink }), marginTop: 2 },
  sensorsValue: { ...t(15, 19, { family: F.mono, color: c.ok }), marginTop: 2 },

  chartCard: { gap: S.md, padding: S.lg },
  chartHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.md },
  legendItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    marginLeft: S.md,
  },
  legendDash: { width: 10, height: 2 },
  legendLabel: t(10, 13, { family: F.mono }),

  grid: { flexDirection: 'row' as const, gap: S.sm },
  streamsCard: { gap: S.sm, padding: S.lg },
  streamLabel: {
    ...t(10, 14, { family: F.mono, letterSpacing: 0.6, color: c.faint }),
    marginTop: S.xs,
  },

  simCard: { borderColor: c.accentBorder, gap: S.md, padding: S.lg },
  simHeader: { flexDirection: 'row' as const, alignItems: 'center' as const },
  demoButton: {
    minHeight: 40,
    justifyContent: 'center' as const,
    paddingHorizontal: S.md,
    borderRadius: R.sm,
    backgroundColor: c.wash,
  },
  demoButtonOn: { backgroundColor: c.accent },
  demoLabel: t(12, 16, { family: F.semibold, color: c.muted }),
  demoLabelOn: { color: c.onAccent },
  simGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: S.sm },
  simButton: {
    width: '31%' as const,
    flexGrow: 1,
    minHeight: 48,
    borderRadius: R.sm,
    backgroundColor: c.wash,
    borderWidth: 1,
    borderColor: c.hairline,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 6,
    paddingVertical: S.sm,
  },
  simButtonLabel: {
    ...t(12, 15, { family: F.semibold, color: c.ink }),
    textAlign: 'center' as const,
  },

  feed: { gap: S.sm },
  feedRow: {
    ...cardStyle(c),
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: S.md,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderRadius: R.sm,
  },
  feedLabel: { flex: 1, ...t(13, 17, { family: F.medium, color: c.ink }) },
  feedTime: t(12, 16, { family: F.mono, color: c.muted }),
  feedPenalty: t(12, 16, { family: F.mono }),

  stopSquare: { width: 8, height: 8, borderRadius: 2, backgroundColor: c.accent },
});
