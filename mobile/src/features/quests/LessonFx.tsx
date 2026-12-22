// The lively bits of a hunt quest, ported from the colour-your-city demo (docs/design/demos/city-colour.html):
// the Letter Keeper asking in a speech bubble, press-down answer buttons, the result bar, confetti, the arrival
// stamp and reward boxes in the game's rarity colours. Every piece is still under Reduce Motion.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, type ImageSourcePropType, Pressable, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import { characters, lightBurst } from "../../art/manifest";
import { C, sans, serif } from "../../theme";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useReducedMotion } from "../../useReducedMotion";

// Right answers use the app's ink blue, as everywhere else in the game (Roy, 2026-12-11); wrong stays wax red.
export const LESSON = { right: C.blue, rightBg: "#E4EDF8", rightDark: "#1F4468", waxBg: "#F8E3E8", waxDark: "#7A2238", blue2: "#5A8FD0", rest: "#E6EBF1" };
/** The game's rarity boxes (grey, blue, yellow, orange), the same as loot and elites. */
export const RARITY = {
  grey: { bg: "#EEF0F3", line: "#A9B2BE" },
  blue: { bg: "#E4EDF8", line: LESSON.blue2 },
  yellow: { bg: "#FBF1D2", line: "#E0B43C" },
  orange: { bg: "#FCEBDD", line: "#C27030" },
};
export type Rarity = keyof typeof RARITY;
export type Mood = "idle" | "yay" | "sad";
/** Prefer the screen's already-resolved Reduce Motion: the hook starts false until it hears back, too late for mount animations. */
const useStill = (still?: boolean) => { const own = useReducedMotion(); return still ?? own; };

/** An answer button that presses down, as in the demo. */
export function optStyle(state: "plain" | "picked" | "right" | "wrong", pressed: boolean, off: boolean): ViewStyle {
  const edge = state === "right" ? LESSON.right : state === "wrong" ? C.wax : state === "picked" ? LESSON.blue2 : C.line;
  const bg = state === "right" ? LESSON.rightBg : state === "wrong" ? LESSON.waxBg : state === "picked" ? "#EEF3F9" : C.white;
  const down = pressed && !off;
  return { minHeight: 52, justifyContent: "center", borderRadius: 16, borderWidth: 2, borderColor: edge, backgroundColor: bg, paddingVertical: 11, paddingHorizontal: 14,
    borderBottomWidth: down ? 2 : 5, marginTop: down ? 3 : 0 };
}
export const optText = (state: "plain" | "picked" | "right" | "wrong") => ({ fontFamily: sans, fontSize: 16, fontWeight: "700" as const, textAlign: "center" as const,
  color: state === "right" ? LESSON.rightDark : state === "wrong" ? C.wax : state === "picked" ? C.blue : C.ink });

/** The Letter Keeper asks; jumps when you're right and droops when you're wrong. */
// The Keeper's drawn reactions (PR #310, design/art/sprites/keeper/keeper.json): talk while a line appears,
// yay when right, oops when wrong. Same 512 px square canvas as his standing picture.
const KEEPER = {
  rest: characters.keeper,
  talk: [require("../../../../public/art/sprites/keeper/keeper-talk-1.webp"), require("../../../../public/art/sprites/keeper/keeper-talk-2.webp")],
  yay: [require("../../../../public/art/sprites/keeper/keeper-yay-1.webp"), require("../../../../public/art/sprites/keeper/keeper-yay-2.webp"), require("../../../../public/art/sprites/keeper/keeper-yay-3.webp")],
  oops: [require("../../../../public/art/sprites/keeper/keeper-oops-1.webp"), require("../../../../public/art/sprites/keeper/keeper-oops-2.webp")],
};
const KEEPER_FRAMES = [KEEPER.rest, ...KEEPER.talk, ...KEEPER.yay, ...KEEPER.oops];
/** Talk: 6 fps for 1.5 s, then rest. Yay: 5 fps once, then rest. Oops: 3 fps, holding the last frame. */
const CLIPS: Record<Mood, { frames: number[]; fps: number; loops: number; hold: boolean; still: number }> = {
  idle: { frames: [1, 2], fps: 6, loops: 4, hold: false, still: 0 },
  yay: { frames: [3, 4, 5], fps: 5, loops: 1, hold: false, still: 4 },
  sad: { frames: [6, 7], fps: 3, loops: 1, hold: true, still: 7 },
};

