// Small pieces shared by the sticker screens, drawn as in the demo (docs/design/demos/stickers.html):
// the gold coin, tier tags, pill buttons, bottom sheets, and the city pack (Codex's art with our text on it).
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, Modal, Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useLanguage } from "../../i18n";
import type { Colour } from "../../services/stickers";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useReducedMotion } from "../../useReducedMotion";
import { C, sans, serif } from "../../theme";
import { Sticker } from "./Sticker";
import { CoinIcon } from "../../components/CoinIcon";
import { useCounted } from "../../components/motion";
import { BOX, PACKS, type Foil } from "./stickerArt";
import { useStickerText } from "./strings";

/** A sticker's own name; one we haven't named falls back to the vessel of the same id. */
export const useStickerName = () => {
  const { t } = useLanguage(), s = useStickerText();
  return (id: string) => s.names[id] ?? t(`shop.vessel.${id}`);
};

export { CoinIcon };

/** Gold coins, top right of the Shop and the Waypost board. */
export function CoinCount({ n }: { n: number | null }) {
  const s = useStickerText();
  // The first number to arrive is simply shown; later ones count up or down to it.
  return n === null ? <Coins text="–" /> : <CountedCoins n={n} label={s.coins(n)} />;
}
const CountedCoins = ({ n, label }: { n: number; label: string }) => <Coins text={String(useCounted(n))} label={label} />;
function Coins({ text, label }: { text: string; label?: string }) {
  return <View accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
    <CoinIcon /><Text style={{ fontFamily: serif, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>{text}</Text>
  </View>;
}

/** A tier's name in its own colour box. */
export function TierTag({ c }: { c: Colour }) {
  const s = useStickerText();
  return <View style={{ backgroundColor: BOX[c].bg, borderColor: BOX[c].line, borderWidth: 1.5, borderRadius: 6, paddingHorizontal: 6 }}>
    <Text style={{ fontFamily: sans, fontWeight: "700", fontSize: 11.5, lineHeight: 18, color: C.ink }}>{s.colour[c]}</Text>
  </View>;
}

/** The demo's full-width pill button: blue, wax red, or an outline. */
export function Pill({ title, onPress, disabled, kind = "blue", coin, style }: { title: string; onPress: () => void; disabled?: boolean; kind?: "blue" | "wax" | "ghost"; coin?: boolean; style?: StyleProp<ViewStyle> }) {
  const ghost = kind === "ghost";
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [{ alignSelf: "stretch", flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 13, borderRadius: 999,
      backgroundColor: ghost ? "transparent" : kind === "wax" ? C.wax : C.blue, borderWidth: ghost ? 1.5 : 0, borderColor: C.blue, opacity: disabled ? .4 : pressed ? .85 : 1 }, style]}>
    {coin && <CoinIcon />}<Text style={{ fontFamily: sans, fontWeight: "500", fontSize: 15, color: ghost ? C.blue : C.white }}>{title}</Text>
  </Pressable>;
}

/** A bottom sheet over a dim scrim, with the grab bar. Tapping the scrim closes it. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return <Modal transparent visible={visible} animationType={reduced ? "fade" : "slide"} onRequestClose={onClose}>
    <Pressable style={{ flex: 1, backgroundColor: "rgba(22,38,63,.4)", justifyContent: "flex-end" }} onPress={onClose}>
      <Pressable onPress={() => undefined} style={{ maxHeight: "88%", width: "100%", maxWidth: 560, alignSelf: "center", backgroundColor: C.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24, gap: 12 }}>
        <View style={{ width: 40, height: 4, borderRadius: 99, backgroundColor: C.line, alignSelf: "center" }} />
        {children}
      </Pressable>
    </Pressable>
  </Modal>;
}


/**
 * A city pack: Codex's pack body and tear strip on one square canvas, with 時光膠囊貼紙, the city's sticker,
 * ×3 and the city name placed where the art leaves room for them (measured in its manifest).
 * `body` and `strip` take the opening animation; `idle` sways it while it waits.
 */
export function PackArt({ width, city, cover, idle, bodyStyle, stripStyle, foil = "mint" }: {
  /** The words on the label band: the series or the city. */ city: string;
  width: number; cover: string; idle?: boolean; foil?: Foil;
  bodyStyle?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>; stripStyle?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
}) {
  const s = useStickerText();
  const reduced = useReducedMotion();
  const sway = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!idle || reduced) { sway.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(sway, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(sway, { toValue: -1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(sway, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [idle, reduced]);
  const w = width, text = w >= 160, fill = { position: "absolute" as const, top: 0, left: 0, width: w, height: w };
  const box = (b: { x: number; y: number; w: number; h: number }) => ({ position: "absolute" as const, left: b.x * w, top: b.y * w, width: b.w * w, height: b.h * w, alignItems: "center" as const, justifyContent: "center" as const });
  const ink = { fontFamily: serif, fontWeight: "700" as const, color: C.plum };
  const P = PACKS[foil], win = P.window, badge = P.badge, cs = Math.round(w * .25);
  return <Animated.View style={{ width: w, height: w, transformOrigin: "50% 60%", transform: [{ rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ["-2deg", "2deg"] }) }] }}>
    <Animated.View style={[fill, { transformOrigin: `${P.bodyPivot.x * 100}% ${P.bodyPivot.y * 100}%` }, bodyStyle]}>
      <Image source={P.body} style={fill} resizeMode="contain" />
      {text && <View style={box(P.title)}><Text numberOfLines={1} style={[ink, { fontSize: w * .03, letterSpacing: w * .0015 }]}>{s.brand}</Text></View>}
      <View style={{ position: "absolute", left: win.x * w - cs / 2, top: win.y * w - cs / 2 }}><Sticker art={cover} size={cs} still /></View>
      {text && <View style={{ position: "absolute", left: (badge.x - badge.r) * w, top: (badge.y - badge.r) * w, width: badge.r * 2 * w, height: badge.r * 2 * w, alignItems: "center", justifyContent: "center" }}>
        <Text style={[ink, { fontSize: w * .032, color: "#5A3B12" }]}>×3</Text></View>}
      {text && <View style={box(P.label)}><Text numberOfLines={1} style={[ink, { fontSize: w * .036 }]}>{city}</Text></View>}
    </Animated.View>
    <Animated.View pointerEvents="none" style={[fill, { transformOrigin: `${P.stripPivot.x * 100}% ${P.stripPivot.y * 100}%` }, stripStyle]}>
      <Image source={P.strip} style={fill} resizeMode="contain" />
    </Animated.View>
  </Animated.View>;
}

// ---- The pack opening's night, from Today's Hunt's chest reward (claude/hunt-juice LessonFx: ChestReward, Confetti) ----

/** Navy with a soft radial glow, full screen behind the pack opening. */
export function Night() {
  return <Svg pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
    <Defs><RadialGradient id="stk-night" cx="50%" cy="42%" r="70%"><Stop offset="0" stopColor="#2c4c7c" /><Stop offset=".7" stopColor={C.ink} /></RadialGradient></Defs>
    <Rect width="100%" height="100%" fill="url(#stk-night)" />
  </Svg>;
}

/** The chest reward's buttons: brass, or a white outline for the second choice. */
export function NightButton({ label, onPress, ghost }: { label: string; onPress: () => void; ghost?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 16, alignItems: "center",
    backgroundColor: ghost ? "transparent" : C.brass, borderWidth: ghost ? 2 : 0, borderColor: "rgba(255,255,255,.35)",
    borderBottomWidth: ghost ? 2 : 4, borderBottomColor: ghost ? "rgba(255,255,255,.35)" : "#8a6a2e", transform: [{ translateY: pressed ? 2 : 0 }] })}>
    <Text style={{ fontFamily: sans, fontSize: 16, fontWeight: "800", color: ghost ? C.white : C.ink }}>{label}</Text>
  </Pressable>;
}

