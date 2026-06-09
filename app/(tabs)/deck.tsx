import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { Swiper, type SwiperCardRefType } from "rn-swiper-list";
import { fetchCandidates, recordSwipe, type Candidate } from "../../lib/queries";
import { ProfileCard } from "../../components/ProfileCard";

export default function Deck() {
  const ref = useRef<SwiperCardRefType>(null);
  const [cards, setCards] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCards(await fetchCandidates(20));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onSwipeRight = (i: number) => {
    const c = cards[i];
    if (c) recordSwipe(c.id, "like").catch(() => {});
  };
  const onSwipeLeft = (i: number) => {
    const c = cards[i];
    if (c) recordSwipe(c.id, "pass").catch(() => {});
  };

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-background"><ActivityIndicator color="#c9a84c" /></View>;
  }

  if (cards.length === 0) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-8">
        <Text className="text-primary-container text-5xl mb-4">✦</Text>
        <Text className="text-on-secondary-container text-base text-center">
          No one new right now.{"\n"}Check back soon.
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <Swiper
        ref={ref}
        data={cards}
        renderCard={(card) => <ProfileCard candidate={card} />}
        onSwipeRight={onSwipeRight}
        onSwipeLeft={onSwipeLeft}
        onSwipedAll={load}
        cardStyle={{ width: "92%", height: "82%", alignSelf: "center" }}
      />
    </View>
  );
}