export function KeeperSay({ children, mood = "idle" }: { children: React.ReactNode; mood?: Mood }) {
  const reduced = useReducedMotion();
  const a = useRef(new Animated.Value(0)).current;
  const clip = CLIPS[mood];
  // A clip only starts once his pictures are in (or after 1.5 s), so a first visit never loses the start of the talk.
  const waiting = useRef(new Set(KEEPER_FRAMES.keys())).current;
  const [ready, setReady] = useState(false);
  const loaded = (i: number) => { waiting.delete(i); if (!waiting.size) setReady(true); };
  useEffect(() => { const id = setTimeout(() => setReady(true), 1500); return () => clearTimeout(id); }, []);
  const [shown, setShown] = useState(reduced ? clip.still : 0);
  useEffect(() => {
    if (reduced) { setShown(clip.still); return; }
    if (!ready) return;
    const sequence = Array.from({ length: clip.loops }, () => clip.frames).flat();
    let i = 0;
    setShown(sequence[0]!);
    const timer = setInterval(() => {
      i += 1;
      if (i < sequence.length) setShown(sequence[i]!);
      else { clearInterval(timer); setShown(clip.hold ? sequence[sequence.length - 1]! : 0); }
    }, 1000 / clip.fps);
    return () => clearInterval(timer);
  }, [mood, reduced, ready]);
  useEffect(() => {
    if (reduced || mood === "idle") return;
    a.setValue(0);
    Animated.timing(a, { toValue: 1, duration: mood === "yay" ? 600 : 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
  }, [mood]);
  const yay = mood === "yay";
  const move = { transform: [
    { translateY: a.interpolate({ inputRange: [0, .3, .6, 1], outputRange: yay ? [0, -14, 0, 0] : [0, 4, 0, 0] }) },
  ] };
  return <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
    <Animated.View style={[{ width: 58, height: 80 }, move]}>
      {/* Every frame stays mounted and decoded; only the current one shows. */}
      {KEEPER_FRAMES.map((frame, i) => <Image key={i} source={frame} onLoad={() => loaded(i)} onError={() => loaded(i)} resizeMode="contain" accessibilityIgnoresInvertColors
        style={{ position: "absolute", width: 58, height: 80, opacity: shown === i ? 1 : 0 }} />)}
    </Animated.View>
    <View style={{ flex: 1, marginBottom: 14, backgroundColor: C.white, borderWidth: 2, borderColor: C.line, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 13 }}>
      <View style={{ position: "absolute", left: -8, bottom: 12, width: 12, height: 12, backgroundColor: C.white, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: C.line, transform: [{ rotate: "45deg" }] }} />
      {children}
    </View>
  </View>;
}

/** The bar that slides up under the answers: blue when right, wax when wrong, with Continue. */
export function ResultBar({ ok, title, sub, action, onPress, still }: { ok: boolean; title: string; sub?: string; action: string; onPress: () => void; still?: boolean }) {
  const reduced = useStill(still);
  const a = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.spring(a, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start(); }, []);
  // Reduce Motion turned on mid-slide: jump to the end.
  useEffect(() => { if (reduced) { a.stopAnimation(); a.setValue(1); } }, [reduced]);
  const tone = ok ? LESSON.right : C.wax;
  return <Animated.View accessibilityLiveRegion="polite" style={{ marginHorizontal: -16, marginBottom: -16, marginTop: 4, padding: 16, paddingTop: 14, gap: 12,
    borderBottomLeftRadius: 22, borderBottomRightRadius: 22, backgroundColor: ok ? LESSON.rightBg : LESSON.waxBg,
    opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 22, fontWeight: "900", color: tone }}>{ok ? "✓" : "✕"}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: sans, fontSize: 19, fontWeight: "900", color: ok ? LESSON.rightDark : C.wax }}>{title}</Text>
        {!!sub && <Text style={{ fontFamily: sans, fontSize: 13.5, color: ok ? LESSON.rightDark : LESSON.waxDark }}>{sub}</Text>}
      </View>
    </View>
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ alignItems: "center", justifyContent: "center", minHeight: 50, borderRadius: 16,
      backgroundColor: tone, borderBottomWidth: pressed ? 0 : 4, borderBottomColor: ok ? LESSON.rightDark : LESSON.waxDark, marginTop: pressed ? 4 : 0 })}>
      <Text style={{ fontFamily: sans, fontSize: 16, fontWeight: "800", letterSpacing: .4, color: C.white }}>{action}</Text>
    </Pressable>
  </Animated.View>;
}

