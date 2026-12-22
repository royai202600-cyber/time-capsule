import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, type ImageSourcePropType, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { gameArt, vesselParts } from "../../art/manifest";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import { useAuth } from "../../services/auth";
import { localPriceText, localText, parseGuess, usdText, type ExplorerCity, type GuessMark } from "../../services/cityPuzzle";
import { type CorruptedCapsule, type GameState } from "../../services/game";
import { guessHint, type Quest, type QuestResult } from "../../services/quests";
import { HOME_CATCH_VESSELS, todaysHunt, TODAYS_HUNT_REWARD, TODAYS_HUNT_SAMPLE, TodaysHuntError, type HuntFriend, type TodaysHunt } from "../../services/todaysHunt";
import { C, radii, sans, serif, shadows, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { useExplorerText } from "../explorer/strings";
import { DodgeFightScreen } from "../game/DodgeFightScreen";
import { DUNGEON_LIVES, DUNGEON_STAGES, dungeonStage, FIGHT_DUNGEON, livesIntoStage, pickAfter, stageHasGates } from "../game/dungeon";
import { cardLevel, type Cards, type Enemy } from "../game/dodgeFightRules";
import { questImageSource, questImageUri } from "../hunt/questImage";
import { Btn, Chip } from "../journey/JourneyControls";
import type { LiveMapHandle, LivePin } from "../journey/live/types";
import { useTodaysHuntText } from "./strings";
import { questPinFace } from "../quests/questArt";
import { QuestCard, QuestScroll, questCardStyle as card, useQuestCardRoom } from "../quests/QuestCard";
import { ArrivalStamp, ChestReward, Combo, Confetti, ResultBar, type Mood } from "../quests/LessonFx";

type Spot = { lat: number; lng: number };
/** What Today's Hunt puts on the Journey map: its three blue quest pins and where the figure stands. */
export type HuntMap = { pins: LivePin[]; you: Spot };
type Phase = "loading" | "moving" | "card" | "catch" | "finale" | "empty";

const spot = (q: Quest): Spot => ({ lat: q.location_lat, lng: q.location_lng });
const pinId = (q: Quest) => `hunt-day-${q.quest_id}`;
const FALLBACK_STATE: GameState = { xp: 0, level: 1, xp_to_next: 0, wax_balls: 0, gold_balls: 0 };

/**
 * Today's Hunt over the Journey map (docs/design/hunt-loop.md, section 1): the pins drop in, the figure hops
 * along a trail to each one, its quest card flips up, the pin turns purple, and a treasure chest opens at the end.
 * Played from anywhere; nothing here checks location.
 */
export function TodaysHuntScreen({ city, language, map, gameState, onState, onMap, onFinish, onClose }: {
  city: ExplorerCity; language: "zh" | "en"; map: React.RefObject<LiveMapHandle | null>; gameState: GameState | null;
  onState: (s: GameState) => void; onMap: (m: HuntMap | null) => void;
  /** The day just finished: the server paid its wax balls, so the game state needs a refresh. */
  onFinish: () => void; onClose: () => void;
}) {
  const t = useTodaysHuntText();
  const x = useExplorerText();
  const zh = language === "zh";
  const reduced = useReducedMotion();
  const { profile, session } = useAuth();
  const isMe = (f: HuntFriend) => f.user.id === session?.user.id || (TODAYS_HUNT_SAMPLE && f.user.id === "me");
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
  const [friends, setFriends] = useState<HuntFriend[] | null>(null);
  // F2: with the dungeon on, `run` holds the 3 stages' line-ups and `lives` carries over between them.
  // F3: `cards` are the run's skill cards, picked after stages 1 and 2 and lost when the run ends.
  const [catching, setCatching] = useState<{ n: number; caught: number; results: boolean[]; lives?: number; run?: Enemy[][]; cards?: Cards }>({ n: 0, caught: 0, results: [] });
  const stageLives = useRef(DUNGEON_LIVES);
  const stageCards = useRef<Cards>({});
  const [score, setScore] = useState(0);
  const [flying, setFlying] = useState<number | null>(null);
  // The demo's lively bits: the Keeper's reaction, answers right in a row, confetti and the arrival stamp.
  const [mood, setMood] = useState<Mood>("idle");
  const [combo, setCombo] = useState(0);
  const [shot, setShot] = useState(0);
  const [arriving, setArriving] = useState<string | null>(null);
  const arrived = useRef<() => void>(() => {});
  const speed = useRef(1);
  const alive = useRef(true);
  const start = useRef<Spot>({ lat: city.lat, lng: city.lng });
  const flip = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const stamp = useRef(new Animated.Value(0)).current;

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

  useEffect(() => {
    alive.current = true;
    map.current?.motion({ type: "hopReset" });
    map.current?.motion({ type: "speed", k: 1 });
    todaysHunt.today(city.id).then((d) => { if (alive.current) void begin(d); }).catch((e) => { if (!alive.current) return; if (!(e instanceof TodaysHuntError && e.code === "hunt_unavailable")) setNote(x.error); setPhase("empty"); });
    return () => { alive.current = false; map.current?.motion({ type: "hopReset" }); map.current?.motion({ type: "speed", k: 1 }); onMap(null); };
  }, [city.id]);

  const begin = async (d: TodaysHunt) => {
    setDay(d);
    setScore(d.score);
    if (!d.quests.length) { setPhase("empty"); return; }
    // A day already under way starts where the last finished quest was.
    const lastDone = [...d.quests].reverse().find((q) => q.done);
    start.current = lastDone ? spot(lastDone) : { lat: city.lat, lng: city.lng };
    show(d, !lastDone);
    // The camera swoops in over the whole day while the pins drop from the sky.
    map.current?.fit(everything(d), { padding: { top: 130, bottom: 260, left: 50, right: 50 }, pitch: 52, bearing: -12, ms: 1500 });
    if (d.finished) { await wait(900); void finale(d); return; }
    await wait(lastDone ? 1100 : 2100);
    if (alive.current) void next(d);
  };

  const next = async (d: TodaysHunt) => {
    const i = d.quests.findIndex((q) => !q.done);
    if (i < 0) { void finale(d, true); return; }
    const q = d.quests[i];
    setPhase("moving");
    setActive(null); setResult(null); setRestored(null); setPicked(null); setMarks([]); setText(""); setMood("idle");
    // The figure hops along the trail it draws; the camera turns toward the pin.
    // Walk time follows the distance, like the demo: short hops are quick, far pins take up to 3 seconds.
    const from = start.current ?? { lat: city.lat, lng: city.lng };
    const metres = Math.hypot((q.location_lat - from.lat) * 111_320, (q.location_lng - from.lng) * 111_320 * Math.cos(from.lat * Math.PI / 180));
    const walk = Math.round(Math.min(3000, Math.max(1100, metres * 2.2)));
    map.current?.motion({ type: "hop", lat: q.location_lat, lng: q.location_lng, ms: walk });
    await wait(walk + 100);
    if (!alive.current) return;
    start.current = spot(q);
    map.current?.motion({ type: "ping", id: pinId(q), kind: "arrive" });
    void haptics.success();
    // "Arrived!" lands like a stamp before the card flips up (skipped at ×4 speed).
    if (speed.current === 1) {
      await new Promise<void>((done) => { arrived.current = done; setArriving(zh ? q.name_zh : q.name_en); });
      setArriving(null);
    } else await wait(380);
    if (!alive.current) return;
    setActive(i);
    setPhase("card");
    flip.setValue(0);
    await run(Animated.timing(flip, { toValue: 1, duration: ms(520), easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }));
  };

  const finale = async (d: TodaysHunt, fresh = false) => {
    setPhase("finale");
    setChest(fresh);
    setActive(null);
    // Pull back to show the whole trail, then the day's result pops up (the chest covers it the first time).
    map.current?.fit(everything(d), { padding: { top: 120, bottom: Math.round(height * .5), left: 50, right: 50 }, pitch: 30, bearing: 0, ms: 1400 });
    void todaysHunt.friends(city.id).then((f) => { if (alive.current) setFriends(f); }).catch(() => {});
    stamp.setValue(0);
    await wait(700);
    if (!alive.current) return;
    await run(Animated.timing(stamp, { toValue: 1, duration: ms(420), easing: Easing.in(Easing.cubic), useNativeDriver: true }));
    void haptics.success();
  };

  const quest = day && active !== null ? day.quests[active] : null;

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
    void todaysHunt.today(city.id).then((fresh) => { if (!alive.current) return; setDay(fresh); setScore(fresh.score); if (fresh.finished && !d.finished) onFinish(); }).catch(() => {});
  };
  const shakeCard = () => run(Animated.sequence([-1, 1, -.7, .7, -.35, 0].map((v) => Animated.timing(shake, { toValue: v, duration: ms(70) || 1, useNativeDriver: true }))));

  const attempt = async (answer: Parameters<typeof todaysHunt.attempt>[2]) => {
    if (!quest || busy) return null;
    setBusy(true);
    try { return await todaysHunt.attempt(city.id, quest.ordinal, answer); }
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
  const caughtOne = (caught: boolean) => {
    if (catching.run) {
      // The dungeon: losing ends the run and leaves the quest open; winning all 3 stages restores every capsule.
      if (!caught) { setCatching({ n: 0, caught: 0, results: [] }); setPhase("card"); return; }
      // Restore gives lives back as the next stage starts.
      const next = { ...catching, n: catching.n + 1, caught: catching.caught + 1, results: [...catching.results, true],
        cards: stageCards.current, lives: livesIntoStage(stageLives.current, stageCards.current) };
      setCatching(next);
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
      const quit = () => { setCatching({ n: 0, caught: 0, results: [] }); setPhase("card"); };
      return <DodgeFightScreen key={catching.n} {...props} avatar={profile?.avatar}
        home={{ onQuit: quit, onBack: quit, index: catching.n, total: DUNGEON_STAGES, results: catching.results,
          stage: { enemies: catching.run[catching.n], lives: catching.lives ?? DUNGEON_LIVES, maxLives: DUNGEON_LIVES,
            cards: catching.cards ?? {}, gates: stageHasGates(catching.n) },
          onLives: (lives) => { stageLives.current = lives; },
          onPick: pickAfter(catching.n) ? (card) => { stageCards.current = { ...stageCards.current, [card]: cardLevel(stageCards.current, card) + 1 }; } : undefined }} />;
    }
    const onQuit = () => void endCatch(catching.caught);
    return <DodgeFightScreen key={catching.n} {...props} avatar={profile?.avatar}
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
        <View accessibilityRole="text" accessibilityLabel={t.score(score)} style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.blue, justifyContent: "center", ...shadows.card }}>
          <Text style={{ fontFamily: serif, fontSize: 16, color: C.white }}>{t.score(score)}</Text>
        </View>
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
          <QuestScroll key={`ask-${quest.quest_id}`} answered={!!result}><QuestCard quest={quest} zh={zh} result={result} picked={picked} marks={marks} text={text} busy={busy} catchCount={catchCount}
            caught={catching.caught} mood={mood} onText={setText} onChoose={choose} onGuess={guess} onCatch={() => {
              const vessels = HOME_CATCH_VESSELS[city.id] ?? HOME_CATCH_VESSELS.taipei;
              stageCards.current = {};
              setCatching(FIGHT_DUNGEON
                ? { n: 0, caught: 0, results: [], lives: DUNGEON_LIVES, run: Array.from({ length: DUNGEON_STAGES }, (_, i) => dungeonStage(i, vessels, Math.random)) }
                : { n: 0, caught: 0, results: [] });
              setPhase("catch");
            }} /></QuestScroll>
          {result && <ResultBar key={quest.quest_id} ok={result.ok} title={result.ok ? t.cheers[(quest.ordinal - 1) % t.cheers.length] : t.wrong}
            sub={[t.points(result.points), !(result.ok && quest.type === "question") && answerText(quest, result) ? t.answerWas(answerText(quest, result)) : ""].filter(Boolean).join(" · ")}
            action={last ? t.result : t.next} still={reduced} onPress={() => { if (day) void next(day); }} />}
        </Animated.View>}

        {phase === "finale" && day && <View style={[card, { gap: 12 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Animated.View style={{ opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }] }}>
              <Image source={vesselParts["treasure-chest"].assembled} resizeMode="contain" style={{ width: 84, height: 72 }} accessibilityIgnoresInvertColors />
            </Animated.View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{t.doneTitle}</Text>
              <Text style={{ fontFamily: serif, fontSize: 26, color: C.plum }}>{t.score(score)}</Text>
            </View>
          </View>
          {!!friends?.length && <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>
            <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{t.friends}</Text>
            <ScrollView style={{ maxHeight: 170 }} contentContainerStyle={{ gap: 6 }}>
              {friends.map((f, i) => <View key={f.user.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ width: 16, fontFamily: serif, fontSize: 14, color: C.muted, textAlign: "right" }}>{i + 1}</Text>
                <Avatar avatar={isMe(f) ? profile?.avatar as Record<string, unknown> | null : f.user.avatar} size={28} />
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 14, color: C.ink, fontWeight: isMe(f) ? "600" : "400" }}>{isMe(f) ? t.you : f.user.name}</Text>
                <Text style={{ fontFamily: serif, fontSize: 15, color: f.finished ? C.ink : C.muted }}>{t.score(f.score)}</Text>
              </View>)}
            </ScrollView>
          </View>}
          <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{t.tomorrow}</Text>
          <Btn title={t.close} onPress={close} />
        </View>}

        {phase === "empty" && <View style={[card, { gap: 10 }]}>
          <Text style={{ fontFamily: serif, fontSize: 17, color: C.ink }}>{t.nothing}</Text>
          <Btn title={t.close} onPress={close} />
        </View>}
        {!!note && <Text accessibilityRole="alert" style={{ alignSelf: "center", marginTop: 8, backgroundColor: C.ink, color: C.white, fontFamily: sans, fontSize: 13, paddingHorizontal: 16, paddingVertical: 9, borderRadius: radii.pill, overflow: "hidden" }}>{note}</Text>}
      </SafeAreaView>
    </KeyboardAvoidingView>
    {phase === "card" && quest?.type === "catch" && result?.ok && restored && <ChestReward still={reduced} small={t.dunSmall} title={t.dunTitle}
      items={[...restored.map((v, i) => ({ key: `restored-${i}`, rarity: (["grey", "blue", "yellow"] as const)[Math.min(i, 2)],
        image: (vesselParts as Record<string, { assembled?: ImageSourcePropType }>)[v]?.assembled ?? gameArt.ball.wax, name: t.rewardRestored, sub: t.stage(i + 1) })),
        { key: "points", rarity: "orange" as const, icon: <Text style={{ fontFamily: serif, fontSize: 26, color: C.plum }}>+{result.points}</Text>, name: t.rewardPoints, sub: t.points(result.points) }]}
      actions={[{ label: last ? t.result : t.next, onPress: () => { setRestored(null); if (day) void next(day); } }]} />}
    {phase === "finale" && day && chest && <ChestReward chest still={reduced} small={t.chestSmall} title={t.chestTitle} tapLabel={t.tapChest}
      items={[
        { key: "wax", rarity: "grey", image: gameArt.ball.wax, name: t.rewardWax, sub: `×${TODAYS_HUNT_REWARD}` },
        { key: "score", rarity: "blue", icon: <Text style={{ fontFamily: serif, fontSize: 26, color: C.blue }}>{score}</Text>, name: t.rewardScore, sub: t.score(score) },
        ...(day.streak > 0 ? [{ key: "streak", rarity: "yellow" as const, icon: <Text style={{ fontSize: 34 }}>🔥</Text>, name: t.rewardStreak, sub: t.days(day.streak) }] : []),
      ]} actions={[{ label: t.collect, onPress: () => { void haptics.tap(); setChest(false); } }]} />}
    {arriving != null && <ArrivalStamp title={t.arrived} place={arriving} onDone={() => arrived.current()} still={reduced} />}
    <Confetti shot={shot} width={width} still={reduced} />
  </View>;
}

