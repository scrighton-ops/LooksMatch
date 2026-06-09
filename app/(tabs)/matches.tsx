import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { fetchMatches } from "../../lib/queries";

export default function Matches() {
  const router = useRouter();
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMatches().then(setMatches).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-background"><ActivityIndicator color="#c9a84c" /></View>;
  }

  return (
    <View className="flex-1 bg-background pt-14">
      <Text className="text-3xl font-bold text-on-surface px-5 mb-6">Matches</Text>
      <FlatList
        data={matches}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
        ListEmptyComponent={
          <View className="items-center mt-24 px-8">
            <Text className="text-on-secondary-container text-center text-base">Keep swiping to find your matches.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/(tabs)/chat/${item.id}`)}
            className="active:opacity-70"
            style={{
              backgroundColor: "#141414",
              borderRadius: 16,
              padding: 16,
              borderWidth: 1,
              borderColor: "#1f1f1f",
              borderLeftWidth: 3,
              borderLeftColor: "#c9a84c",
            }}
          >
            <View className="flex-row items-center gap-x-3">
              <View className="w-11 h-11 rounded-full bg-surface-container items-center justify-center">
                <Text className="text-primary-container font-bold text-base">{item.id.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View>
                <Text className="text-on-surface font-semibold">Match</Text>
                <Text className="text-primary-container text-sm">Tap to chat</Text>
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
