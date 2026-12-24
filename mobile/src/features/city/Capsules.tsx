// The city's six capsules, each on its own small stand that goes from stone to gold with the level. The bar under each
// one fills with the copies you have: blue on the way, a quiet green when it can level up, gold at the top.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { Vessel } from "../../components/Vessel";
import { useLanguage } from "../../i18n";
import { canRaise, stepCopies, TOP_LEVEL, waitsForOthers, type CityCapsule, type CityState } from "../../services/cityLevels";
import { C, sans, serif } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import type { VesselKind } from "../../vesselArt";
import { useCityText } from "./cityStrings";

export const useNameOf = () => { const { t } = useLanguage(); return (id: string) => t(`shop.vessel.${id}`); };

const SIDE = ["#A3A8AE", "#B9824F", "#7FA362", "#4F8F88", "#8A6BB0", "#C28F2C"], TOP = ["#E3E4E3", "#EFCDA4", "#CFE3B4", "#B4DBD3", "#DCCDF0", "#FFE59A"];
/** The stand: one ledge more for every other level, flowers from level 3 and gold at the top. */
function Stand({ level, width }: { level: number; width: number }) {
  return <Svg width={width} height={width * .36} viewBox="0 6 100 36">
    <Ellipse cx={50} cy={29} rx={48} ry={12.5} fill="#16263F" opacity={.16} />
    <Ellipse cx={50} cy={25} rx={45} ry={12.5} fill={SIDE[level - 1]} />
    <Ellipse cx={50} cy={19} rx={45} ry={12.5} fill={TOP[level - 1]} stroke="#16263F" strokeOpacity={.22} />
    <Ellipse cx={50} cy={18.5} rx={35} ry={8.6} fill="none" stroke={SIDE[level - 1]} strokeOpacity={.55} strokeWidth={1.6} />
    {level > 2 && [[9, 23], [91, 23], [22, 30], [78, 30]].slice(0, level > 3 ? 4 : 2).map(([x, y], i) => <G key={i}>
      <Circle cx={x} cy={y} r={5.4} fill="#6E9E5C" /><Circle cx={x! - 1.6} cy={y! - 1.8} r={2.3} fill={["#F08C8C", "#FFD66E", "#FFFFFF", "#F08C8C"][i]} />
    </G>)}
  </Svg>;
}

const web = Platform.OS === "web";
/** 0 to 1 again and again while `on`; still at `rest` otherwise and with Reduce Motion. */
function useLoop(on: boolean, ms: number, rest: number, wait = 0) {
  const reduced = useReducedMotion(), v = useRef(new Animated.Value(rest)).current;
  useEffect(() => {
    if (!on || reduced) { v.setValue(rest); return; }
    const to = (toValue: number) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: !web });
    v.setValue(0);
    const a = Animated.loop(Animated.sequence([to(1), to(0)])), id = setTimeout(() => a.start(), wait);
    return () => { clearTimeout(id); a.stop(); };
  }, [on, reduced]);
  return v;
}

// Quiet on the map: soft colours, a thin line and a small flat arrow.
const BAR = {
  filling: { fill: "#86ABD0", arrow: "#4F7FAF" },
  full: { fill: "#8DB596", arrow: "#5F9070" },
  top: { fill: "#E3CB97", arrow: "#96691B" },
};
function Arrow({ size, color }: { size: number; color: string }) {
  const d = "M12 3 20 12h-4.500v9h-7v-9H4Z";
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d={d} fill={C.white} stroke={C.white} strokeWidth={6} strokeLinejoin="round" />
    <Path d={d} fill={color} stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </Svg>;
}

/** The copies you have towards the next level; `need` is null at the top level. New ones run into the bar; full, it turns green and glows softly. */
export function CopyBar({ have, need, calm, big }: { have: number; need: number | null; /** Full, but the other capsules come first: no glow. */ calm?: boolean; /** In the popup, with the numbers. */ big?: boolean }) {
  const x = useCityText(), reduced = useReducedMotion(), top = need === null, h = big ? 24 : top ? 13 : 9, share = top ? 1 : Math.min(1, have / need), full = share >= 1;
  const fill = useRef(new Animated.Value(share)).current;
  const [there, setThere] = useState(true);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced) { fill.setValue(share); setThere(true); return; }
    setThere(false);
    const a = Animated.timing(fill, { toValue: share, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start(({ finished }) => { if (finished) setThere(true); });
    return () => a.stop();
  }, [share, reduced]);
  // Green only once the fill has arrived.
  const look = top ? BAR.top : full && there ? BAR.full : BAR.filling, shine = !top && full && there && !calm, glow = useLoop(shine, 1700, 1);
  return <View style={{ alignSelf: "stretch", height: big ? 24 : 13, flexDirection: "row", alignItems: "center", gap: big ? 8 : 2 }} accessibilityRole="progressbar" accessibilityValue={top ? { text: x.max } : { min: 0, max: need, now: Math.min(have, need) }}>
    {!top && <Arrow size={big ? 20 : 11} color={look.arrow} />}
    <View style={{ flex: 1, height: h }}>
      {shine && <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: h, backgroundColor: look.fill, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [.15, .9] }),
        ...(web ? { boxShadow: "0 0 7px 2px rgba(141,181,150,.85)" } : { shadowColor: "#8DB596", shadowOpacity: .9, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } }) }} />}
      <View style={{ flex: 1, borderRadius: h / 2, borderWidth: 1, borderColor: "rgba(22,38,63,.45)", backgroundColor: C.white, overflow: "hidden", justifyContent: "center" }}>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: h / 2, width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }), backgroundColor: look.fill }} />
        {(big || top) && <Text numberOfLines={1} style={{ textAlign: "center", fontFamily: big ? serif : sans, fontWeight: "600", fontSize: big ? 14 : 9, lineHeight: big ? 20 : 11, color: C.ink, fontVariant: ["tabular-nums"] }}>{top ? x.max : `${have}/${need}`}</Text>}
      </View>
    </View>
  </View>;
}

