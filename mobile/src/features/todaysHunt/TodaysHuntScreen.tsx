import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, type ImageSourcePropType, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { gameArt, vesselParts } from "../../art/manifest";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import { useAuth } from "../../services/auth";
import { huntLink, inviteCode } from "../../services/huntLink";
import { lessonDue, mandarin, type Lesson } from "../../services/mandarin";
import { localPriceText, localText, parseGuess, usdText, type ExplorerCity, type GuessMark } from "../../services/cityPuzzle";
import { type CorruptedCapsule, type GameState } from "../../services/game";
import { guessHint, type Quest, type QuestResult } from "../../services/quests";
import { clockText } from "../../services/huntClock";
import { HOME_CATCH_VESSELS, ranked, todaysHunt, TODAYS_HUNT_REWARD, TodaysHuntError, type BoardRow, type TodaysHunt } from "../../services/todaysHunt";
import { C, radii, sans, serif, shadows, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { useExplorerText } from "../explorer/strings";
import { DodgeFightScreen } from "../game/DodgeFightScreen";
import { DUNGEON_LIVES, DUNGEON_STAGES, dungeonStage, FIGHT_DUNGEON, livesIntoStage, pickAfter, stageHasGates } from "../game/dungeon";
import { cardLevel, type Cards, type Enemy } from "../game/dodgeFightRules";
import { questImageUri } from "../hunt/questImage";
import { Btn, Chip } from "../journey/JourneyControls";
import type { LiveMapHandle, LivePin } from "../journey/live/types";
import { useTodaysHuntText } from "./strings";
import { useNameOf } from "../city/Capsules";
import { HUNT_COPIES, huntCopies } from "../../services/cityLevels";
import { CoinChip, type CityGame } from "../city/useCityGame";
import { CoinIcon } from "../../components/CoinIcon";
import { COINS, UNLIMITED_BALLS } from "../../services/waxBalls";
import { Rise, useCounted } from "../../components/motion";
import { shareText } from "../../components/shareText";
import { hopMs } from "../journey/live/hop";
import { LessonCard } from "../quests/LessonCard";
import { questPinFace } from "../quests/questArt";
import { QuestCard, QuestScroll, questCardStyle as card, useQuestCardRoom } from "../quests/QuestCard";
import { ArrivalStamp, ChestReward, Combo, Confetti, ResultBar, type Mood } from "../quests/LessonFx";

type Spot = { lat: number; lng: number };
/** What Today's Hunt puts on the Journey map: its three blue quest pins and where the figure stands. */
export type HuntMap = { pins: LivePin[]; you: Spot; /** The hunt is over and your city stands where it was played. */ city?: boolean };
type Phase = "loading" | "moving" | "card" | "catch" | "finale" | "empty";

const spot = (q: Quest): Spot => ({ lat: q.location_lat, lng: q.location_lng });
const pinId = (q: Quest) => `hunt-day-${q.quest_id}`;
const FALLBACK_STATE: GameState = { xp: 0, level: 1, xp_to_next: 0, wax_balls: 0, gold_balls: 0 };

/** Where the hunt's days and answers come from. The app always plays the live one; the demo (features/demo) brings its own. */
export type HuntSource = Pick<typeof todaysHunt, "today" | "start" | "attempt" | "board"> & {
  lesson: (q: Quest | null) => Lesson | null; lessonDone: (city: string, ordinal: number, lesson: Lesson) => Promise<void>;
  /** The streets from here to a pin; without one the figure goes straight. */ path?: (to: Quest) => Spot[] | undefined;
  /** What the finished day pays in capsule copies, when not the two furthest behind. */ copies?: string[];
  /** Your picture, when it isn't your profile's. */ avatar?: Record<string, unknown>;
};
const LIVE: HuntSource = { ...todaysHunt, lesson: lessonDue, lessonDone: (city, ordinal, lesson) => mandarin.done(city, ordinal, lesson) };

/** On its own, so counting up redraws only the number. */
const Score = ({ value, text }: { value: number; text: (n: number) => string }) =>
  <Text style={{ fontFamily: serif, fontSize: 16, color: C.white, fontVariant: ["tabular-nums"] }}>{text(useCounted(value))}</Text>;

/**
 * Today's Hunt over the Journey map (docs/design/hunt-loop.md, section 1): the pins drop in, the figure hops
 * along a trail to each one, its quest card flips up, the pin turns purple, and a treasure chest opens at the end.
 * Played from anywhere; nothing here checks location.
 */
export function TodaysHuntScreen({ city, language, map, gameState, cityGame, onState, onMap, onFinish, onClose, source = LIVE }: {
  city: ExplorerCity; language: "zh" | "en"; map: React.RefObject<LiveMapHandle | null>; gameState: GameState | null;
  /** The city these coins rebuild; without it the hunt pays no copies. */ cityGame?: CityGame | null;
  onState: (s: GameState) => void; onMap: (m: HuntMap | null) => void;
  /** The day just finished: the server paid its wax balls, so the game state needs a refresh. */
  onFinish: () => void; onClose: () => void; source?: HuntSource;
}) {
  const t = useTodaysHuntText();
  const nameOf = useNameOf();
  const x = useExplorerText();
  const zh = language === "zh";
  const reduced = useReducedMotion();
  const { profile, session } = useAuth();
  const avatar = source.avatar ?? profile?.avatar;
  const { height, width } = useWindowDimensions();
  const room = useQuestCardRoom();
  const [day, setDay] = useState<TodaysHunt | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [active, setActive] = useState<number | null>(null);
  const [result, setResult] = useState<QuestResult | null>(null);
  // The capsules a won dungeon restored, shown as reward boxes under the result (one per stage).
  const [restored, setRestored] = useState<string[] | null>(null);
  // The whole-screen chest when the day is finished just now (not when you come back to look at a finished day).
  const [chest, setChest] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [marks, setMarks] = useState<GuessMark[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [fast, setFast] = useState(false);
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  // F2: with the dungeon on, `run` holds the 3 stages' line-ups and `lives` carries over between them.
  // F3: `cards` are the run's skill cards, picked after stages 1 and 2 and lost when the run ends.
  const [catching, setCatching] = useState<{ n: number; caught: number; results: boolean[]; lives?: number; run?: Enemy[][]; cards?: Cards; /** The quest whose dungeon was left part way. */ left?: string }>({ n: 0, caught: 0, results: [] });
  const stageLives = useRef(DUNGEON_LIVES);
  const stageCards = useRef<Cards>({});
  const [score, setScore] = useState(0);
  const [flying, setFlying] = useState<number | null>(null);
  // The demo's lively bits: the Keeper's reaction, answers right in a row, confetti and the arrival stamp.
  const [mood, setMood] = useState<Mood>("idle");
  const [combo, setCombo] = useState(0);
  const [shot, setShot] = useState(0);
  const [arriving, setArriving] = useState<string | null>(null);
  const speed = useRef(1);
  const alive = useRef(true);
  /** The day couldn't be loaded, which is not the same as having no hunt today. */
  const [failed, setFailed] = useState(false);
  const start = useRef<Spot>({ lat: city.lat, lng: city.lng });
  const flip = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;

  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(""), 2400); return () => clearTimeout(id); }, [note]);
  const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, reduced ? 0 : ms / speed.current));
  const run = (a: Animated.CompositeAnimation) => new Promise<void>((done) => a.start(() => done()));
  const ms = (n: number) => reduced ? 0 : n / speed.current;

  // The map always shows the day's pins: blue until done, then purple; numbered in order.
  const pins = (d: TodaysHunt, drop: boolean): LivePin[] => d.quests.map((q, i) => ({
    id: pinId(q), lat: q.location_lat, lng: q.location_lng, kind: "quest", vessel: "", blue: true, done: q.done,
    ...questPinFace(q.type, "blue", q.done, questImageUri(q.image)), tag: q.done ? undefined : String(q.ordinal), drop: drop ? 350 + i * 420 : undefined,
    label: zh ? q.name_zh : q.name_en,
  }));
  const show = (d: TodaysHunt, drop = false) => onMap({ pins: pins(d, drop), you: start.current });
  const everything = (d: TodaysHunt) => [{ lat: city.lat, lng: city.lng }, ...d.quests.map(spot)];

  const load = () => {
    setFailed(false); setPhase("loading");
    source.today(city.id).then((d) => { if (alive.current) void begin(d); }).catch((e) => { if (!alive.current) return; setFailed(!(e instanceof TodaysHuntError && e.code === "hunt_unavailable")); setPhase("empty"); });
  };
  useEffect(() => {
    alive.current = true;
    map.current?.motion({ type: "hopReset" });
    map.current?.motion({ type: "speed", k: 1 });
    load();
    return () => { alive.current = false; map.current?.motion({ type: "hopReset" }); map.current?.motion({ type: "speed", k: 1 }); onMap(null); };
  }, [city.id]);

  const begin = async (d: TodaysHunt) => {
    setDay(d);
    setScore(d.score);
    if (!d.quests.length) { setPhase("empty"); return; }
    // The leaderboard's clock. A lost call only means no time today, so it never holds up the hunt.
    if (!d.finished) void source.start(city.id).catch(() => {});
    // A day already under way starts where the last finished quest was.
    const lastDone = [...d.quests].reverse().find((q) => q.done);
    start.current = lastDone ? spot(lastDone) : { lat: city.lat, lng: city.lng };
    show(d, !lastDone);
    // The camera swoops in over the whole day while the pins drop from the sky.
    map.current?.fit(everything(d), { padding: { top: 130, bottom: 260, left: 50, right: 50 }, pitch: 52, bearing: -12, ms: 1500 });
    if (d.finished) { await wait(900); void finale(d); return; }
    await wait(lastDone ? 900 : 1400);
    if (alive.current) void next(d);
  };

  const next = async (d: TodaysHunt) => {
    const i = d.quests.findIndex((q) => !q.done);
    if (i < 0) { void finale(d, true); return; }
    const q = d.quests[i];
    setPhase("moving");
    setActive(null); setResult(null); setRestored(null); setPicked(null); setMarks([]); setText(""); setMood("idle");
    // The figure hops along the trail it draws; the camera turns toward the pin.
    const walk = hopMs(start.current ?? { lat: city.lat, lng: city.lng }, spot(q));
    map.current?.motion({ type: "hop", lat: q.location_lat, lng: q.location_lng, ms: walk, path: source.path?.(q) });
    await wait(walk + 100);
    if (!alive.current) return;
    start.current = spot(q);
    map.current?.motion({ type: "ping", id: pinId(q), kind: "arrive" });
    void haptics.success();
    // "Arrived!" lands like a stamp and the card comes up under it, so nobody waits for the stamp (skipped at ×4 speed).
    if (speed.current === 1) setArriving(zh ? q.name_zh : q.name_en);
    await wait(speed.current === 1 ? 620 : 380);
    if (!alive.current) return;
    setActive(i);
    setPhase("card");
    flip.setValue(0);
    await run(Animated.timing(flip, { toValue: 1, duration: ms(520), easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }));
  };

  // The hunt's pins step aside and the city it was played in stands there, ready for its coins.
  const showCity = () => {
    map.current?.motion({ type: "hopReset" });
    onMap({ pins: [], you: start.current, city: true });
    map.current?.motion({ type: "cityView" });
  };
  const collect = () => { void haptics.tap(); setChest(false); if (cityGame) { cityGame.collected(); showCity(); } };
  const finale = async (d: TodaysHunt, fresh = false) => {
    setPhase("finale");
    setChest(fresh);
    setActive(null);
    if (cityGame && !fresh) showCity();
    // Pull back to show the whole trail, then the day's result pops up (the chest covers it the first time).
    else map.current?.fit(everything(d), { padding: { top: 120, bottom: Math.round(height * .5), left: 50, right: 50 }, pitch: 30, bearing: 0, ms: 1400 });
    void source.board(city.id, { id: session?.user.id ?? "me", score: Math.max(d.score, score), finished: true }).then((r) => { if (alive.current) setRows(r); }).catch(() => {});
    await wait(1100);
    if (!alive.current) return;
    void haptics.success();
  };

  const quest = day && active !== null ? day.quests[active] : null;
  // Everyone in the city today, best first. You are on it even before the others have loaded.
  const board = rows ?? ranked([{ name: "", avatar: null, score, finished: true, you: true, time_s: null }]);
  const mine = board.find((r) => r.you);
  const boardRow = (r: BoardRow, key: string) => <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 8, borderRadius: 14, backgroundColor: r.you ? "#E8F0F8" : undefined }}>
    <Text style={{ minWidth: 24, fontFamily: serif, fontSize: 17, color: r.rank === 1 ? C.brassInk : C.muted, textAlign: "center" }}>{r.rank}</Text>
    <Avatar avatar={r.you ? avatar as Record<string, unknown> | null : r.avatar} size={36} />
    <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 16, color: C.ink, fontWeight: r.you ? "600" : "400" }}>{r.you ? t.you : r.name}</Text>
    {r.time_s !== null && <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>{clockText(r.time_s)}</Text>}
    <Text style={{ minWidth: 58, fontFamily: serif, fontSize: 18, color: r.finished ? C.ink : C.muted, textAlign: "right" }}>{t.score(r.score)}</Text>
  </View>;

  // Pins 1 and 2 in Taipei ask a quick Mandarin question first; it gives no points and never blocks the day.
  const lesson = source.lesson(quest);
  const lessonDone = async () => {
    if (!quest || !lesson) return;
    setBusy(true);
    // If saving fails, play goes on; the word is simply not counted as learned today.
    await source.lessonDone(city.id, quest.ordinal, lesson).catch(() => setNote(x.error));
    setBusy(false);
    if (!alive.current) return;
    setDay((d) => d && { ...d, quests: d.quests.map((q) => q.quest_id === quest.quest_id && q.lesson ? { ...q, lesson: { ...q.lesson, done: true } } : q) });
    flip.setValue(0);
    await run(Animated.timing(flip, { toValue: 1, duration: ms(360), easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }));
  };
  const share = async () => {
    const code = session ? await inviteCode(session.user.id).catch(() => null) : null;
    if (await shareText(t.shareText(cityName, score), huntLink(city.id, code))) setNote(t.copied);
  };

  // A finished quest: the pin bursts into purple (or shakes first on a miss) and the points fly to the score.
  const settle = async (q: Quest, out: QuestResult) => {
    setResult(out);
    if (out.ok) void haptics.success(); else { void haptics.warn(); void shakeCard(); }
    setMood(out.ok ? "yay" : "sad");
    setCombo((n) => out.ok ? n + 1 : 0);
    if (out.ok) setShot((n) => n + 1);
    map.current?.motion({ type: "ping", id: pinId(q), kind: out.ok ? "burst" : "shake" });
    const d = day!;
    const updated: TodaysHunt = { ...d, quests: d.quests.map((x) => x.quest_id === q.quest_id ? { ...x, done: true } : x) };
    setDay(updated);
    show(updated);
    setFlying(out.points);
    fly.setValue(0);
    await run(Animated.timing(fly, { toValue: 1, duration: ms(760), easing: Easing.inOut(Easing.cubic), useNativeDriver: true }));
    if (!alive.current) return;
    setFlying(null);
    setScore((n) => n + out.points);
    // The server's view of the day (score, finished, streak) once the quest is in.
    void source.today(city.id).then((fresh) => { if (!alive.current) return; setDay(fresh); setScore(fresh.score); if (fresh.finished && !d.finished) onFinish(); }).catch(() => {});
  };
  const shakeCard = () => run(Animated.sequence([-1, 1, -.7, .7, -.35, 0].map((v) => Animated.timing(shake, { toValue: v, duration: ms(70) || 1, useNativeDriver: true }))));

  const attempt = async (answer: Parameters<typeof todaysHunt.attempt>[2]) => {
    if (!quest || busy) return null;
    setBusy(true);
    try { return await source.attempt(city.id, quest.ordinal, answer); }
    catch (e) {
      void haptics.warn();
      setNote(e instanceof TodaysHuntError && e.code === "bad_answer" ? x.badGuess : x.error);
      return null;
    } finally { setBusy(false); }
  };
  const choose = async (i: number) => {
    if (!quest || result) return;
    setPicked(i);
    const out = await attempt({ choice: i });
    if (out) void settle(quest, out);
    else setPicked(null);
  };
  const guess = async () => {
    if (!quest || result) return;
    const usd = parseGuess(text);
    if (usd == null) { setNote(x.badGuess); void haptics.warn(); return; }
    const out = await attempt({ usd });
    if (!out) return;
    setText("");
    setMarks((m) => [...m, { usd, hint: guessHint(out, usd), close: false }]);
    if (out.done) { void settle(quest, out); return; }
    void haptics.tick();
    void shakeCard();
    setDay((d) => d && { ...d, quests: d.quests.map((x) => x.quest_id === quest.quest_id && x.price ? { ...x, price: { ...x.price, tries_left: out.tries_left ?? x.price.tries_left } } : x) });
  };
  // Catch from home: one free throw screen per capsule, then the count goes to the server.
  const catchCount = quest?.catch_count ?? 3;
  /** Back to the card. Start picks the run up at this stage, and the hunt can go on without it. */
  const quitStage = () => { setCatching((c) => ({ ...c, lives: DUNGEON_LIVES, left: quest?.quest_id })); setPhase("card"); };
  const caughtOne = (caught: boolean) => {
    if (catching.run) {
      // The dungeon: a lost stage is played again from its start with full lives; winning all 3 restores every capsule.
      if (!caught) { quitStage(); return; }
      // Restore gives lives back as the next stage starts.
      const next = { ...catching, n: catching.n + 1, caught: catching.caught + 1, results: [...catching.results, true],
        cards: stageCards.current, lives: livesIntoStage(stageLives.current, stageCards.current) };
      setCatching(next.n >= DUNGEON_STAGES ? { ...next, left: quest?.quest_id } : next);
      if (next.n >= DUNGEON_STAGES) {
        // One restored capsule per stage, from the city's catch vessels (the same ones the dungeon's elites use).
        const vs = HOME_CATCH_VESSELS[city.id] ?? HOME_CATCH_VESSELS.taipei;
        setRestored(Array.from({ length: DUNGEON_STAGES }, (_, i) => vs[i % vs.length]));
        void endCatch(catchCount);
      }
      return;
    }
    const now = { n: catching.n + 1, caught: catching.caught + (caught ? 1 : 0), results: [...catching.results, caught] };
    setCatching(now);
    if (now.n >= catchCount) void endCatch(now.caught);
  };
  const endCatch = async (caught: number) => {
    setPhase("card");
    if (!quest) return;
    const out = await attempt({ caught });
    if (out) void settle(quest, out);
  };

  const close = () => { void haptics.tap(); onClose(); };
  const toggleSpeed = () => {
    const k = fast ? 1 : 4;
    speed.current = k;
    setFast(!fast);
    map.current?.motion({ type: "speed", k });
    void haptics.tick();
  };
  const cityName = zh ? city.name_zh : city.name_en;
  const last = !!day && day.quests.filter((q) => !q.done).length === 0;
  const answerText = (q: Quest, out: QuestResult) => {
    const c = out.correct_answer;
    if (!c) return "";
    if ("choice" in c) { const ch = q.question?.choices?.[c.choice]; return ch ? (zh ? ch.zh : ch.en) : ""; }
    if ("usd" in c) return `${usdText(c.usd)} · ${localPriceText(c.local_amount, q.price?.currency ?? "")}`;
    return c.text;
  };

  if (phase === "catch" && quest) {
    const vessels = HOME_CATCH_VESSELS[city.id] ?? HOME_CATCH_VESSELS.taipei;
    const capsule: CorruptedCapsule = {
      id: `home-${quest.quest_id}-${catching.n}`, vessel: vessels[catching.n % vessels.length], rarity: "common",
      lat: quest.location_lat, lng: quest.location_lng, expires_at: new Date(Date.now() + 3_600_000).toISOString(), attempts_left: 3,
    };
    const props = { capsule, state: gameState ?? FALLBACK_STATE, onState, onClose: caughtOne };
    if (catching.run) {
      return <DodgeFightScreen key={catching.n} {...props} avatar={avatar}
        home={{ onQuit: quitStage, onBack: quitStage, index: catching.n, total: DUNGEON_STAGES, results: catching.results,
          stage: { enemies: catching.run[catching.n], lives: catching.lives ?? DUNGEON_LIVES, maxLives: DUNGEON_LIVES,
            cards: catching.cards ?? {}, gates: stageHasGates(catching.n) },
          onLives: (lives) => { stageLives.current = lives; },
          onPick: pickAfter(catching.n) ? (card) => { stageCards.current = { ...stageCards.current, [card]: cardLevel(stageCards.current, card) + 1 }; } : undefined }} />;
    }
    const onQuit = () => void endCatch(catching.caught);
    return <DodgeFightScreen key={catching.n} {...props} avatar={avatar}
      home={{ onQuit, onBack: () => setPhase("card"), index: catching.n, total: catchCount, results: catching.results }} />;
  }

  const cardStyle = {
    opacity: flip,
    transform: [
      { perspective: 900 },
      { translateY: reduced ? 0 : flip.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) },
      { rotateX: reduced ? "0deg" : flip.interpolate({ inputRange: [0, 1], outputRange: ["75deg", "0deg"] }) },
      { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) },
    ],
  };

  return <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 34 }}>
    <SafeAreaView edges={["top", "left", "right"]} pointerEvents="box-none">
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={close} label={t.close}><ArtIcon name="close" size={20} /></Chip>
        <View accessibilityRole="header" style={{ flexShrink: 1, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: "rgba(246,248,251,.94)", justifyContent: "center", ...shadows.card }}>
          <Text numberOfLines={1} style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{t.title} · {cityName}</Text>
        </View>
        <View style={{ flex: 1 }} pointerEvents="none" />
        <Combo n={combo} label={t.combo(combo)} />
        {phase === "finale" && cityGame ? <CoinChip coins={cityGame.city.coins ?? 0} /> : <View accessibilityRole="text" accessibilityLabel={t.score(score)} style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.blue, justifyContent: "center", ...shadows.card }}>
          <Score value={score} text={t.score} />
        </View>}
      </View>
      {(phase === "loading" || phase === "moving") && !reduced && <View pointerEvents="box-none" style={{ alignItems: "flex-end", paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={toggleSpeed} label={t.speed} active={fast}>
          <Text style={{ fontFamily: sans, fontSize: 13, fontWeight: "600", color: fast ? C.white : C.blue, paddingHorizontal: 6 }}>{fast ? "×4" : t.speed}</Text>
        </Chip>
      </View>}
    </SafeAreaView>

    {flying != null && <Animated.Text pointerEvents="none" style={{ position: "absolute", right: 30, top: 0, fontFamily: serif, fontSize: 28, color: flying >= 10 ? C.plum : C.blue,
      opacity: fly.interpolate({ inputRange: [0, .15, .85, 1], outputRange: [0, 1, 1, 0] }),
      transform: [{ translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [height * .62, 64] }) }, { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [-120, 0] }) }, { scale: fly.interpolate({ inputRange: [0, .2, 1], outputRange: [.6, 1.3, .8] }) }] }}>+{flying}</Animated.Text>}

    <View style={{ flex: 1 }} pointerEvents="none" />

    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} pointerEvents="box-none">
      <SafeAreaView edges={["bottom"]} pointerEvents="box-none" style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
        {phase === "card" && quest && <Animated.View style={[card, cardStyle, { maxHeight: room }]}>
          {lesson ? <LessonCard key={lesson.lesson_id} lesson={lesson} zh={zh} still={reduced} busy={busy} onRight={() => void lessonDone()} onMiss={() => void shakeCard()}
            tag={`${quest.ordinal} · ${t.mandarin} · ${zh ? quest.name_zh : quest.name_en}`} /> : <QuestScroll key={`ask-${quest.quest_id}`} answered={!!result}><QuestCard quest={quest} zh={zh} result={result} picked={picked} marks={marks} text={text} busy={busy} catchCount={catchCount}
            caught={catching.caught} mood={mood} onText={setText} onChoose={choose} onGuess={guess} onCatch={() => {
              if (catching.left === quest.quest_id) {
                // All three stages won but not saved yet: save again instead of fighting again.
                if (catching.n >= DUNGEON_STAGES) void endCatch(catchCount); else setPhase("catch");
                return;
              }
              const vessels = HOME_CATCH_VESSELS[city.id] ?? HOME_CATCH_VESSELS.taipei;
              stageCards.current = {};
              setCatching(FIGHT_DUNGEON
                ? { n: 0, caught: 0, results: [], lives: DUNGEON_LIVES, run: Array.from({ length: DUNGEON_STAGES }, (_, i) => dungeonStage(i, vessels, Math.random)) }
                : { n: 0, caught: 0, results: [] });
              setPhase("catch");
            }} /></QuestScroll>}
          {quest.type === "catch" && !lesson && !result && <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void haptics.tap(); void endCatch(catching.left === quest.quest_id ? catching.caught : 0); }} hitSlop={6}
            style={({ pressed }) => ({ alignItems: "center", paddingVertical: 10, opacity: pressed ? .6 : 1 })}><Text style={{ fontFamily: sans, fontSize: 15, fontWeight: "600", color: C.blue }}>{t.skipFight}</Text></Pressable>}
          {result && <ResultBar key={quest.quest_id} ok={result.ok} title={result.ok ? t.cheers[(quest.ordinal - 1) % t.cheers.length] : t.wrong}
            sub={[t.points(result.points), !(result.ok && quest.type === "question") && answerText(quest, result) ? t.answerWas(answerText(quest, result)) : ""].filter(Boolean).join(" · ")}
            action={last ? t.result : t.next} still={reduced} onPress={() => { if (day) void next(day); }} />}
        </Animated.View>}

        {phase === "finale" && day && <View style={[card, { gap: 12 }]}>
          <Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{t.board}</Text>
          <ScrollView style={{ maxHeight: 264, marginHorizontal: -8 }}>
            {board.map((r, i) => <Rise key={`${rows ? "all" : "you"}${i}`} turn={i}>{boardRow(r, String(i))}</Rise>)}
          </ScrollView>
          {/* Further down than the list shows at first: your own line stays in sight below it. */}
          {!!mine && board.indexOf(mine) >= 5 && <View style={{ marginHorizontal: -8 }}>{boardRow(mine, "you")}</View>}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn flex quiet title={t.close} onPress={close} />
            <Btn flex title={t.share} onPress={() => void share()} />
          </View>
        </View>}

        {phase === "empty" && <View style={[card, { gap: 10 }]}>
          <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{failed ? x.error : t.nothing}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn flex quiet={failed} title={t.close} onPress={close} />
            {failed && <Btn flex title={t.retry} onPress={load} />}
          </View>
        </View>}
        {!!note && <Text accessibilityRole="alert" style={{ alignSelf: "center", marginTop: 8, backgroundColor: C.ink, color: C.white, fontFamily: sans, fontSize: 13, paddingHorizontal: 16, paddingVertical: 9, borderRadius: radii.pill, overflow: "hidden" }}>{note}</Text>}
      </SafeAreaView>
    </KeyboardAvoidingView>
    {phase === "card" && quest?.type === "catch" && result?.ok && restored && <ChestReward still={reduced} small={t.dunSmall} title={t.dunTitle}
      items={[...restored.map((v, i) => ({ key: `restored-${i}`, image: (vesselParts as Record<string, { assembled?: ImageSourcePropType }>)[v]?.assembled ?? gameArt.ball.wax, name: t.rewardRestored, sub: t.stage(i + 1) })),
        { key: "points", icon: <Text style={{ fontFamily: serif, fontSize: 26, color: C.plum }}>+{result.points}</Text>, name: t.rewardPoints, sub: t.points(result.points) }]}
      actions={[{ label: last ? t.result : t.next, onPress: () => { setRestored(null); if (day) void next(day); } }]} />}
    {phase === "finale" && day && chest && <ChestReward chest still={reduced} small={t.chestSmall} title={t.chestTitle} tapLabel={t.tapChest}
      items={[
        UNLIMITED_BALLS ? { key: "coins", icon: <CoinIcon size={46} />, name: t.rewardCoins, sub: `×${COINS.todaysHunt}` }
          : { key: "wax", image: gameArt.ball.wax, name: t.rewardWax, sub: `×${TODAYS_HUNT_REWARD}` },
        ...(cityGame ? (source.copies ?? huntCopies(cityGame.city)).map((v) => ({ key: v, image: (vesselParts as Record<string, { assembled?: ImageSourcePropType }>)[v]?.assembled ?? gameArt.ball.wax, name: nameOf(v), sub: `×${HUNT_COPIES}` })) : []),
        { key: "score", icon: <Text style={{ fontFamily: serif, fontSize: 26, color: C.blue }}>{score}</Text>, name: t.rewardScore, sub: t.score(score) },
        ...(day.streak > 0 ? [{ key: "streak", icon: <Text style={{ fontSize: 34 }}>🔥</Text>, name: t.rewardStreak, sub: t.days(day.streak) }] : []),
      ]} actions={[{ label: t.collect, onPress: collect }]} />}
    {arriving != null && <ArrivalStamp title={t.arrived} place={arriving} onDone={() => setArriving(null)} still={reduced} />}
    <Confetti shot={shot} width={width} still={reduced} />
  </View>;
}

