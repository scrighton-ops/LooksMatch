import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const url = "https://ebjddyortmdlpdrszity.supabase.co";
const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViamRkeW9ydG1kbHBkcnN6aXR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAzMjk0MTksImV4cCI6MjA5NTkwNTQxOX0.4ow2NAtjXik2tobzwKUhYe44Y5habwY36s3-x3xU-Qo";
if (!url || !anonKey) {
  console.warn("Supabase env vars missing. Check your .env file.");
}

// SecureStore-backed session storage (encrypted on-device).
const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key)
};

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false
  }
});