const CONFETTI = [C.brass, C.blue, C.wax, "#5A8FD0", "#E0B43C", C.plum];
/** Confetti over everything; a new `shot` value drops another handful. */
export function Confetti({ shot, width, count = 18, still }: { shot: number; width: number; count?: number; still?: boolean }) {
  const fall = useRef(new Animated.Value(0)).current;
  const bits = React.useMemo(() => Array.from({ length: shot ? count : 0 }, (_, i) => ({ x: Math.random() * width, d: .55 + Math.random() * .45, r: 360 + Math.random() * 540, c: CONFETTI[i % CONFETTI.length], w: 6 + Math.random() * 4 })), [shot]);
  useEffect(() => {
    if (!shot || still) return;
    fall.setValue(0);
    Animated.timing(fall, { toValue: 1, duration: 1400, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [shot]);
  if (!shot || still) return null;
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
    {bits.map((b, i) => <Animated.View key={`${shot}-${i}`} style={{ position: "absolute", top: -12, left: b.x, width: b.w, height: b.w * 1.5, borderRadius: 2, backgroundColor: b.c,
      opacity: fall.interpolate({ inputRange: [0, .85, 1], outputRange: [1, 1, 0] }),
      transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [0, 700 * b.d] }) }, { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.r}deg`] }) }] }} />)}
  </View>;
}
