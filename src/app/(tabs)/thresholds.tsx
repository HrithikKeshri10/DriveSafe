import React from 'react';
import { Text, View } from 'react-native';

import { Screen, ScreenHeader } from '@/components/screen';
import { Card, Dot, SectionLabel, Segmented, Stepper } from '@/components/ui';
import {
  EVENTS,
  SENSITIVITIES,
  sensitivityMultiplier,
  Thresholds,
  thresholdsFor,
} from '@/engine/events';
import { driveStore, useDriveMeta } from '@/store/drive-store';
import { useThemedStyles } from '@/theme-context';
import { cardStyle, F, R, S, t, ThemeColors } from '@/theme';

function rows(T: Thresholds) {
  return [
    {
      key: 'brake',
      name: 'Harsh Braking',
      color: EVENTS.brake.color,
      penalty: EVENTS.brake.penalty,
      signal: 'Filtered longitudinal acceleration (accelerometer Y, EMA-smoothed)',
      rule: `aᵧ < −${T.brake.toFixed(1)} m/s² sustained 250 ms · cooldown 4 s`,
    },
    {
      key: 'accel',
      name: 'Harsh Acceleration',
      color: EVENTS.accel.color,
      penalty: EVENTS.accel.penalty,
      signal: 'Filtered longitudinal acceleration (accelerometer Y)',
      rule: `aᵧ > +${T.accel.toFixed(1)} m/s² sustained 250 ms · cooldown 4 s`,
    },
    {
      key: 'turn',
      name: 'Sharp Turn',
      color: EVENTS.turn.color,
      penalty: EVENTS.turn.penalty,
      signal: 'Filtered lateral acceleration (accelerometer X)',
      rule: `|aₓ| > ${T.turn.toFixed(1)} m/s² sustained 300 ms · cooldown 4 s`,
    },
    {
      key: 'steer',
      name: 'Aggressive Steering',
      color: EVENTS.steer.color,
      penalty: EVENTS.steer.penalty,
      signal: 'Gyroscope yaw rate — two opposite-direction spikes (swerve)',
      rule: `|yaw| > ${T.steer.toFixed(0)} °/s twice, opposite signs, within 1.5 s · cooldown 5 s`,
    },
    {
      key: 'movement',
      name: 'Excessive Movement',
      color: EVENTS.movement.color,
      penalty: EVENTS.movement.penalty,
      signal: 'RMS deviation of total acceleration magnitude over a 1.2 s window',
      rule: `RMS > ${T.moveRMS.toFixed(1)} m/s² sustained 900 ms · cooldown 10 s`,
    },
    {
      key: 'handling',
      name: 'Phone Handling',
      color: EVENTS.handling.color,
      penalty: EVENTS.handling.penalty,
      signal:
        'Total gyroscope rotation magnitude √(α²+β²+γ²) — a mounted phone barely rotates',
      rule: `rotation > ${T.handRot.toFixed(0)} °/s sustained 700 ms · cooldown 8 s · suppresses other events`,
    },
  ];
}

const ASSUMPTIONS = [
  'The phone is mounted in portrait with its top pointing toward the front of the car, so accelerometer Y ≈ longitudinal (brake/accel) and X ≈ lateral (turns). Production telematics fuse orientation to rotate readings into the vehicle frame.',
  'Linear acceleration (gravity-excluded) is used when the platform provides it; otherwise gravity is estimated with a low-pass filter and subtracted.',
  'Real and simulated data run through the exact same detection pipeline — simulation only replaces the sensor source.',
  'GPS is intentionally not used, so speed context and route replay are out of scope for this prototype.',
];

