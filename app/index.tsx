import { Redirect } from "expo-router";
// Routing is handled in _layout; this is just a safe default entry.
export default function Index() {
  return <Redirect href="/(tabs)/deck" />;
}
