import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
import { Link } from "expo-router";
import { supabase } from "../../lib/supabase";

export default function SignUp() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function signUp() {
    setBusy(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) Alert.alert("Sign up failed", error.message);
    else Alert.alert("Check your inbox", "Confirm your email, then sign in.");
  }

  return (
    <View className="flex-1 justify-center px-6 bg-cloud">
      <Text className="text-3xl font-bold text-ink mb-8">Create account</Text>
      <TextInput
        className="border border-gray-300 rounded-xl px-4 py-3 mb-3 bg-white"
        placeholder="Email" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail}
      />
      <TextInput
        className="border border-gray-300 rounded-xl px-4 py-3 mb-6 bg-white"
        placeholder="Password (min 6 chars)" secureTextEntry value={password} onChangeText={setPassword}
      />
      <Pressable
        className="bg-ink rounded-xl py-4 items-center active:opacity-80"
        disabled={busy} onPress={signUp}
      >
        <Text className="text-white font-semibold">{busy ? "..." : "Sign up"}</Text>
      </Pressable>
      <Link href="/(auth)/sign-in" className="text-center mt-6 text-gray-600">
        Already have an account? Sign in
      </Link>
    </View>
  );
}
