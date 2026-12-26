// Your city inside Today's Hunt: the hunt pays gold coins, and the city's six capsules stand in a row on its card and on
// the hunt's result. Tapping one opens a popup to level it up; the map underneath (cityLayers.ts) changes with it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useFocusEffect } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { characters } from "../../art/manifest";
import { figureFor, walkFor } from "../../components/Figure";
import { haptics } from "../../components/haptics";
import { canRaise, CITY_LEVELS, CITY_LEVELS_SAMPLE, CityError, cityLevel, cityLevels, cityPeople, earnSample, FIRST_LEVEL, LEVEL_CITIES, stepCopies, stepCost, waitsForOthers, type CityCapsule, type CityState } from "../../services/cityLevels";
import { CITIES } from "../../services/cityPuzzle";
import { COINS } from "../../services/waxBalls";
import { C, sans, serif, shadows, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { assetUri, type LiveMapHandle } from "../journey/live/types";
import { CoinCount, Confetti, Night, NightButton, Pill, Sheet } from "../stickers/StickerBits";
import { CopyBar, StandingCapsule, useNameOf } from "./Capsules";
import type { CityPaint } from "./cityLayers";
import { useCityText } from "./cityStrings";

const FIGURES = Object.keys(characters.figures);

/** What the live map draws for this city. */
export function useCityPaint(city: CityState | null): Omit<CityPaint, "show"> | null {
  return useMemo(() => {
    const at = city && CITIES.find((c) => c.id === city.city_id);
    return at ? { lat: at.lat, lng: at.lng, levels: city.capsules.map((c) => c.level - FIRST_LEVEL),
      // One more of us on the streets for every two levels.
      people: FIGURES.slice(0, Math.ceil(cityPeople(city) / 40)).map((id) => { const a = { set: "illus", id }; return { figure: assetUri(figureFor(a)), walk: assetUri(walkFor(a)) }; }),
    } : null;
  }, [city]);
}

export type CityGame = {
  city: CityState;
  /** Opens a capsule's popup. */ open: (vessel: string) => void;
  /** The capsule that has just risen. */ rose: string | null;
  /** The hunt's chest was opened: count its coins. */ collected: () => void;
};
type Popup = { busy: boolean; note: string; raise: (vessel: string) => void };

/** The cities and where their levels live. The demo (features/demo) brings its own. */
const LIVE = { ids: LEVEL_CITIES, mine: cityLevels.mine, raise: cityLevels.raise };
/** Every city you can hunt in; `shown` is the one on the map. A city that hasn't loaded falls back to a plain Today's Hunt. */
export function useCityGame(map: React.RefObject<LiveMapHandle | null>, userId: string, shown: string | null, levels: typeof LIVE = LIVE) {
  const x = useCityText();
  const reduced = useReducedMotion();
  const [cities, setCities] = useState<Record<string, CityState>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [rose, setRose] = useState<string | null>(null);
  const [risen, setRisen] = useState<number | null>(null);
  const [shot, setShot] = useState(0);
  const alive = useRef(true);
  /** The try under way: a retry after a lost answer sends the same id, so it is never paid twice. */
  const request = useRef<{ key: string; id: string } | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // An answer asked for before a level-up must not put the old level back.
  const asked = useRef(0);
  const load = useCallback(() => {
    const ask = ++asked.current;
    if (!CITY_LEVELS || !userId) { setCities({}); return; }
    for (const id of levels.ids) void levels.mine(id).then((c) => { if (alive.current && ask === asked.current) setCities((all) => ({ ...all, [id]: c })); }, () => {});
  }, [userId]);
  useFocusEffect(load);
  const city = (shown && cities[shown]) || null;
  const paint = useCityPaint(city);
  useEffect(() => { setOpen(null); }, [shown]);

  const raise = async (vessel: string) => {
    const capsule = city?.capsules.find((c) => c.vessel_id === vessel);
    if (!city || !capsule || busy) return;
    const before = cityLevel(city), key = `${city.city_id}:${vessel}:${capsule.level}`;
    if (request.current?.key !== key) request.current = { key, id: cityLevels.newRequest() };
    setBusy(true); setNote("");
    try {
      const next = await levels.raise(city.city_id, vessel, request.current.id);
      if (!alive.current) return;
      request.current = null;
      asked.current++;
      setOpen(null);
      const later = (ms: number, what: () => void) => setTimeout(() => { if (alive.current) what(); }, reduced ? 0 : ms);
      // The popup goes first, so the colour is seen spreading through the streets.
      later(350, () => {
        // One purse for every city.
        setCities((all) => Object.fromEntries(Object.entries({ ...all, [next.city_id]: next }).map(([id, c]) => [id, { ...c, coins: next.coins }])));
        setRose(vessel); setShot((n) => n + 1); void haptics.success(); setBusy(false);
        if (cityLevel(next) > before) later(1700, () => setRisen(cityLevel(next)));
      });
    } catch (e) {
      if (!alive.current) return;
      void haptics.warn(); setBusy(false); setNote(x.failed);
      // The server knows better than this screen did: show its numbers.
      if (e instanceof CityError && e.code !== "unknown") { request.current = null; load(); }
    }
  };
  const gameOf = (id: string): CityGame | null => cities[id] ? { city: cities[id], rose: id === shown ? rose : null, collected: load,
    open: (v) => { if (busy) return; void haptics.tap(); setNote(""); setRose(null); setOpen(v); } } : null;
  return {
    gameOf, paint, coins: city?.coins,
    /** Development only: tapping your coins counts as finishing one more hunt here, to watch the bars fill. */
    oneMoreHunt: CITY_LEVELS_SAMPLE && city ? () => { earnSample(COINS.todaysHunt, city.city_id); void haptics.success(); load(); } : undefined,
    overlay: city && <CityOverlay city={city} popup={{ busy, note, raise: (v) => void raise(v) }} open={open} onClose={() => { if (!busy) setOpen(null); }} risen={risen} shot={shot} reduced={reduced}
      onReveal={() => { const level = risen; setRisen(null); if (level !== null) map.current?.motion({ type: "cityReveal", level: level - FIRST_LEVEL }); }} />,
  };
}

/** Your gold coins, at the top right. */
export function CoinChip({ coins, onPress }: { coins: number; onPress?: () => void }) {
  return <Pressable disabled={!onPress} onPress={onPress} style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: "center", backgroundColor: "rgba(246,248,251,.94)", ...shadows.card }}><CoinCount n={coins} /></Pressable>;
}

