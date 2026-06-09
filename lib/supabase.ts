import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

const url = "https://ebjddyortmdlpdrszity.supabase.co";
const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImViamRkeW9ydG1kbHBkcnN6aXR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAzMjk0MTksImV4cCI6MjA5NTkwNTQxOX0.4ow2NAtjXik2tobzwKUhYe44Y5habwY36s3-x3xU-Qo";
if (!url || !anonKey) {
  console.warn("Supabase env vars missing. Check your .env file.");
}

// SecureStore-backed session storage chunked to stay under iOS's 2 KB limit.
const CHUNK = 1800;
const ExpoSecureStoreAdapter = {
  getItem: async (key: string) => {
    const n = await SecureStore.getItemAsync(`${key}.n`);
    if (!n) return SecureStore.getItemAsync(key);
    const parts: string[] = [];
    for (let i = 0; i < Number(n); i++) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part == null) return null;
      parts.push(part);
    }
    return parts.join("");
  },
  setItem: async (key: string, value: string) => {
    if (value.length <= CHUNK) {
      await SecureStore.deleteItemAsync(`${key}.n`);
      return SecureStore.setItemAsync(key, value);
    }
    const chunks = Math.ceil(value.length / CHUNK);
    await SecureStore.setItemAsync(`${key}.n`, String(chunks));
    for (let i = 0; i < chunks; i++) {
      await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    }
  },
  removeItem: async (key: string) => {
    const n = await SecureStore.getItemAsync(`${key}.n`);
    if (n) {
      for (let i = 0; i < Number(n); i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
      await SecureStore.deleteItemAsync(`${key}.n`);
    }
    return SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false
  }
});
