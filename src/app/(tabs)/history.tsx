import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Screen, ScreenHeader } from '@/components/screen';
import { StatTile } from '@/components/ui';
import { fmtDate, fmtDuration } from '@/engine/format';
import { rating } from '@/engine/scoring';
import { driveStore, useDriveMeta } from '@/store/drive-store';
import { useTheme, useThemedStyles } from '@/theme-context';
import { cardStyle, F, R, S, scoreColorFor, t, ThemeColors } from '@/theme';

export default function HistoryScreen() {
  const { sessions } = useDriveMeta();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  if (!sessions.length) {
    return (
      <Screen>
        <ScreenHeader title="DRIVE HISTORY" />
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No drives yet</Text>
          <Text style={styles.emptyBody}>Finish a drive to see it here.</Text>
        </View>
      </Screen>
    );
  }

  const scores = sessions.map((s) => s.score);
  const average = Math.round(scores.reduce((p, c) => p + c, 0) / scores.length);

  return (
    <Screen>
      <ScreenHeader title="DRIVE HISTORY" />

      <View style={styles.grid}>
        <StatTile label="DRIVES" value={sessions.length} valueSize={20} />
        <StatTile
          label="AVERAGE"
          value={average}
          valueSize={20}
          valueColor={scoreColorFor(colors, average)}
        />
        <StatTile
          label="BEST"
          value={Math.max(...scores)}
          valueSize={20}
          valueColor={colors.accent}
        />
      </View>

      <View style={styles.rows}>
        {sessions.map((session, i) => {
          // Sessions are newest-first, so the next entry is the previous drive.
          const previous = sessions[i + 1];
          const delta = previous ? session.score - previous.score : 0;
          return (
            <View key={session.id} style={styles.row}>
              <Text style={[styles.rowScore, { color: scoreColorFor(colors, session.score) }]}>
                {session.score}
              </Text>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {rating(session.score)}
                  <Text style={styles.rowTitleDim}> · {fmtDuration(session.durMs)}</Text>
                </Text>
                <Text style={styles.rowMeta} numberOfLines={1}>
                  {fmtDate(session.date)} · {session.events.length} events
                  {session.sim ? ' · sim' : ''}
                </Text>
              </View>
              <Text
                style={[
                  styles.rowDelta,
                  {
                    color: !previous
                      ? colors.faint
                      : delta >= 0
                        ? colors.accent
                        : colors.danger,
                  },
                ]}>
                {previous ? (delta >= 0 ? `+${delta}` : String(delta)) : '—'}
              </Text>
            </View>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => void driveStore.clearHistory()}
        style={styles.clear}>
        <Text style={styles.clearLabel}>Clear history</Text>
      </Pressable>
    </Screen>
  );
}

const makeStyles = (c: ThemeColors) => ({
  grid: { flexDirection: 'row' as const, gap: S.sm },
  rows: { gap: S.sm },
  row: {
    ...cardStyle(c),
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: S.lg,
    borderRadius: R.sm,
    paddingVertical: S.lg,
    paddingHorizontal: S.lg,
  },
  rowScore: { ...t(22, 26, { family: F.bold }), minWidth: 42 },
  rowBody: { flex: 1 },
  rowTitle: t(14, 19, { family: F.semibold, color: c.ink }),
  rowTitleDim: { fontFamily: F.regular, color: c.muted },
  rowMeta: { ...t(12, 16, { color: c.muted }), marginTop: 2 },
  rowDelta: t(12, 16, { family: F.mono }),
  clear: {
    alignSelf: 'center' as const,
    minHeight: 44,
    justifyContent: 'center' as const,
    paddingHorizontal: S.xl,
  },
  clearLabel: t(13, 17, { family: F.medium, color: c.faint }),
  empty: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: S.sm,
    paddingVertical: 40,
  },
  emptyTitle: t(15, 20, { family: F.semibold, color: c.muted }),
  emptyBody: t(13, 17, { color: c.faint }),
});
