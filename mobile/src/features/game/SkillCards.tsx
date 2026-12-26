// F3 skill cards (docs/design/fight-system.md, "Skill cards"): the deal between dungeon stages and the cards held during a fight.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { useLanguage } from "../../i18n";
import { C, sans, serif } from "../../theme";
import { cardLevel, type CardId, type Cards } from "./dodgeFightRules";
import cardStrings from "./cardStrings";

const CREAM = "#FFF8E6";
const BRASS = "#C9A15A";

/** The card's badge, drawn in code: a curving ball for Homing, chevrons, a diamond, a cross and a hexagon. */
export function CardIcon({ id, size }: { id: CardId; size: number }) {
  const line = { stroke: CREAM, strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    {id === "homing" && <>
      <Circle cx={16} cy={8} r={5} {...line} />
      <Circle cx={16} cy={8} r={1.7} fill={CREAM} />
      <Path d="M4 21 C4 14 7 11.5 11 11.5" {...line} />
      <Path d="M8.6 9.2 L11 11.5 L8.6 13.8" {...line} />
    </>}
    {id === "frequent" && <>
      <Path d="M4.5 6 L10.5 12 L4.5 18" {...line} strokeWidth={2.6} />
      <Path d="M12.5 6 L18.5 12 L12.5 18" {...line} strokeWidth={2.6} />
    </>}
    {id === "hard" && <Path d="M12 2.8 L20.5 12 L12 21.2 L3.5 12 Z" fill={CREAM} />}
    {id === "restore" && <Path d="M9.4 3.5 H14.6 V9.4 H20.5 V14.6 H14.6 V20.5 H9.4 V14.6 H3.5 V9.4 H9.4 Z" fill={CREAM} />}
    {id === "shield" && <Path d="M12 2.8 L20 7.4 V16.6 L12 21.2 L4 16.6 V7.4 Z" {...line} fill="rgba(255,248,230,.25)" />}
  </Svg>;
}

/** The navy face lit from the top, behind everything else on the card. */
function Face({ id }: { id: string }) {
  return <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
    <Defs>
      <RadialGradient id={id} cx="50%" cy="30%" rx="120%" ry="70%">
        <Stop offset="0" stopColor="#3E6D9C" />
        <Stop offset=".55" stopColor="#24486F" />
        <Stop offset="1" stopColor={C.ink} />
      </RadialGradient>
    </Defs>
    <Rect width={100} height={100} fill={`url(#${id})`} />
  </Svg>;
}

/** One card: a navy face, a brass frame, an icon medallion, a name strip and a Lv tab. Under the name, what it does in two or three words. */
function SkillCard({ id, level, width }: { id: CardId; level: number; width: number }) {
  const { language } = useLanguage();
  const { name, short } = cardStrings[language].cards[id];
  const medal = width * .52;
  return <View style={[styles.card, { width, height: width / .68 }]}>
    <Face id={`card-${id}`} />
    <View style={styles.lvTab}><Text allowFontScaling={false} style={styles.lvText}>Lv {level}</Text></View>
    <View style={[styles.medal, { width: medal, height: medal, borderRadius: medal / 2 }]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={`medal-${id}`} cx="40%" cy="35%" r="65%">
            <Stop offset="0" stopColor="#6FA6DA" />
            <Stop offset=".6" stopColor={C.blue} />
            <Stop offset="1" stopColor="#1C3D60" />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill={`url(#medal-${id})`} />
      </Svg>
      <View><CardIcon id={id} size={medal * .56} /></View>
    </View>
    <View style={styles.name}>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={styles.nameText}>{name}</Text>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={styles.short}>{short(level)}</Text>
    </View>
  </View>;
}

/** Three cards deal in one at a time. One tap picks: the card presses in and glows while the others fall away (0.26 s).
 * Holding a card shows its one-line effect. */
export function CardDeal({ offers, cards, reduced, onPick }: { offers: CardId[]; cards: Cards; reduced: boolean; onPick: (id: CardId) => void }) {
  const { language } = useLanguage();
  const t = cardStrings[language];
  const [picked, setPicked] = useState<CardId | null>(null);
  const [detail, setDetail] = useState<CardId | null>(null);
  const [width, setWidth] = useState(0);
  const deal = useRef(offers.map(() => new Animated.Value(reduced ? 1 : 0))).current;
  const pick = useRef(new Animated.Value(0)).current;
  const done = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!reduced) Animated.stagger(80, deal.map((v) => Animated.timing(v, { toValue: 1, duration: 380, easing: Easing.bezier(.2, .9, .3, 1.25), useNativeDriver: true }))).start();
    return () => { if (done.current) clearTimeout(done.current); };
  }, [deal, reduced]);
  const choose = (id: CardId) => {
    if (picked) return;
    setPicked(id);
    setDetail(null);
    Animated.timing(pick, { toValue: 1, duration: reduced ? 0 : 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    done.current = setTimeout(() => onPick(id), 260);
  };
  const cardWidth = Math.min(108, (width - 20) / 3);
  const shown = detail ?? picked;
  return <View style={styles.overlay} accessibilityViewIsModal>
    <View style={styles.deal} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text accessibilityRole="header" style={styles.title}>{t.pick}</Text>
      {width > 0 && <View style={styles.row}>
        {offers.map((id, i) => {
          const level = cardLevel(cards, id) + 1;
          const mine = picked === id;
          const lift = pick.interpolate({ inputRange: [0, .4, 1], outputRange: mine ? [0, -10, -8] : [0, 10, 24] });
          const scale = pick.interpolate({ inputRange: [0, .4, 1], outputRange: mine ? [1, 1.1, 1.06] : [1, .95, .9] });
          const opacity = picked && !mine ? pick.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1;
          const enter = deal[i];
          return <Animated.View key={id} style={[mine && styles.glow, { opacity: Animated.multiply(enter, opacity as Animated.Value) as unknown as number, transform: [
            { translateY: Animated.add(enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }), picked ? lift : 0) },
            { scale: picked ? scale : enter.interpolate({ inputRange: [0, 1], outputRange: [.8, 1] }) },
            { rotateY: enter.interpolate({ inputRange: [0, 1], outputRange: ["80deg", "0deg"] }) },
          ] }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t.cards[id].name} Lv ${level}. ${t.cards[id].effect(level)}`}
              disabled={!!picked} onPress={() => choose(id)} onLongPress={() => setDetail(id)} onPressOut={() => setDetail((d) => d === id && !picked ? null : d)}
              delayLongPress={300}>
              <SkillCard id={id} level={level} width={cardWidth} />
            </Pressable>
          </Animated.View>;
        })}
      </View>}
      <Text style={[styles.effect, !detail && { opacity: 0 }]}>{shown ? t.cards[shown].effect(cardLevel(cards, shown) + 1) : " "}</Text>
    </View>
  </View>;
}

/** The cards held this run, small at the top of the fight. Tapping one shows what it does. */
export function CardChips({ cards }: { cards: Cards }) {
  const { language } = useLanguage();
  const t = cardStrings[language];
  const [open, setOpen] = useState<CardId | null>(null);
  const held = (Object.keys(cards) as CardId[]).filter((id) => cardLevel(cards, id) > 0);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setOpen(null), 2200);
    return () => clearTimeout(timer);
  }, [open]);
  if (!held.length) return null;
  return <View pointerEvents="box-none" style={styles.chips}>
    <View pointerEvents="box-none" style={styles.chipRow}>
      {held.map((id) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${t.cards[id].name} Lv ${cardLevel(cards, id)}`}
        onPress={() => setOpen(open === id ? null : id)} style={styles.chip}>
        <CardIcon id={id} size={18} />
        <Text allowFontScaling={false} style={styles.chipLv}>{cardLevel(cards, id)}</Text>
      </Pressable>)}
    </View>
    {open && <Text style={styles.chipTip}>{t.cards[open].name} · {t.cards[open].effect(cardLevel(cards, open))}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 6, backgroundColor: "rgba(22,38,63,.55)", alignItems: "center", justifyContent: "center", padding: 14 },
  deal: { width: "100%", maxWidth: 360, alignItems: "center", gap: 16 },
  title: { fontFamily: serif, fontSize: 22, fontWeight: "700", color: CREAM, textAlign: "center",
    textShadowColor: C.ink, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 },
  row: { flexDirection: "row", gap: 10, justifyContent: "center" },
  card: { borderRadius: 12, borderWidth: 3, borderColor: BRASS, overflow: "hidden", alignItems: "center", justifyContent: "space-between",
    shadowColor: C.ink, shadowOpacity: .45, shadowRadius: 8, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  glow: { shadowColor: "#E9C96A", shadowOpacity: .9, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 12, borderRadius: 12 },
  lvTab: { paddingHorizontal: 9, paddingVertical: 2, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: "#E2C27F" },
  lvText: { fontFamily: sans, fontSize: 11, fontWeight: "700", color: C.ink },
  medal: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: BRASS, overflow: "hidden" },
  name: { alignSelf: "stretch", marginHorizontal: 6, marginBottom: 8, paddingVertical: 5, paddingHorizontal: 2, borderRadius: 6, overflow: "hidden", backgroundColor: "rgba(10,20,40,.45)" },
  nameText: { textAlign: "center", fontFamily: sans, fontSize: 12, fontWeight: "700", color: CREAM },
  short: { textAlign: "center", fontFamily: sans, fontSize: 11, color: "#E2C27F" },
  effect: { minHeight: 34, fontFamily: sans, fontSize: 13, color: CREAM, textAlign: "center",
    textShadowColor: C.ink, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  chips: { alignItems: "flex-end", gap: 4 },
  chipRow: { flexDirection: "row", gap: 5 },
  chip: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.ink, borderWidth: 1.5, borderColor: BRASS },
  chipLv: { position: "absolute", right: -3, bottom: -3, minWidth: 14, height: 14, borderRadius: 7, overflow: "hidden", textAlign: "center",
    fontFamily: sans, fontSize: 9, lineHeight: 14, fontWeight: "700", color: C.ink, backgroundColor: "#E2C27F" },
  chipTip: { maxWidth: 240, fontFamily: sans, fontSize: 12, color: C.white, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12,
    overflow: "hidden", backgroundColor: "rgba(22,38,63,.85)", textAlign: "right" },
});
