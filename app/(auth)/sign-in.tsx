import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
import { Link } from "expo-router";
import { supabase } from "../../lib/supabase";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) Alert.alert("Sign in failed", error.message);
  }

  return (
    <View className="flex-1 justify-center px-5 bg-background">
      <View className="items-center mb-10">
        <Text className="text-4xl font-bold text-on-surface tracking-tight">LooksMatch</Text>
        <View className="w-20 h-px bg-primary-container mt-2" style={{ opacity: 0.8 }} />
      </View>

      <View className="mb-3">
        <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-1 pl-1">Email Address</Text>
        <TextInput
          className="bg-surface border border-outline-variant rounded-xl px-4 py-3 text-on-surface"
          placeholder="enter your email" placeholderTextColor="#4b5563"
          autoCapitalize="none" keyboardType="email-address"
          value={email} onChangeText={setEmail}
        />
      </View>
      <View className="mb-6">
        <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-1 pl-1">Password</Text>
        <TextInput
          className="bg-surface border border-outline-variant rounded-xl px-4 py-3 text-on-surface"
          placeholder="••••••••" placeholderTextColor="#4b5563"
          secureTextEntry value={password} onChangeText={setPassword}
        />
      </View>

      <Pressable
        className="bg-primary-container rounded-full py-4 items-center active:opacity-70"
        style={{ shadowColor: "#c9a84c", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.15, shadowRadius: 20 }}
        disabled={busy} onPress={signIn}
      >
        <Text className="text-black font-semibold uppercase tracking-widest text-sm">
          {busy ? "..." : "Sign In"}
        </Text>
      </Pressable>

      <View className="mt-8 items-center">
        <Text className="text-on-secondary-container text-sm">
          No account?{" "}
          <Link href="/(auth)/sign-up" className="text-primary-container font-semibold">Create one</Link>
        </Text>
      </View>
    </View>
  );
}
