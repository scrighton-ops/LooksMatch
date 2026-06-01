import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../../lib/supabase";

const GENDERS = ["man", "woman", "nonbinary", "other"];

export default function ProfileSetup() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [birthdate, setBirthdate] = useState(""); // YYYY-MM-DD
  const [gender, setGender] = useState<string>("");
  const [interestedIn, setInterestedIn] = useState<string[]>([]);

  function toggleInterest(g: string) {
    setInterestedIn((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));
  }

  function isAdult(dateStr: string) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    const eighteen = new Date();
    eighteen.setFullYear(eighteen.getFullYear() - 18);
    return d <= eighteen;
  }

  async function save() {
    if (!displayName || !gender || interestedIn.length === 0) {
      return Alert.alert("Missing info", "Name, gender, and who you're interested in are required.");
    }
    if (!isAdult(birthdate)) {
      return Alert.alert("18+ only", "You must be 18 or older to use this app.");
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // onboarding_complete stays false until at least one approved photo exists.
    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      display_name: displayName,
      bio,
      birthdate,
      gender,
      interested_in: interestedIn,
      onboarding_complete: true
    });
    if (error) return Alert.alert("Error", error.message);
    router.replace("/(tabs)/deck");
  }

  return (
    <ScrollView className="flex-1 bg-cloud px-6 pt-4" contentContainerStyle={{ paddingBottom: 40 }}>
      <Text className="text-2xl font-bold text-ink mb-4">About you</Text>
      <TextInput className="border border-gray-300 rounded-xl px-4 py-3 mb-3 bg-white text-ink"
        placeholder="Display name" placeholderTextColor="#9ca3af" value={displayName} onChangeText={setDisplayName} />
      <TextInput className="border border-gray-300 rounded-xl px-4 py-3 mb-3 bg-white text-ink"
        placeholder="Birthdate (YYYY-MM-DD)" placeholderTextColor="#9ca3af" value={birthdate} onChangeText={setBirthdate} />
      <TextInput className="border border-gray-300 rounded-xl px-4 py-3 mb-4 bg-white h-24 text-ink"
        placeholder="Short bio" placeholderTextColor="#9ca3af" multiline value={bio} onChangeText={setBio} />

      <Text className="font-semibold text-ink mb-2">I am a…</Text>
      <View className="flex-row flex-wrap gap-2 mb-4">
        {GENDERS.map((g) => (
          <Pressable key={g} onPress={() => setGender(g)}
            className={`px-4 py-2 rounded-full ${gender === g ? "bg-ink" : "bg-white border border-gray-300"}`}>
            <Text className={gender === g ? "text-white" : "text-ink"}>{g}</Text>
          </Pressable>
        ))}
      </View>

      <Text className="font-semibold text-ink mb-2">Interested in…</Text>
      <View className="flex-row flex-wrap gap-2 mb-6">
        {GENDERS.map((g) => (
          <Pressable key={g} onPress={() => toggleInterest(g)}
            className={`px-4 py-2 rounded-full ${interestedIn.includes(g) ? "bg-flame" : "bg-white border border-gray-300"}`}>
            <Text className={interestedIn.includes(g) ? "text-white" : "text-ink"}>{g}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable className="bg-ink rounded-xl py-4 items-center active:opacity-80" onPress={save}>
        <Text className="text-white font-semibold">Continue</Text>
      </Pressable>
    </ScrollView>
  );
}
