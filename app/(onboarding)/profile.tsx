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
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 56, paddingBottom: 40 }}>
      {/* Progress dots */}
      <View className="flex-row justify-center gap-x-2 mb-8">
        <View className="w-12 h-1.5 rounded-full bg-primary-container" />
        <View className="w-12 h-1.5 rounded-full bg-surface-container-high" />
      </View>

      <Text className="text-4xl font-bold text-primary-container mb-1">About you</Text>
      <Text className="text-on-surface-variant text-base mb-8">Let's set up your profile for maximum impact.</Text>

      <View className="mb-4">
        <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-1 pl-1">Display Name</Text>
        <TextInput
          className="bg-surface border border-outline-variant rounded-xl px-4 py-3 text-on-surface"
          placeholder="e.g. Alex" placeholderTextColor="#4b5563"
          value={displayName} onChangeText={setDisplayName}
        />
      </View>
      <View className="mb-4">
        <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-1 pl-1">Birthdate</Text>
        <TextInput
          className="bg-surface border border-outline-variant rounded-xl px-4 py-3 text-on-surface"
          placeholder="YYYY-MM-DD" placeholderTextColor="#4b5563"
          value={birthdate} onChangeText={setBirthdate}
        />
      </View>
      <View className="mb-6">
        <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-1 pl-1">Bio</Text>
        <TextInput
          className="bg-surface border border-outline-variant rounded-xl px-4 py-3 text-on-surface h-24"
          placeholder="Short bio" placeholderTextColor="#4b5563"
          multiline value={bio} onChangeText={setBio}
        />
      </View>

      <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-3">I identify as</Text>
      <View className="flex-row flex-wrap gap-2 mb-6">
        {GENDERS.map((g) => (
          <Pressable key={g} onPress={() => setGender(g)}
            className="px-5 py-2 rounded-full active:opacity-70"
            style={gender === g
              ? { backgroundColor: "#c9a84c", shadowColor: "#c9a84c", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } }
              : { backgroundColor: "transparent", borderWidth: 1, borderColor: "#c9a84c" }
            }>
            <Text style={{ color: gender === g ? "#0a0a0a" : "#c9a84c" }} className="font-semibold text-sm">{g}</Text>
          </Pressable>
        ))}
      </View>

      <Text className="text-xs font-semibold text-on-secondary-container uppercase tracking-widest mb-3">Looking for</Text>
      <View className="flex-row flex-wrap gap-2 mb-8">
        {GENDERS.map((g) => (
          <Pressable key={g} onPress={() => toggleInterest(g)}
            className="px-5 py-2 rounded-full active:opacity-70"
            style={interestedIn.includes(g)
              ? { backgroundColor: "#c9a84c", shadowColor: "#c9a84c", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } }
              : { backgroundColor: "transparent", borderWidth: 1, borderColor: "#c9a84c" }
            }>
            <Text style={{ color: interestedIn.includes(g) ? "#0a0a0a" : "#c9a84c" }} className="font-semibold text-sm">{g}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        className="rounded-full py-4 items-center active:opacity-70"
        style={{ backgroundColor: "#c9a84c", shadowColor: "#c9a84c", shadowOpacity: 0.15, shadowRadius: 20, shadowOffset: { width: 0, height: 0 } }}
        onPress={save}
      >
        <Text className="text-black font-semibold uppercase tracking-widest text-sm">Continue</Text>
      </Pressable>
    </ScrollView>
  );
}
