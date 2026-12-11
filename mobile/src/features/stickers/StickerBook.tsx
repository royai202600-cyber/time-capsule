// The Sticker book (貼紙簿): the dock's first button when stickers are on, in place of Passport (Roy, 2026-12-11).
// It looks like the old Passport book: an ink cover with the passport cover art and a brass title, over a cream page
// with the passport paper texture. Two tabs: My stickers (an album page per city) and Packs. The vessel Shop stays.
import React, { useState } from "react";
import { Image, Pressable, ScrollView, Text, View, type ImageSourcePropType } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { ArtIcon } from "../../components/ArtIcon";
import * as manifest from "../../art/manifest";
import { goBack } from "../../navigation";
import { C, radii, sans, serif } from "../../theme";
import { CoinIcon } from "./StickerBits";
import { StickerShop } from "./StickerShop";
import { useStickerText } from "./strings";

const art = manifest as typeof manifest & { passportCover?: ImageSourcePropType; passportPage?: ImageSourcePropType };

export default function StickerBook() {
  const s = useStickerText();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [coins, setCoins] = useState<number | null>(null), [count, setCount] = useState<[number, number] | null>(null);
  return <SafeAreaView style={{ flex: 1, backgroundColor: C.ink }} edges={["top", "left", "right"]}>
    <View style={{ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" }}>
      {/* The cover: ink with the passport cover art, a brass title and how many you've found. */}
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 26, minHeight: 128, overflow: "hidden" }}>
        <Image source={art.passportCover} pointerEvents="none" resizeMode="stretch" style={{ position: "absolute", width: "110%", aspectRatio: 2 / 3, left: "-5%", top: -170 }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={goBack} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <ArtIcon name="close" color={C.white} />
          </Pressable>
          <View accessibilityLabel={coins === null ? undefined : s.coins(coins)} style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(246,248,251,.14)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <CoinIcon /><Text style={{ fontFamily: serif, fontSize: 14, color: C.cream }}>{coins ?? "–"}</Text>
          </View>
        </View>
        <View style={{ paddingHorizontal: 8 }}>
          <Text style={{ fontFamily: serif, fontSize: 25, color: C.brass }}>{s.book}</Text>
          {count && <Text style={{ fontFamily: sans, color: C.cream }}>{s.foundCount(count[0], count[1])}</Text>}
        </View>
      </View>
      {/* The page: cream paper with the passport texture and a brass edge. */}
      <View style={{ flex: 1, marginTop: -14, backgroundColor: C.cream, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, borderWidth: 2, borderBottomWidth: 0, borderColor: C.brass, overflow: "hidden" }}>
        <Image source={art.passportPage} resizeMode="stretch" pointerEvents="none" style={{ position: "absolute", width: "100%", height: "100%" }} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <StickerShop book tab={tab === "packs" ? "packs" : undefined} onCoins={setCoins} onFound={(n, of) => setCount([n, of])} />
        </ScrollView>
      </View>
    </View>
  </SafeAreaView>;
}