export default function ThresholdsScreen() {
  const { settings, driving } = useDriveMeta();
  const styles = useThemedStyles(makeStyles);
  const T = thresholdsFor(settings.sensitivity);

  const battery = [
    'DeviceMotion supplies the fused, gravity-excluded stream that drives detection. The accelerometer, gyroscope and magnetometer are subscribed alongside it for the raw readouts, and the first two take over detection if DeviceMotion is missing.',
    `Every sensor runs at ${1000 / 50} Hz — fast enough to resolve a 250 ms brake without pinning the CPU.`,
    `Sensor callbacks never touch React state; UI re-renders are throttled to ${settings.uiUpdateHz} Hz.`,
    'Rolling buffers are capped (1.2 s stats window, 190-sample chart), so memory stays constant on long drives.',
    'All listeners and timers are removed when the drive ends or the screen unmounts.',
  ];

  return (
    <Screen>
      <ScreenHeader title="THRESHOLDS" />

      <Text style={styles.intro}>
        Every sensor sample runs through the same detection pipeline. An event fires when its
        signal exceeds the threshold for the required duration, then enters a cooldown so one
        maneuver isn&apos;t counted twice. Current sensitivity:{' '}
        <Text style={styles.introAccent}>
          {settings.sensitivity} (×{sensitivityMultiplier(settings.sensitivity)} thresholds)
        </Text>
        .
      </Text>

      <Card style={styles.stack}>
        <SectionLabel>SENSITIVITY</SectionLabel>
        <Segmented
          options={SENSITIVITIES}
          value={settings.sensitivity}
          onChange={(next) => driveStore.setSensitivity(next)}
        />
        <Text style={styles.hint}>
          {driving
            ? 'Takes effect on your next drive.'
            : 'Scales every threshold below — lenient needs a bigger jolt, strict trips sooner.'}
        </Text>
      </Card>

      <View style={styles.rows}>
        {rows(T).map((r) => (
          <View key={r.key} style={styles.ruleCard}>
            <View style={styles.ruleHead}>
              <Dot color={r.color} />
              <Text style={styles.ruleName}>{r.name}</Text>
              <Text style={[styles.rulePenalty, { color: r.color }]}>−{r.penalty} pts</Text>
            </View>
            <Text style={styles.ruleSignal}>{r.signal}</Text>
            <Text style={styles.ruleCode}>{r.rule}</Text>
          </View>
        ))}
      </View>

      <Card style={styles.stack}>
        <SectionLabel>SCORING</SectionLabel>
        <Text style={styles.body}>
          Every drive starts at 100. Each detected event deducts its penalty; the score floors at
          0. Rating bands: 90+ Excellent · 75–89 Good · 60–74 Fair · 40–59 Risky · below 40
          Dangerous.
        </Text>
      </Card>

      <Card style={styles.stack}>
        <SectionLabel>ASSUMPTIONS</SectionLabel>
        {ASSUMPTIONS.map((line) => (
          <View key={line} style={styles.bullet}>
            <Text style={styles.dash}>—</Text>
            <Text style={styles.bulletText}>{line}</Text>
          </View>
        ))}
      </Card>

      <Card style={styles.stack}>
        <SectionLabel>BATTERY &amp; PERFORMANCE</SectionLabel>
        {battery.map((line) => (
          <View key={line} style={styles.bullet}>
            <Text style={styles.dash}>—</Text>
            <Text style={styles.bulletText}>{line}</Text>
          </View>
        ))}
        <View style={styles.hzRow}>
          <View style={styles.hzCopy}>
            <Text style={styles.hzTitle}>UI refresh rate</Text>
            <Text style={styles.hzSub}>Sensors keep sampling at 20 Hz regardless</Text>
          </View>
          <Stepper
            value={settings.uiUpdateHz}
            suffix="Hz"
            min={2}
            max={10}
            onChange={(next) => driveStore.setUiUpdateHz(next)}
          />
        </View>
      </Card>
    </Screen>
  );
}

const makeStyles = (c: ThemeColors) => ({
  intro: t(13, 20, { color: c.muted }),
  introAccent: { color: c.accent, fontFamily: F.semibold },
  stack: { gap: S.md },
  hint: t(12, 18, { color: c.faint }),
  rows: { gap: S.sm },
  ruleCard: {
    ...cardStyle(c),
    borderRadius: R.sm,
    paddingVertical: S.lg,
    paddingHorizontal: S.lg,
    gap: S.sm,
  },
  ruleHead: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.md },
  ruleName: { flex: 1, ...t(14, 19, { family: F.semibold, color: c.ink }) },
  rulePenalty: t(12, 16, { family: F.mono }),
  ruleSignal: t(12, 18, { color: c.muted }),
  ruleCode: {
    ...t(12, 18, { family: F.mono, color: c.body }),
    backgroundColor: c.codeBg,
    borderRadius: S.sm,
    paddingVertical: S.sm,
    paddingHorizontal: S.md,
    overflow: 'hidden' as const,
  },
  body: t(13, 20, { color: c.body }),
  bullet: { flexDirection: 'row' as const, gap: S.sm },
  dash: t(13, 19, { color: c.accent }),
  bulletText: { flex: 1, ...t(13, 19, { color: c.muted }) },
  hzRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: S.md,
    marginTop: S.xs,
    paddingTop: S.lg,
    borderTopWidth: 1,
    borderTopColor: c.cardBorder,
  },
  hzCopy: { flex: 1 },
  hzTitle: t(14, 19, { family: F.semibold, color: c.ink }),
  hzSub: { ...t(12, 16, { color: c.muted }), marginTop: 2 },
});
