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
    return <View className="flex-1 items-center justify-center bg-cloud"><ActivityIndicator /></View>;
  }

  return (
    <View className="flex-1 bg-cloud">
      <FlatList
        data={matches}
        keyExtractor={(m) => m.id}
        ListEmptyComponent={
          <Text className="text-center text-gray-500 mt-16">No matches yet — keep swiping.</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            className="px-6 py-4 border-b border-gray-200 active:bg-gray-100"
            onPress={() => router.push(`/(tabs)/chat/${item.id}`)}
          >
            <Text className="text-ink font-medium">Match · {item.id.slice(0, 8)}</Text>
            <Text className="text-gray-500 text-sm">Tap to chat</Text>
          </Pressable>
        )}
      />
    </View>
  );
}
