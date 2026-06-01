import "../global.css";
import { useEffect } from "react";
import { Slot, useRouter, useSegments } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "../lib/auth";

function RootNavigation() {
  const { session, loading, onboardingComplete } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const group = segments[0]; // "(auth)" | "(onboarding)" | "(tabs)"

    if (!session) {
      if (group !== "(auth)") router.replace("/(auth)/sign-in");
    } else if (!onboardingComplete) {
      if (group !== "(onboarding)") router.replace("/(onboarding)/profile");
    } else if (group === "(auth)" || group === "(onboarding)") {
      router.replace("/(tabs)/deck");
    }
  }, [session, loading, onboardingComplete, segments]);

  return <Slot />;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigation />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
