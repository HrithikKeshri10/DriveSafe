import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  useFonts,
} from '@expo-google-fonts/space-grotesk';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { driveStore, useDriveMeta } from '@/store/drive-store';
import { colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

// The app is dark-only, so the window background can be set once rather than tracked.
// This is what fills anything the screens don't paint themselves — the area behind the
// transparent status bar, and the gesture-nav strip on the tab-less drive screen.
void SystemUI.setBackgroundColorAsync(colors.screen);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  const { ready } = useDriveMeta();

  useEffect(() => {
    void driveStore.init();
  }, []);

  useEffect(() => {
    if (fontsLoaded && ready) void SplashScreen.hideAsync();
  }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return null;

  return (
    <SafeAreaProvider>
      {/* Light glyphs: the bar sits over a near-black screen on every route. */}
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.screen },
        }}>
        <Stack.Screen name="(tabs)" />
        {/* Full-screen: the live drive hides the tab bar and blocks swipe-back. */}
        <Stack.Screen name="drive" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