const CONFETTI = [C.brass, C.blue, C.wax, LESSON.blue2, "#E0B43C", C.plum];
/** Confetti over the card; a new `shot` value drops another handful. */
export function Confetti({ shot, width, count = 18, still }: { shot: number; width: number; count?: number; still?: boolean }) {
  const reduced = useStill(still);
  const fall = useRef(new Animated.Value(0)).current;
  // The pieces for this shot are made during render, so the first burst never waits for another render.
  const bits = useMemo(() => Array.from({ length: shot ? count : 0 }, (_, i) => ({ x: Math.random() * width, d: .55 + Math.random() * .45, r: 360 + Math.random() * 540, c: CONFETTI[i % CONFETTI.length], w: 6 + Math.random() * 4 })), [shot]);
  useEffect(() => {
    if (!shot || reduced) return;
    fall.setValue(0);
    Animated.timing(fall, { toValue: 1, duration: 1400, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [shot]);
  useEffect(() => { if (reduced) fall.stopAnimation(); }, [reduced]);
  if (!shot || reduced) return null;
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
    {bits.map((b, i) => <Animated.View key={`${shot}-${i}`} style={{ position: "absolute", top: -12, left: b.x, width: b.w, height: b.w * 1.5, borderRadius: 2, backgroundColor: b.c,
      opacity: fall.interpolate({ inputRange: [0, .85, 1], outputRange: [1, 1, 0] }),
      transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [0, 700 * b.d] }) }, { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.r}deg`] }) }] }} />)}
  </View>;
}

/** The flame and "N in a row" once two answers in a row are right. */
export function Combo({ n, label }: { n: number; label: string }) {
  if (n < 2) return null;
  return <View accessibilityRole="text" accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "center", gap: 3, height: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: "rgba(246,248,251,.94)" }}>
    <Text style={{ fontSize: 13, color: "#E08A3C" }}>🔥</Text>
    <Text style={{ fontFamily: sans, fontSize: 13, fontWeight: "900", color: C.brass }}>{label}</Text>
  </View>;
}

/** "Arrived!" lands like a stamp over a burst of light, then calls onDone. */
export function ArrivalStamp({ title, place, onDone, still }: { title: string; place: string; onDone: () => void; still?: boolean }) {
  const reduced = useStill(still);
  const a = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduced) { const id = setTimeout(onDone, 500); return () => clearTimeout(id); }
    Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 550, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }),
      Animated.delay(450),
      Animated.timing(out, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => onDone());
  }, []);
  // Reduce Motion turned on mid-stamp: stop (which finishes the sequence and calls onDone) and show it still.
  useEffect(() => { if (reduced) { a.stopAnimation(); out.stopAnimation(); a.setValue(1); out.setValue(1); } }, [reduced]);
  return <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", opacity: out }}>
    {!reduced && <Animated.Image source={lightBurst} resizeMode="contain" style={{ position: "absolute", width: 420, height: 420,
      opacity: a.interpolate({ inputRange: [0, .3, 1], outputRange: [0, 1, .5] }),
      transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [.3, 1.1] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "30deg"] }) }] }} />}
    <Animated.View style={{ alignItems: "center", opacity: reduced ? 1 : a.interpolate({ inputRange: [0, .4, 1], outputRange: [0, 1, 1] }),
      transform: [{ scale: reduced ? 1 : a.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] }}>
      <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 44, fontWeight: "900", letterSpacing: 4, color: C.blue, textShadowColor: C.white, textShadowRadius: 18, textShadowOffset: { width: 0, height: 3 } }}>{title}</Text>
      <Text style={{ marginTop: 10, backgroundColor: C.white, borderRadius: 999, overflow: "hidden", paddingHorizontal: 14, paddingVertical: 5, fontFamily: sans, fontSize: 14, fontWeight: "700", color: C.ink }}>{place}</Text>
    </Animated.View>
  </Animated.View>;
}

export type Reward = { key: string; rarity: Rarity; image?: ImageSourcePropType; icon?: React.ReactNode; name: string; sub: string };
/** Rewards pop up one after another in rarity boxes. */
export function RewardBoxes({ items, still }: { items: Reward[]; still?: boolean }) {
  const reduced = useStill(still);
  // One value per reward, so a reward that arrives later (the streak, after the day refreshes) pops in on its own.
  const vals = useRef(new Map<string, Animated.Value>()).current;
  const pops = items.map((r) => { let v = vals.get(r.key); if (!v) { v = new Animated.Value(reduced ? 1 : 0); vals.set(r.key, v); } return v; });
  const started = useRef(new Set<string>()).current;
  const keys = items.map((r) => r.key).join();
  useEffect(() => {
    const waiting = items.filter((r) => !started.has(r.key)).map((r) => { started.add(r.key); return vals.get(r.key)!; });
    if (reduced) { waiting.forEach((p) => p.setValue(1)); return; }
    Animated.stagger(180, waiting.map((p) => Animated.spring(p, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }))).start();
  }, [keys]);
  useEffect(() => { if (reduced) pops.forEach((p) => { p.stopAnimation(); p.setValue(1); }); }, [reduced]);
  return <View style={{ flexDirection: "row", justifyContent: "center", gap: 10 }}>
    {items.map((r, i) => <Animated.View key={r.key} accessibilityRole="text" accessibilityLabel={`${r.name} ${r.sub}`} style={{ width: 92, borderRadius: 14, borderWidth: 3, borderColor: RARITY[r.rarity].line,
      backgroundColor: RARITY[r.rarity].bg, paddingVertical: 8, paddingHorizontal: 6, alignItems: "center",
      opacity: pops[i], transform: [{ translateY: pops[i].interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }, { scale: pops[i].interpolate({ inputRange: [0, 1], outputRange: [.6, 1] }) }] }}>
      <View style={{ height: 52, alignItems: "center", justifyContent: "center" }}>
        {r.image ? <Image source={r.image} resizeMode="contain" style={{ width: 56, height: 48 }} accessibilityIgnoresInvertColors /> : r.icon}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 12, fontWeight: "700", color: C.ink }}>{r.name}</Text>
      <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{r.sub}</Text>
    </Animated.View>)}
  </View>;
}

const CHEST = require("../../../../public/art/vessels/vessel-treasure-chest-chest.webp");
const LID = require("../../../../public/art/vessels/vessel-treasure-chest-lid.webp");

/**
 * The whole-screen reward from the city-colour demo: a navy night with turning light rays, a big brass title that
 * stamps in, confetti over everything, and the drops popping up in rarity boxes. With `chest`, a treasure chest
 * shakes until you tap it; its lid flies off in a glow and the drops come out. Buttons appear once the drops land.
 */
export function ChestReward({ small, title, items, chest, tapLabel, actions, still }: {
  small: string; title: string; items: Reward[]; chest?: boolean; tapLabel?: string;
  actions: { label: string; onPress: () => void; ghost?: boolean }[]; still?: boolean;
}) {
  const reduced = useStill(still);
  const { width } = useWindowDimensions();
  const [open, setOpen] = React.useState(!chest), [ready, setReady] = React.useState(false), [shot, setShot] = React.useState(1);
  const spin = useRef(new Animated.Value(0)).current, stampIn = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current, lid = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    const rays = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 18000, easing: Easing.linear, useNativeDriver: true }));
    rays.start();
    Animated.spring(stampIn, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
    return () => rays.stop();
  }, [reduced]);
  useEffect(() => {
    if (open || reduced) return;
    const wiggle = Animated.loop(Animated.sequence([-1, 1, -1, 1, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 70, useNativeDriver: true })).concat([Animated.delay(500)])));
    wiggle.start();
    return () => wiggle.stop();
  }, [open, reduced]);
  // The drops land, then the buttons come up (the demo waits about a second).
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setReady(true), reduced ? 0 : 250 + items.length * 180 + 400);
    return () => clearTimeout(t);
  }, [open]);
  const tap = () => {
    if (open) return;
    shake.stopAnimation(); shake.setValue(0);
    setShot((n) => n + 1);
    if (reduced) { lid.setValue(1); setOpen(true); return; }
    Animated.timing(lid, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
    setTimeout(() => setOpen(true), 180);
  };
  return <View accessibilityViewIsModal style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", padding: 20 }}>
    <Svg pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
      <Defs><RadialGradient id="night" cx="50%" cy="38%" r="70%"><Stop offset="0" stopColor="#2c4c7c" /><Stop offset=".7" stopColor={C.ink} /></RadialGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#night)" />
    </Svg>
    <Animated.Image pointerEvents="none" source={lightBurst} resizeMode="contain" style={{ position: "absolute", top: "4%", width: 560, height: 560, opacity: .5,
      transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }} />
    <Animated.View style={{ alignItems: "center", opacity: stampIn, transform: [{ scale: stampIn.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] }}>
      <Text style={{ fontFamily: sans, fontSize: 16, fontWeight: "900", letterSpacing: 4, color: C.white, marginBottom: 6 }}>{small}</Text>
      <Text style={{ fontFamily: serif, fontSize: 46, fontWeight: "900", color: C.brass, textShadowColor: "#6b5224", textShadowOffset: { width: 0, height: 5 }, textShadowRadius: 0, textAlign: "center" }}>{title}</Text>
    </Animated.View>
    {chest && <Pressable accessibilityRole="button" accessibilityLabel={tapLabel} onPress={tap} style={{ width: 170, height: 150, marginTop: 24, marginBottom: 8 }}>
      <Animated.View pointerEvents="none" style={{ position: "absolute", top: -60, left: -60, right: -60, bottom: -60, opacity: lid, transform: [{ scale: lid.interpolate({ inputRange: [0, 1], outputRange: [.6, 1] }) }] }}>
        <Svg width="100%" height="100%"><Defs><RadialGradient id="glow" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFE296" stopOpacity=".9" /><Stop offset=".6" stopColor="#FFE296" stopOpacity="0" /></RadialGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#glow)" /></Svg>
      </Animated.View>
      <Animated.View style={{ flex: 1, transform: [{ rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ["-5deg", "5deg"] }) }] }}>
        <Image source={CHEST} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%" }} />
        <Animated.Image source={LID} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%", opacity: lid.interpolate({ inputRange: [0, .7, 1], outputRange: [1, .6, 0] }),
          transform: [{ translateY: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -70] }) }, { rotate: lid.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-14deg"] }) }] }} />
      </Animated.View>
    </Pressable>}
    {chest && !open && <Text style={{ fontFamily: sans, fontSize: 13, color: C.white, opacity: .7, marginTop: 4 }}>{tapLabel}</Text>}
    <View style={{ minHeight: 132, marginTop: chest ? 6 : 26, marginBottom: 18, justifyContent: "center" }}>{open && <RewardBoxes items={items} still={reduced} />}</View>
    <View style={{ width: "100%", maxWidth: 320, gap: 10, opacity: ready ? 1 : 0 }} pointerEvents={ready ? "auto" : "none"}>
      {actions.map((a) => <Pressable key={a.label} accessibilityRole="button" onPress={a.onPress} style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 16, alignItems: "center",
        backgroundColor: a.ghost ? "transparent" : C.brass, borderWidth: a.ghost ? 2 : 0, borderColor: "rgba(255,255,255,.35)",
        borderBottomWidth: a.ghost ? 2 : 4, borderBottomColor: a.ghost ? "rgba(255,255,255,.35)" : "#8a6a2e", transform: [{ translateY: pressed ? 2 : 0 }] })}>
        <Text style={{ fontFamily: sans, fontSize: 16, fontWeight: "800", color: a.ghost ? C.white : C.ink }}>{a.label}</Text>
      </Pressable>)}
    </View>
    {open && <Confetti shot={shot} width={width} count={40} still={reduced} />}
  </View>;
}
