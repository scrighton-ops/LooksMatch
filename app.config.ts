import { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "LooksMatch",
  slug: "looksmatch",
  scheme: "looksmatch",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  // SDK 54+ requires the New Architecture. On SDK 52 you can keep this true safely.
  newArchEnabled: true,
  ios: { supportsTablet: false, bundleIdentifier: "com.example.looksmatch" },
  android: { package: "com.example.looksmatch" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-image-picker",
      { photosPermission: "Allow LooksMatch to access your photos to set up your profile." }
    ],
    [
      "expo-notifications",
      { icon: "./assets/notification-icon.png", color: "#111111" }
    ]
  ],
  experiments: { typedRoutes: true },
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    eas: { projectId: "REPLACE_WITH_EAS_PROJECT_ID" }
  }
});
