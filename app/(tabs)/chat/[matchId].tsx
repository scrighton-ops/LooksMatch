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
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View className="flex-row items-center px-5 pt-14 pb-4 bg-background"
        style={{ borderBottomWidth: 1, borderBottomColor: "#1f1f1f" }}>
        <Text className="flex-1 text-center text-on-surface font-semibold text-base">Match</Text>
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => {
          const mine = item.sender_id === me;
          return (
            <View
              className={`max-w-[80%] rounded-xl px-4 py-2 ${mine ? "self-end" : "self-start"}`}
              style={mine
                ? { backgroundColor: "#c9a84c", borderBottomRightRadius: 4, shadowColor: "#c9a84c", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } }
                : { backgroundColor: "#1e1e1e", borderBottomLeftRadius: 4, borderWidth: 1, borderColor: "#2a2a2a" }
              }
            >
              <Text style={{ color: mine ? "#0a0a0a" : "#e9e1d7" }}>{item.body}</Text>
            </View>
          );
        }}
      />

      <View className="flex-row items-center px-4 py-3 bg-surface"
        style={{ borderTopWidth: 1, borderTopColor: "#1f1f1f" }}>
        <TextInput
          className="flex-1 px-4 py-2 rounded-xl text-on-surface mr-3"
          style={{ backgroundColor: "#141414", borderWidth: 1, borderColor: "#2a2a2a" }}
          placeholder="Type a message..." placeholderTextColor="#4b5563"
          value={text} onChangeText={setText}
        />
        <Pressable
          className="w-11 h-11 rounded-full items-center justify-center active:opacity-70"
          style={{ backgroundColor: "#c9a84c", shadowColor: "#c9a84c", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } }}
          onPress={onSend}
        >
          <Text className="text-black font-bold text-base">↑</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
