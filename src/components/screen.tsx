import React from 'react';
import { ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme-context';
import { S, titleType } from '@/theme';

/** The warm bloom behind every screen: radial-gradient at 50% -8%, fading out by 60%. */
function Bloom() {
  const { colors } = useTheme();
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="ds-bloom" cx="50%" cy="-8%" rx="120%" ry="60%">
          <Stop offset="0" stopColor={colors.accent} stopOpacity={colors.bloomOpacity} />
          <Stop offset="0.6" stopColor={colors.accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#ds-bloom)" />
    </Svg>
  );
}

/**
 * Every screen opens the same way: one letterspaced title, with an optional accessory
 * pinned right. Keeping this in one place is what makes the screens feel like a set.
 */
export function ScreenHeader({
  title,
  accessory,
}: {
  title: string;
  accessory?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      {/*
        `flex: 1` hands the title a measured width instead of letting it rely on its own
        intrinsic measurement — Android under-measures letterspaced text inside a flex row
        and wraps a word that plainly fits. numberOfLines is the belt to that braces, and
        the multiplier cap keeps a large system font size from re-breaking the row.
      */}
      <Text
        style={[titleType(colors.ink), styles.headerTitle]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      {accessory ? <View style={styles.headerAccessory}>{accessory}</View> : null}
    </View>
  );
}

/**
 * Scrolling screen shell. `bottomInset` leaves room for whatever floats below —
 * the tab bar sits in normal flow, so only the full-screen drive view passes one.
 */
export function Screen({
  children,
  contentStyle,
  bottomInset = 0,
}: {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  bottomInset?: number;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.screen }]}>
      <Bloom />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          // Android draws edge-to-edge, so the status bar inset is ours to clear.
          { paddingTop: insets.top + S.xl, paddingBottom: bottomInset + S.xxl },
          contentStyle,
        ]}
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: S.xl, gap: S.lg, flexGrow: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    minHeight: 32,
  },
  headerTitle: { flex: 1 },
  headerAccessory: { flexShrink: 0 },
});
