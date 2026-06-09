import { View, Text } from "react-native";
import { Image } from "expo-image";
import type { Candidate } from "../lib/queries";

export function ProfileCard({ candidate }: { candidate: Candidate }) {
  return (
    <View className="flex-1 rounded-3xl overflow-hidden bg-white shadow-lg">
      <Image
        source={candidate.photo_url ?? undefined}
        style={{ flex: 1 }}
        contentFit="cover"
        transition={200}
      />
      <View className="absolute bottom-0 left-0 right-0 p-5"
        style={{ backgroundColor: "rgba(0,0,0,0.65)" }}>
        <Text className="text-white text-3xl font-bold tracking-tight">
          {candidate.display_name}, {candidate.age}
        </Text>
        {candidate.bio ? (
          <Text className="text-white mt-1 text-sm" style={{ opacity: 0.8 }} numberOfLines={2}>{candidate.bio}</Text>
        ) : null}
      </View>
    </View>
  );
}
