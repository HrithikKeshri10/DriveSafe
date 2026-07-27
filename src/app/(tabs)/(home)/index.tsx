import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';

import { Screen, ScreenHeader } from '@/components/screen';
import { Card, Dot, PrimaryButton, SectionLabel, Toggle } from '@/components/ui';
import { fmtDate } from '@/engine/format';
import { rating } from '@/engine/scoring';
import { driveStore, SensorCaps, useDriveMeta } from '@/store/drive-store';
import { useTheme, useThemedStyles } from '@/theme-context';
import { F, R, S, scoreColorFor, t, ThemeColors } from '@/theme';

function sensorRows(caps: SensorCaps) {
  return [
    { name: 'Accelerometer', ok: caps.accelerometer, optional: false },
    { name: 'Gyroscope', ok: caps.gyroscope, optional: false },
    { name: 'Device Motion', ok: caps.deviceMotion, optional: false },
    { name: 'Magnetometer (optional)', ok: caps.magnetometer, optional: true },
  ];
}

export default function HomeScreen() {
  const router = useRouter();
  const { simMode, caps, lastSession } = useDriveMeta();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const onStart = async () => {
    await driveStore.startDrive();
    router.push('/drive');
  };

  return (
    <Screen>
      <ScreenHeader
        title="DRIVESENSE"
        accessory={
          <Text style={styles.badge} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {simMode ? 'SIM MODE' : 'SENSOR MODE'}
          </Text>
        }
      />

      <LinearGradient
        colors={[colors.heroTop, colors.heroMid, colors.heroBottom]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={styles.hero}>
        <View style={styles.heroRing} pointerEvents="none" />
        <SectionLabel color={colors.onHeroFaint} style={styles.heroKicker}>
          TELEMATICS SAFETY SCORE
        </SectionLabel>
        <Text style={styles.heroTitle}>Drive. Your phone keeps score.</Text>
        <Text style={styles.heroBody}>
          Motion sensors catch harsh braking, sharp turns and phone handling in real time — every
          trip becomes a safety score.
        </Text>
      </LinearGradient>

      <Card style={styles.stack}>
        <SectionLabel>SENSORS</SectionLabel>
        {sensorRows(caps).map((s) => {
          const color = s.ok ? colors.accent : s.optional ? colors.faint : colors.danger;
          return (
            <View key={s.name} style={styles.sensorRow}>
              <Dot color={color} size={7} />
              <Text style={styles.sensorName}>{s.name}</Text>
              <Text style={[styles.sensorStatus, { color }]}>
                {s.ok ? 'READY' : 'UNAVAILABLE'}
              </Text>
            </View>
          );
        })}
      </Card>

      <Card style={styles.rowCard}>
        <View style={styles.grow}>
          <Text style={styles.rowTitle}>Simulation mode</Text>
          <Text style={styles.rowSub}>Demo event detection without driving</Text>
        </View>
        <Toggle
          label="Toggle simulation mode"
          value={simMode}
          onChange={(next) => driveStore.setSimMode(next)}
        />
      </Card>

      {lastSession && (
        <Card style={styles.rowCard}>
          <Text style={[styles.lastScore, { color: scoreColorFor(colors, lastSession.score) }]}>
            {lastSession.score}
          </Text>
          <View style={styles.grow}>
            <Text style={styles.rowTitle}>Last drive · {rating(lastSession.score)}</Text>
            <Text style={styles.rowSub}>{fmtDate(lastSession.date)}</Text>
          </View>
        </Card>
      )}

      <View style={styles.grow} />
      <PrimaryButton label="Start Drive" onPress={onStart} />
    </Screen>
  );
}

const makeStyles = (c: ThemeColors) => ({
  badge: {
    ...t(10, 13, { family: F.mono, letterSpacing: 0.8, color: c.muted }),
    borderWidth: 1,
    borderColor: c.hairline,
    borderRadius: R.pill,
    paddingVertical: 6,
    paddingHorizontal: S.md,
    overflow: 'hidden' as const,
  },
  hero: {
    borderRadius: R.lg,
    padding: S.xl,
    overflow: 'hidden' as const,
    shadowColor: c.heroShadow,
    shadowOpacity: 0.4,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  heroRing: {
    position: 'absolute' as const,
    right: -40,
    top: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 32,
    borderColor: 'rgba(255,255,255,.07)',
  },
  heroKicker: { fontFamily: F.bold },
  heroTitle: {
    ...t(30, 34, { family: F.semibold, letterSpacing: -0.5, color: c.onHero }),
    marginTop: S.md,
  },
  heroBody: { ...t(14, 21, { color: c.onHeroDim }), marginTop: S.md },
  stack: { gap: S.md },
  sensorRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.md },
  sensorName: { flex: 1, ...t(14, 19, { color: c.ink }) },
  sensorStatus: t(11, 14, { family: F.mono }),
  rowCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: S.lg,
    paddingVertical: S.lg,
  },
  grow: { flex: 1 },
  rowTitle: t(14, 19, { family: F.semibold, color: c.ink }),
  rowSub: { ...t(12, 16, { color: c.muted }), marginTop: 2 },
  lastScore: t(30, 34, { family: F.bold }),
});
