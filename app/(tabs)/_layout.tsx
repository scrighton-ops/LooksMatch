import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: true, tabBarActiveTintColor: "#111111" }}>
      <Tabs.Screen name="deck" options={{ title: "Discover" }} />
      <Tabs.Screen name="matches" options={{ title: "Matches" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      {/* chat/[matchId] is a nested route, hidden from the tab bar */}
      <Tabs.Screen name="chat" options={{ href: null }} />
    </Tabs>
  );
}