/** A capsule on its stand, with its level. */
export function StandingCapsule({ capsule, width, on, ready, turn = 0 }: { capsule: CityCapsule; width: number; /** It has just risen. */ on?: boolean; /** It can level up. */ ready?: boolean; /** Its place in the row, so the six don't move as one. */ turn?: number }) {
  // The drawings have clear space around them, so the art is wider than its stand.
  const { level } = capsule, art = width * (1.05 + level * .03), stand = width * .36;
  // It floats slowly over its stand, a little higher when it can level up; its shadow softens as it rises.
  const float = useLoop(true, 2600, 0, turn * 420), rise = width * (ready ? .1 : .045);
  return <View style={{ width, height: width * 1.24, alignItems: "center", justifyContent: "flex-end" }}>
    <Stand level={level} width={width} />
    <Animated.View pointerEvents="none" style={{ position: "absolute", bottom: stand * .5, width: width * .5, height: width * .11, borderRadius: width, backgroundColor: C.ink, opacity: float.interpolate({ inputRange: [0, 1], outputRange: [.3, .12] }), transform: [{ scale: float.interpolate({ inputRange: [0, 1], outputRange: [1, .8] }) }] }} />
    <View style={{ position: "absolute", bottom: stand * .52 - art * .1 }}><Pop on={!!on}><Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) }] }}><Vessel kind={capsule.vessel_id as VesselKind} size={art} idle /></Animated.View></Pop></View>
    <View style={{ position: "absolute", left: 0, bottom: stand * .1, minWidth: width * .34, height: width * .34, borderRadius: width * .11, borderWidth: 1.5, borderColor: C.white, alignItems: "center", justifyContent: "center", backgroundColor: level >= TOP_LEVEL ? "#A8741A" : C.blue }}>
      <Text style={{ fontFamily: sans, fontWeight: "800", fontSize: width * .21, lineHeight: width * .28, color: C.white }}>{level}</Text>
    </View>
  </View>;
}
/** A capsule that has just risen settles into place once. */
function Pop({ on, children }: { on: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (!on || reduced) return; v.setValue(.82); Animated.spring(v, { toValue: 1, friction: 9, tension: 40, useNativeDriver: Platform.OS !== "web" }).start(); }, [on]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

export const ROW_HEIGHT = 86;
/** The six in one row. Tapping one opens its popup; a friend's are only to look at. */
export function CapsuleRow({ city, game }: { city: CityState; game?: { open: (vessel: string) => void; rose: string | null } }) {
  const x = useCityText(), nameOf = useNameOf();
  return <View style={{ flexDirection: "row", justifyContent: "space-between", height: game ? ROW_HEIGHT : ROW_HEIGHT - 16 }}>
    {city.capsules.map((c, i) => {
      const need = stepCopies(city, c), have = c.copies ?? 0, calm = waitsForOthers(city, c), ready = !!game && canRaise(city, c);
      return <Pressable key={c.vessel_id} accessibilityRole={game ? "button" : "image"} disabled={!game} onPress={() => game?.open(c.vessel_id)}
        accessibilityLabel={[x.capsule(nameOf(c.vessel_id), x.level(c.level)), !!game && (need === null ? x.max : `${have} / ${need}`), ready && x.ready].filter(Boolean).join(", ")}
        style={({ pressed }) => ({ width: "14.6%", maxWidth: 62, alignItems: "center", gap: 4, transform: [{ scale: pressed ? .93 : 1 }] })}>
        <StandingCapsule capsule={c} width={54} on={game?.rose === c.vessel_id} ready={ready} turn={i} />
        {!!game && <CopyBar have={have} need={need} calm={calm} />}
      </Pressable>;
    })}
  </View>;
}
