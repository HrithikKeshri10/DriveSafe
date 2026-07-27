import { useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';

import { Screen, ScreenHeader } from '@/components/screen';
import { ScoreRing } from '@/components/score-ring';
import { Card, PrimaryButton, SectionLabel, StatTile } from '@/components/ui';
import { EVENT_TYPES, EVENTS } from '@/engine/events';
import { fmtClock, fmtDuration } from '@/engine/format';
import { countsByType, deltaLine, feedbackFor, rating } from '@/engine/scoring';
import { useDriveMeta } from '@/store/drive-store';
import { useTheme, useThemedStyles } from '@/theme-context';
import { F, R, S, scoreColorFor, t, ThemeColors } from '@/theme';

export default function SummaryScreen() {
  const router = useRouter();
  const { lastSession, sessions } = useDriveMeta();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const goHome = () => router.replace('/');

  if (!lastSession) {
    return (
      <Screen>
        <ScreenHeader title="DRIVE SUMMARY" />
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No drive recorded</Text>
          <Text style={styles.emptyBody}>Start a drive to see its summary here.</Text>
        </View>
        <PrimaryButton label="Done" onPress={goHome} />
      </Screen>
    );
  }

  const color = scoreColorFor(colors, lastSession.score);
  const counts = countsByType(lastSession.events);
  const maxCount = Math.max(1, ...Object.values(counts));
  const breakdown = EVENT_TYPES.filter((t) => counts[t]).map((t) => ({
    type: t,
    label: EVENTS[t].label,
    color: EVENTS[t].color,
    count: counts[t]!,
    penalty: counts[t]! * EVENTS[t].penalty,
    pct: `${Math.round((counts[t]! / maxCount) * 100)}%` as const,
  }));
  const feedback = feedbackFor(lastSession);

  return (
    <Screen>
      <ScreenHeader title="DRIVE SUMMARY" />

      <View style={styles.ringBlock}>
        <ScoreRing score={lastSession.score} color={color} />
        <Text style={[styles.ratingLabel, { color }]}>{rating(lastSession.score)}</Text>
        <Text style={styles.delta}>{deltaLine(lastSession, sessions)}</Text>
      </View>

      <View style={styles.grid}>
        <StatTile label="DURATION" value={fmtDuration(lastSession.durMs)} />
        <StatTile label="EVENTS" value={lastSession.events.length} />
        <StatTile
          label="PENALTY"
          value={`−${100 - lastSession.score}`}
          valueColor={colors.danger}
        />
      </View>

      {breakdown.length > 0 && (
        <Card style={styles.stack}>
          <SectionLabel>EVENT BREAKDOWN</SectionLabel>
          {breakdown.map((b) => (
            <View key={b.type} style={styles.breakdownRow}>
              <View style={styles.breakdownHead}>
                <Text style={styles.breakdownLabel}>{b.label}</Text>
                <Text style={styles.breakdownCount}>×{b.count}</Text>
                <Text style={[styles.breakdownPenalty, { color: b.color }]}>−{b.penalty}</Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: b.pct, backgroundColor: b.color }]} />
              </View>
            </View>
          ))}

          <View style={styles.timelineBlock}>
            <SectionLabel style={styles.timelineLabel}>TIMELINE</SectionLabel>
            <View style={styles.timeline}>
              <View style={styles.timelineRule} />
              {lastSession.events.map((e, i) => (
                <View
                  key={`${e.type}-${e.at}-${i}`}
                  style={[
                    styles.marker,
                    {
                      left: `${Math.min(99, Math.max(1, (e.at / Math.max(1, lastSession.durMs)) * 100))}%`,
                      backgroundColor: e.color,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.timelineAxis}>
              <Text style={styles.timelineTime}>00:00</Text>
              <Text style={styles.timelineTime}>{fmtClock(lastSession.durMs)}</Text>
            </View>
          </View>
        </Card>
      )}

      <Card style={styles.stack}>
        <SectionLabel color={colors.accent}>COACHING</SectionLabel>
        {feedback.map((line) => (
          <Text key={line} style={styles.coaching}>
            {line}
          </Text>
        ))}
      </Card>

      <View style={styles.grow} />
      <PrimaryButton label="Done" onPress={goHome} style={styles.done} />
    </Screen>
  );
}

const makeStyles = (c: ThemeColors) => ({
  grow: { flex: 1 },
  stack: { gap: S.md },
  ringBlock: { alignItems: 'center' as const, gap: S.xs, paddingVertical: S.sm },
  ratingLabel: { ...t(19, 24, { family: F.semibold }), marginTop: S.xs },
  delta: t(12, 16, { color: c.muted }),
  grid: { flexDirection: 'row' as const, gap: S.sm },

  breakdownRow: { gap: 6 },
  breakdownHead: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: S.sm,
  },
  breakdownLabel: { flex: 1, ...t(13, 17, { family: F.medium, color: c.ink }) },
  breakdownCount: t(11, 14, { family: F.mono, color: c.muted }),
  breakdownPenalty: t(11, 14, { family: F.mono }),
  barTrack: {
    height: 5,
    borderRadius: R.pill,
    backgroundColor: c.wash,
    overflow: 'hidden' as const,
  },
  barFill: { height: 5, borderRadius: R.pill },

  timelineBlock: { marginTop: S.xs },
  timelineLabel: { marginBottom: S.md },
  timeline: { height: 22, justifyContent: 'center' as const },
  timelineRule: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: 10,
    height: 2,
    backgroundColor: c.timelineRule,
  },
  marker: {
    position: 'absolute' as const,
    top: 6,
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: c.markerBorder,
  },
  timelineAxis: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    marginTop: S.xs,
  },
  timelineTime: t(10, 13, { family: F.mono, color: c.faint }),

  coaching: t(13, 20, { color: c.body }),
  done: {},

  empty: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: S.sm,
  },
  emptyTitle: t(15, 20, { family: F.semibold, color: c.muted }),
  emptyBody: t(13, 17, { color: c.faint }),
});
