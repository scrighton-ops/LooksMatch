import { View, Text, Pressable } from "react-native";
import { useAuth } from "../../lib/auth";

export default function Profile() {
  const { session, signOut } = useAuth();
  return (
    <View className="flex-1 bg-cloud px-6 pt-8">
      <Text className="text-2xl font-bold text-ink mb-2">Your profile</Text>
      <Text className="text-gray-600 mb-8">{session?.user.email}</Text>
      <Pressable className="bg-flame rounded-xl py-4 items-center active:opacity-80" onPress={signOut}>
        <Text className="text-white font-semibold">Sign out</Text>
      </Pressable>
    </View>
  );
}
