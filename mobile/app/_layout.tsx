import "react-native-gesture-handler";
import React from "react";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { useAppFonts } from "../src/appFonts";
import { LoadingScreen, useLoadingDone } from "../src/components/LoadingScreen";
import { VesselSettingsProvider } from "../src/components/Vessel";
import { LanguageProvider } from "../src/i18n";
import { AuthProvider } from "../src/services/auth";
import { MusicProvider } from "../src/services/music";
import { RetireAlarms } from "../src/services/retireAlarms";
export default function RootLayout() {
  const loaded = useAppFonts();
  useLoadingDone();
  if (!loaded) return <LoadingScreen />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LanguageProvider>
      <MusicProvider>
        <AuthProvider>
          <VesselSettingsProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen
                name="create/index"
                options={{ presentation: "modal" }}
              />
              <Stack.Screen
                name="capsules"
                options={{ presentation: "modal" }}
              />
            </Stack>
            <RetireAlarms />
          </VesselSettingsProvider>
        </AuthProvider>
      </MusicProvider>
      </LanguageProvider>
    </GestureHandlerRootView>
  );
}
