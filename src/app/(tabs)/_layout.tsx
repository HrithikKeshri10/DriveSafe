import { Tabs } from 'expo-router';
import React from 'react';

import { DriveTabBar } from '@/components/tab-bar';
import { useTheme } from '@/theme-context';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <DriveTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.screen } }}>
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="thresholds" />
    </Tabs>
  );
}
