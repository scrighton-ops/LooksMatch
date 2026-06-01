import { useState } from "react";
import { View, Text, Pressable, Alert, Image } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";

export default function PhotoSetup() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8
    });
    if (!res.canceled) setLocalUri(res.assets[0].uri);
  }

  async function upload() {
    if (!localUri) return Alert.alert("Pick a photo first");
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const ext = localUri.split(".").pop() ?? "jpg";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const arrayBuffer = await (await fetch(localUri)).arrayBuffer();

      const { error: upErr } = await supabase.storage
        .from("photos")
        .upload(path, arrayBuffer, { contentType: `image/${ext}`, upsert: false });
      if (upErr) throw upErr;

      const { data: photo, error: insErr } = await supabase
        .from("photos")
        .insert({ user_id: user.id, storage_path: path, is_primary: true, position: 0 })
        .select("id")
        .single();
      if (insErr) throw insErr;

      // Kick off moderation. The edge function flips moderation_status and,
      // if approved, sets profiles.onboarding_complete = true.
      await supabase.functions.invoke("moderate-image", {
        body: { photo_id: photo.id, storage_path: path }
      });

      await refreshProfile();
      Alert.alert(
        "Uploaded",
        "Your photo is being reviewed. You'll be able to start matching once it's approved."
      );
      router.replace("/(tabs)/deck");
    } catch (e: any) {
      Alert.alert("Upload failed", e.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-cloud px-6 pt-6 items-center">
      <Text className="text-2xl font-bold text-ink mb-2 self-start">Add a photo</Text>
      <Text className="text-gray-600 mb-6 self-start">
        Photos are private and reviewed automatically before going live.
      </Text>

      <Pressable onPress={pick}
        className="w-64 h-80 rounded-2xl bg-white border border-dashed border-gray-400 items-center justify-center overflow-hidden mb-6">
        {localUri
          ? <Image source={{ uri: localUri }} style={{ width: "100%", height: "100%" }} />
          : <Text className="text-gray-500">Tap to choose</Text>}
      </Pressable>

      <Pressable className="bg-ink rounded-xl py-4 px-10 items-center active:opacity-80"
        disabled={busy} onPress={upload}>
        <Text className="text-white font-semibold">{busy ? "Uploading…" : "Upload & finish"}</Text>
      </Pressable>
    </View>
  );
}