/** The city's level on a blue shield; the large one says so in words too. */
export function LevelBadge({ level, large }: { level: number; large?: boolean }) {
  const x = useCityText(), w = large ? 58 : 34, h = large ? 66 : 38;
  return <View accessible accessibilityLabel={x.level(level)} style={{ width: w, height: h, alignItems: "center", justifyContent: "center", paddingBottom: large ? 9 : 2 }}>
    <Svg width={w} height={h} viewBox="0 0 34 38" style={{ position: "absolute" }}>
      <Path d="M17 1.500 32.500 6v19.500L17 36.500 1.500 25.500V6Z" fill={C.blue} stroke={C.blue} strokeWidth={2} strokeLinejoin="round" />
      {large && <Path d="M17 4 30 7.700v16.500L17 33.500 4 24.200V7.700Z" fill="none" stroke={C.brass} strokeWidth={.8} strokeLinejoin="round" />}
    </Svg>
    {large && <Text style={{ fontFamily: sans, fontWeight: "600", fontSize: 10, lineHeight: 13, color: "#DCE6F2" }}>{x.levelWord}</Text>}
    <Text style={{ fontFamily: serif, fontWeight: "700", fontSize: large ? 27 : 19, lineHeight: large ? 30 : 26, color: C.white }}>{level}</Text>
  </View>;
}

/** A tapped capsule, and the moment the whole city reaches a new level. */
function CityOverlay({ city, popup, open, onClose, risen, onReveal, shot, reduced }: { city: CityState; popup: Popup; open: string | null; onClose: () => void; risen: number | null; onReveal: () => void; shot: number; reduced: boolean }) {
  const x = useCityText();
  const { width } = useWindowDimensions();
  const chosen = city.capsules.find((c) => c.vessel_id === open);
  return <>
    <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 70 }}><Confetti shot={shot} width={width} count={30} still={reduced} /></View>
    <Sheet visible={!!chosen} onClose={onClose}>{!!chosen && <CapsuleCard city={city} popup={popup} capsule={chosen} />}</Sheet>
    <Modal visible={risen !== null} transparent animationType="fade" onRequestClose={onReveal}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg }}>
        <Night />
        <View style={{ alignItems: "center", gap: 6 }}>
          <Text style={{ fontFamily: sans, fontSize: 16, color: "#DCE6F2" }}>{x.now}</Text>
          <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 56, lineHeight: 68, color: C.white }}>{x.bigLevel(risen ?? 0)}</Text>
          <Text style={{ fontFamily: serif, fontSize: 20, color: "#F1DDB0" }}>{x.news[(risen ?? FIRST_LEVEL) - FIRST_LEVEL]}</Text>
        </View>
        <View style={{ position: "absolute", left: spacing.lg, right: spacing.lg, bottom: 48, alignItems: "center" }}><View style={{ width: "100%", maxWidth: 420 }}><NightButton label={x.see} onPress={onReveal} /></View></View>
        <Confetti shot={risen ?? 0} width={width} count={44} still={reduced} />
      </View>
    </Modal>
  </>;
}

function CapsuleCard({ city, popup, capsule }: { city: CityState; popup: Popup; capsule: CityCapsule }) {
  const x = useCityText(), nameOf = useNameOf();
  const { busy, note, raise } = popup, { level } = capsule;
  const missing = (stepCost(city, capsule) ?? 0) - (city.coins ?? 0);
  const need = stepCopies(city, capsule);
  const top = need === null, line = waitsForOthers(city, capsule) ? x.others(level) : null;
  return <View style={{ gap: spacing.md }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <StandingCapsule capsule={capsule} width={104} ready={canRaise(city, capsule)} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 24, color: C.ink }}>{nameOf(capsule.vessel_id)}</Text>
        <Text style={{ fontFamily: sans, fontSize: 15, color: C.blue }}>{x.level(level)}</Text>
        {!line && !top && <Text style={{ fontFamily: sans, fontSize: 15, color: C.muted }}>{x.more(20)}</Text>}
      </View>
    </View>
    <CopyBar big have={capsule.copies ?? 0} need={need} calm={!!line} />
    {line ? <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink, textAlign: "center", paddingVertical: 8 }}>{line}</Text> : !top && <Pill coin title={`${stepCost(city, capsule)} · ${x.raise(level + 1)}`} disabled={busy || !canRaise(city, capsule)} onPress={() => raise(capsule.vessel_id)} />}
    {!line && !note && missing > 0 && <Text style={{ fontFamily: sans, fontSize: 14, color: C.wax, textAlign: "center" }}>{x.short(missing)}</Text>}
    {!!note && <Text accessibilityRole="alert" style={{ fontFamily: sans, fontSize: 14, color: C.wax, textAlign: "center" }}>{note}</Text>}
  </View>;
}
