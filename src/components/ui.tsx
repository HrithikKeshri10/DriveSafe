import React from 'react';
import { Pressable, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme, useThemedStyles } from '@/theme-context';
import { cardLabelType, cardStyle, F, R, S, t, ThemeColors } from '@/theme';

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(makeStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Small letterspaced caps used as a card or screen heading. */
export function SectionLabel({
  children,
  color,
  style,
}: {
  children: React.ReactNode;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();
  // Always one line: several of these sit in flex rows, where Android under-measures
  // letterspaced text and breaks a label that has room to spare.
  return (
    <Text
      style={[cardLabelType(color ?? colors.muted), style]}
      numberOfLines={1}
      maxFontSizeMultiplier={1.3}>
      {children}
    </Text>
  );
}

/** Monospaced key over a value — the readout tiles used across the app. */
export function StatTile({
  label,
  value,
  valueColor,
  valueSize = 16,
  style,
}: {
  label: string;
  value: React.ReactNode;
  valueColor?: string;
  valueSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.tile, style]}>
      {/* A third of the screen wide — cap scaling so the unit suffix can't wrap. */}
      <Text style={styles.tileLabel} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      <Text
        style={[
          styles.tileValue,
          {
            color: valueColor ?? colors.ink,
            fontSize: valueSize,
            lineHeight: valueSize * 1.25,
          },
        ]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  color,
  textColor,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: color ?? colors.accent, opacity: pressed ? 0.88 : 1 },
        style,
      ]}>
      {icon}
      <Text style={[styles.primaryLabel, { color: textColor ?? colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({
  value,
  onChange,
  disabled,
  label,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const progress = useDerivedValue(() => withTiming(value ? 1 : 0, { duration: 180 }), [value]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: progress.value > 0.5 ? colors.accent : colors.hairline,
  }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * 22 }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={{ opacity: disabled ? 0.45 : 1 }}>
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option)}
            style={[styles.segment, active && styles.segmentActive]}>
            <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({
  value,
  suffix,
  onChange,
  min,
  max,
}: {
  value: number;
  suffix: string;
  onChange: (next: number) => void;
  min: number;
  max: number;
}) {
  const styles = useThemedStyles(makeStyles);
  const step = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Decrease"
        disabled={value <= min}
        onPress={() => step(-1)}
        style={[styles.stepButton, value <= min && styles.stepButtonOff]}>
        <Text style={styles.stepGlyph}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>
        {value} {suffix}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Increase"
        disabled={value >= max}
        onPress={() => step(1)}
        style={[styles.stepButton, value >= max && styles.stepButtonOff]}>
        <Text style={styles.stepGlyph}>+</Text>
      </Pressable>
    </View>
  );
}

/** A colored dot — event types, sensor status, timeline markers. */
export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}
    />
  );
}

const makeStyles = (c: ThemeColors) => ({
  card: { ...cardStyle(c), padding: S.lg },
  tile: {
    ...cardStyle(c),
    borderRadius: R.sm,
    flex: 1,
    paddingVertical: S.md,
    paddingHorizontal: S.md,
  },
  tileLabel: { ...t(10, 13, { family: F.mono, letterSpacing: 0.9, color: c.faint }) },
  tileValue: { ...t(16, 20, { family: F.semibold }), marginTop: S.xs },
  primary: {
    minHeight: 56,
    borderRadius: R.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexDirection: 'row' as const,
    gap: S.sm,
  },
  primaryLabel: t(17, 22, { family: F.semibold, letterSpacing: 0.3 }),
  track: {
    width: 52,
    height: 30,
    borderRadius: R.pill,
    padding: 3,
    justifyContent: 'center' as const,
  },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: c.ink },
  segmented: {
    flexDirection: 'row' as const,
    backgroundColor: c.wash,
    borderRadius: R.sm,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: R.sm - 3,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  segmentActive: { backgroundColor: c.raised },
  segmentLabel: t(13, 17, { family: F.semibold, color: c.muted }),
  segmentLabelActive: { color: c.accent },
  stepper: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: S.md },
  stepButton: {
    width: 34,
    height: 34,
    borderRadius: R.sm,
    backgroundColor: c.wash,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stepButtonOff: { opacity: 0.35 },
  stepGlyph: t(17, 20, { family: F.semibold, color: c.ink }),
  stepValue: {
    ...t(13, 17, { family: F.mono, color: c.ink }),
    minWidth: 46,
    textAlign: 'center' as const,
  },
});
