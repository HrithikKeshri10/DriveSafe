import { Stack } from 'expo-router';
import React from 'react';

import { useTheme } from '@/theme-context';

/** Home → Summary lives inside the Drive tab, so the tab bar stays put. */
export default function HomeStackLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.screen } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="summary" />
    </Stack>
  );
}
