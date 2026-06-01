import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { fetchMessages, sendMessage, subscribeToMessages } from "../../../lib/queries";
import { supabase } from "../../../lib/supabase";

export default function Chat() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [me, setMe] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setMe(data.user?.id ?? null));
    fetchMessages(matchId).then(setMessages);
    const channel = subscribeToMessages(matchId, (row) =>
      setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]))
    );
    return () => { channel.unsubscribe(); };
  }, [matchId]);

  async function onSend() {
    const body = text.trim();
    if (!body) return;
    setText("");
    await sendMessage(matchId, body);
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-cloud"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const mine = item.sender_id === me;
          return (
            <View className={`my-1 max-w-[80%] rounded-2xl px-4 py-2 ${mine ? "self-end bg-ink" : "self-start bg-white border border-gray-200"}`}>
              <Text className={mine ? "text-white" : "text-ink"}>{item.body}</Text>
            </View>
          );
        }}
      />
      <View className="flex-row items-center px-3 py-2 border-t border-gray-200 bg-white">
        <TextInput
          className="flex-1 px-4 py-2 bg-cloud rounded-full mr-2"
          placeholder="Message…" value={text} onChangeText={setText}
        />
        <Pressable className="bg-ink rounded-full px-5 py-2 active:opacity-80" onPress={onSend}>
          <Text className="text-white font-semibold">Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
