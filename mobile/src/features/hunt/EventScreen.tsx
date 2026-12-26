// A private hunt played From home, over the Journey map: who is here, then your figure jumps from pin to pin
// answering each quest, then the result and your memory for the group capsule. Nothing here uses your location.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import { shareText } from "../../components/shareText";
import { useAuth } from "../../services/auth";
import { localPriceText, parseGuess, usdText, type GuessMark } from "../../services/cityPuzzle";
import { canRemember, eventHunts, eventQuest, groupEvent, type LobbyPlayer } from "../../services/groupEvent";
import { clockText, runClock } from "../../services/huntClock";
import { guideStage, inOrder, placed, PrivateHuntError, totalPoints, type LeaderRow, type PrivateHunt, type Quest } from "../../services/privateHunt";
import { shareLink } from "../../services/privateHuntOrganizer";
import { guessHint, type QuestAnswer, type QuestResult } from "../../services/quests";
import { C, radii, sans, serif, shadows, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { useExplorerText } from "../explorer/strings";
import { Btn, Chip } from "../journey/JourneyControls";
import { hopMs } from "../journey/live/hop";
import type { LiveMapHandle, LivePin } from "../journey/live/types";
import { STICKERS } from "../../services/stickers";
import { ArrivalStamp, Combo, Confetti, KeeperSay, ResultBar, type Mood } from "../quests/LessonFx";
import { QuestCard, QuestScroll, questCardStyle as card, useQuestCardRoom } from "../quests/QuestCard";
import { questPinFace } from "../quests/questArt";
import { useQuestText } from "../quests/strings";
import type { HuntMap } from "../todaysHunt/TodaysHuntScreen";
import { useMe } from "../together/TogetherScreen";
import { useEventText } from "./eventStrings";
import { RunChip } from "./HuntViews";
import { MemorySheet } from "./MemorySheet";
import { PrivateStampMark } from "./PrivateHuntViews";
import { questImageUri, useQuestImages } from "./questImage";
import { timeUntil, useHuntText } from "./strings";

type Phase = "lobby" | "moving" | "card" | "finale";
type Spot = { lat: number; lng: number };
const pinId = (w: Quest) => `event-${w.id}`;

export function EventScreen({ hunt: first, language, map, onMap, onChange, onClose }: {
  hunt: PrivateHunt; language: "zh" | "en"; map: React.RefObject<LiveMapHandle | null>;
  onMap: (m: HuntMap | null) => void; onChange: () => void; onClose: () => void;
}) {
  const e = useEventText(), h = useHuntText(), q = useQuestText(), x = useExplorerText();
  const zh = language === "zh";
  const reduced = useReducedMotion();
  const { profile, session } = useAuth();
  const me = useMe();
  const { height, width } = useWindowDimensions();
  const room = useQuestCardRoom();
  const [hunt, setHunt] = useState(first);
  const [phase, setPhase] = useState<Phase>("lobby");
  const [crew, setCrew] = useState<LobbyPlayer[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [result, setResult] = useState<QuestResult | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number[]>([]);
  const [marks, setMarks] = useState<GuessMark[]>([]);
  const [triesLeft, setTriesLeft] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [mood, setMood] = useState<Mood>("idle");
  const [combo, setCombo] = useState(0);
  const [shot, setShot] = useState(0);
  const [arriving, setArriving] = useState<string | null>(null);
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [writing, setWriting] = useState(false);
  /** The reward didn't arrive (no connection): the button asks for it again. */
  const [unpaid, setUnpaid] = useState(false);
  const arrived = useRef<() => void>(() => {});
  const alive = useRef(true);
  const at = useRef<Spot>({ lat: first.area.lat, lng: first.area.lng });
  const flip = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const photos = useQuestImages(hunt.quests.map((w) => w.image));

  const ms = (n: number) => reduced ? 0 : n;
  const wait = (n: number) => new Promise<void>((done) => setTimeout(done, ms(n)));
  const run = (a: Animated.CompositeAnimation) => new Promise<void>((done) => a.start(() => done()));
  const shakeCard = () => void run(Animated.sequence([-1, 1, -.7, .7, -.35, 0].map((v) => Animated.timing(shake, { toValue: v, duration: ms(70) || 1, useNativeDriver: true }))));
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(""), 2600); return () => clearTimeout(id); }, [note]);
  const quest = hunt.quests.find((w) => w.id === activeId) ?? null;
  const shown = quest && eventQuest(hunt, quest);
  const stage = guideStage(hunt);
  const started = !!(hunt.started_at ?? hunt.run_started_at);
  const refresh = async () => {
    const fresh = (await eventHunts.mine({ userId: session?.user.id ?? "", at: null, previewAllowed: false })).find((p) => p.id === hunt.id);
    if (fresh && alive.current) setHunt(fresh);
    return fresh ?? null;
  };

  // The pins wait until you start, as they do on foot.
  useEffect(() => {
    onMap({ you: at.current, pins: !started ? [] : inOrder(hunt).filter(placed).map<LivePin>((w, i) => ({
      id: pinId(w), lat: w.location_lat, lng: w.location_lng, kind: "quest", vessel: "", quest: w.quest_type, done: !!w.done_at,
      ...questPinFace(w.quest_type, "brass", !!w.done_at, questImageUri(w.image)), tag: w.done_at ? undefined : String(i + 1), label: w.name,
    })) });
  }, [hunt, started, photos, activeId]);
  const everything = (p: PrivateHunt) => p.quests.some(placed) ? p.quests.filter(placed).map((w) => ({ lat: w.location_lat, lng: w.location_lng })) : [{ lat: p.area.lat, lng: p.area.lng }];
  const overview = (bottom: number) => map.current?.fit(everything(hunt), { padding: { top: 120, bottom, left: 50, right: 50 }, pitch: 40, bearing: -10, ms: ms(1300) });
  useEffect(() => {
    alive.current = true;
    map.current?.motion({ type: "hopReset" });
    map.current?.motion({ type: "speed", k: 1 });
    // Coming back after the last quest, or after the time ran out, opens on the result.
    if (stage === "collect" || stage === "done" || (stage === "over" && started)) void finale(hunt);
    else overview(Math.round(height * .5));
    return () => { alive.current = false; map.current?.motion({ type: "hopReset" }); onMap(null); };
  }, []);

  // Who is here, kept fresh while you wait for the others.
  useEffect(() => {
    if (phase !== "lobby") return;
    let on = true;
    const load = () => void groupEvent.lobby(hunt).then((list) => { if (on) setCrew(list); }).catch(() => {});
    load();
    const timer = setInterval(load, 5000);
    return () => { on = false; clearInterval(timer); };
  }, [phase]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = started ? hunt : await eventHunts.start(hunt, null);
      if (!alive.current) return;
      void haptics.success();
      setHunt(next); onChange();
      const last = inOrder(next).filter((w) => w.done_at && placed(w)).at(-1);
      if (last && placed(last)) at.current = { lat: last.location_lat, lng: last.location_lng };
      void go(next);
    } catch (err) { void haptics.warn(); setNote(h.perr[err instanceof PrivateHuntError ? err.code : "unknown"]); }
    finally { setBusy(false); }
  };

  const go = async (p: PrivateHunt) => {
    const w = inOrder(p).find((one) => !one.done_at && placed(one));
    if (!w || !placed(w)) { void finale((await refresh().catch(() => null)) ?? p); return; }
    setPhase("moving");
    setActiveId(null); setResult(null); setPicked(null); setWrong([]); setMarks([]); setTriesLeft(null); setText(""); setMood("idle");
    const to = { lat: w.location_lat, lng: w.location_lng }, walk = hopMs(at.current, to);
    map.current?.motion({ type: "hop", ...to, ms: walk });
    await wait(walk + 100);
    if (!alive.current) return;
    at.current = to;
    map.current?.motion({ type: "ping", id: pinId(w), kind: "arrive" });
    void haptics.success();
    await new Promise<void>((done) => { arrived.current = done; setArriving(w.name); });
    if (!alive.current) return;
    setArriving(null); setActiveId(w.id); setPhase("card");
    flip.setValue(0);
    void run(Animated.timing(flip, { toValue: 1, duration: ms(480), easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }));
  };

  // The end: the stamp is given at once (there is no walk back to the Letter Keeper), then the board.
  const finale = async (p: PrivateHunt) => {
    if (!alive.current) return;
    setPhase("finale"); setActiveId(null);
    overview(Math.round(height * .55));
    if (guideStage(p) === "collect") {
      setBusy(true);
      const got = await eventHunts.collect(p, null).catch(() => null);
      if (!alive.current) return;
      setBusy(false); setUnpaid(!got);
      if (got) { setHunt(got); setShot((n) => n + 1); }
    }
    onChange();
    if (p.leaderboard_visible) void eventHunts.leaderboard(p).then((r) => { if (alive.current) setRows(r); }).catch(() => {});
  };

  // The clock ran out: whatever is on screen gives way to the result.
  useEffect(() => {
    if (!started || !hunt.run_ends_at || phase === "finale" || phase === "lobby") return;
    const id = setInterval(() => { if (runClock(hunt).state === "up") { clearInterval(id); void finale(hunt); } }, 1000);
    return () => clearInterval(id);
  }, [started, hunt, phase]);

  const answer = async (a?: QuestAnswer): Promise<QuestResult | null> => {
    if (!quest || busy || result) return null;
    setBusy(true);
    try { return await groupEvent.answer(hunt, quest, a); }
    catch (err) {
      const code = (err as { code?: string }).code ?? "unknown";
      if (code === "time_up" || code === "closed") { void refresh().catch(() => null).then((p) => finale(p ?? hunt)); return null; }
      void haptics.warn();
      setNote((err instanceof PrivateHuntError ? h.perr[err.code] : q.errors[code]) ?? q.errors.unknown);
      return null;
    } finally { setBusy(false); }
  };
  const settle = (out: QuestResult) => {
    setResult(out);
    if (out.ok) { void haptics.success(); setCombo((n) => n + 1); setShot((n) => n + 1); }
    else { void haptics.warn(); setCombo(0); shakeCard(); }
    setMood(out.ok ? "yay" : "sad");
    if (quest) map.current?.motion({ type: "ping", id: pinId(quest), kind: out.ok ? "burst" : "shake" });
    setHunt((p) => ({ ...p, points: p.points + out.points, quests: p.quests.map((w) => w.id === quest?.id ? { ...w, done_at: new Date().toISOString() } : w) }));
  };
  const missed = (out: QuestResult) => {
    void haptics.warn(); shakeCard(); setMood("sad"); setCombo(0);
    setNote(out.tries_left === 0 ? q.wait : out.tries_left != null ? `${q.wrong} · ${q.triesLeft(out.tries_left)}` : e.wrong);
  };
  const choose = async (i: number) => {
    setPicked(i);
    const out = await answer({ choice: i });
    if (!out) { setPicked(null); return; }
    if (out.done) settle(out); else { setWrong((w) => [...w, i]); setPicked(null); missed(out); }
  };
  const guess = async () => {
    if (shown?.type === "question") {
      const out = await answer({ text: text.trim() });
      if (out?.done) settle(out); else if (out) { setText(""); missed(out); }
      return;
    }
    const usd = parseGuess(text);
    if (usd == null) { setNote(x.badGuess); void haptics.warn(); return; }
    const out = await answer({ usd });
    if (!out) return;
    setText("");
    if (out.tries_left != null) setTriesLeft(out.tries_left);
    setMarks((m) => [...m, { usd, hint: guessHint(out, usd), close: false }]);
    if (out.done) settle(out); else { void haptics.tick(); shakeCard(); }
  };
  const arrive = async () => { const out = await answer(); if (out?.done) settle(out); };
  const answerText = (out: QuestResult) => {
    const c = out.correct_answer;
    if (!c || out.ok && !("usd" in c)) return "";
    if ("choice" in c) { const one = shown?.question?.choices?.[c.choice]; return one ? (zh ? one.zh : one.en) : ""; }
    return "usd" in c ? `${usdText(c.usd)} · ${localPriceText(c.local_amount, shown?.price?.currency ?? "")}` : c.text;
  };

  const invite = async () => { if (hunt.join_code && await shareText(e.inviteText(hunt.name, hunt.join_code), shareLink(hunt.join_code))) setNote(e.copied); };
  const close = () => { void haptics.tick(); onClose(); };
  const notYet = Date.now() < new Date(hunt.starts_at).getTime();
  const last = hunt.quests.filter((w) => placed(w) && !w.done_at).length === 0;
  const over = stage === "over";
  const took = hunt.finished_at && started ? Math.round((+new Date(hunt.finished_at) - +new Date(hunt.started_at ?? hunt.run_started_at!)) / 1000) : null;
  const cardStyle = { opacity: flip, transform: [
    { translateY: reduced ? 0 : flip.interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) },
    { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) }] };

  return <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 34 }}>
    <SafeAreaView edges={["top", "left", "right"]} pointerEvents="box-none">
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={close} label={e.close}><ArtIcon name="close" size={20} /></Chip>
        <View accessibilityRole="header" style={{ flexShrink: 1, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: "rgba(246,248,251,.94)", justifyContent: "center", ...shadows.card }}>
          <Text numberOfLines={1} style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{hunt.name}</Text>
        </View>
        <View style={{ flex: 1 }} pointerEvents="none" />
        <Combo n={phase === "finale" ? 0 : combo} label={String(combo)} />
        {started && <View accessibilityRole="text" style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.blue, justifyContent: "center", ...shadows.card }}>
          <Text style={{ fontFamily: serif, fontSize: 16, color: C.white }}>{h.pointsShort(hunt.points)}</Text>
        </View>}
      </View>
      {(phase === "moving" || phase === "card") && <View pointerEvents="none" style={{ alignItems: "flex-end", paddingHorizontal: spacing.md, paddingTop: spacing.sm }}><RunChip hunt={hunt} onPress={() => {}} /></View>}
    </SafeAreaView>
    <View style={{ flex: 1 }} pointerEvents="none" />
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} pointerEvents="box-none">
      <SafeAreaView edges={["bottom"]} pointerEvents="box-none" style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
        {phase === "lobby" && <View style={[card, { gap: 14, alignItems: "center" }]}>
          <Text style={{ fontFamily: sans, fontSize: 12, color: C.brassInk, letterSpacing: 1 }}>{[e.play.from_home, hunt.time_limit_min ? e.limit(hunt.time_limit_min) : ""].filter(Boolean).join(" · ")}</Text>
          {!!hunt.join_code && <Pressable accessibilityRole="button" accessibilityLabel={`${e.shareCode} ${hunt.join_code}`} onPress={() => void invite()} hitSlop={8}>
            <Text style={{ fontFamily: serif, fontSize: 32, letterSpacing: 7, color: C.ink, marginRight: -7 }}>{hunt.join_code}</Text>
          </Pressable>}
          {!!crew.length && <>
            <ScrollView style={{ maxHeight: 170, alignSelf: "stretch" }} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12 }}>
              {crew.map((p) => <View key={p.id} style={{ width: 58, alignItems: "center", gap: 4 }}>
                <Avatar avatar={p.avatar} size={46} />
                <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 12, color: C.ink }}>{p.id === session?.user.id ? e.you : p.name}</Text>
              </View>)}
            </ScrollView>
            <Text style={{ fontFamily: serif, fontSize: 16, color: C.ink }}>{e.here(crew.length)}</Text>
          </>}
          <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
            {!!hunt.join_code && <Btn flex quiet title={e.invite} onPress={() => void invite()} />}
            <Btn flex title={over ? e.over : notYet ? e.opensIn(timeUntil(hunt.starts_at, language)) : started ? e.goOn : e.start} disabled={busy || notYet || over} onPress={() => void start()} />
          </View>
        </View>}

        {phase === "card" && quest && shown && <Animated.View style={[card, cardStyle, { maxHeight: room }]}>
          <QuestScroll answered={!!result}>{shown.type === "arrive"
            ? <>
              <Text numberOfLines={1} style={{ fontFamily: sans, fontSize: 12, fontWeight: "700", letterSpacing: .6, color: C.brassInk }}>{quest.ordinal} · {q.group.arrive} · {quest.name}</Text>
              <KeeperSay mood={mood}><Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 26, fontWeight: "700", color: C.ink }}>{quest.description?.trim() || quest.name}</Text></KeeperSay>
              {!result && <Btn title={e.imHere} disabled={busy} onPress={() => void arrive()} />}
            </>
            : <QuestCard quest={shown.price && triesLeft != null ? { ...shown, price: { ...shown.price, tries_left: triesLeft } } : shown} zh={zh} result={result} picked={picked} wrong={wrong} marks={marks} text={text} busy={busy}
              catchCount={0} caught={0} mood={mood} onText={setText} onChoose={(i) => void choose(i)} onGuess={() => void guess()} onCatch={() => {}} />}
          </QuestScroll>
          {result && <ResultBar key={quest.id} ok={result.ok} title={shown.type === "arrive" ? e.arrived : result.ok ? e.right : e.wrong} still={reduced}
            sub={[e.points(result.points), answerText(result) ? e.answerWas(answerText(result)) : ""].filter(Boolean).join(" · ")}
            action={last ? e.result : e.next} onPress={() => void go(hunt)} />}
        </Animated.View>}

        {phase === "finale" && <View style={[card, { gap: 12, maxHeight: room }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            {!STICKERS && !!hunt.reward_collected_at && <View accessible accessibilityLabel={e.stamp}><PrivateStampMark size={64} /></View>}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: serif, fontSize: 20, color: C.ink }}>{hunt.quests.every((w) => w.done_at) ? e.done : e.timeUp}</Text>
              <Text style={{ fontFamily: serif, fontSize: 24, color: C.plum }}>{e.score(hunt.points, totalPoints(hunt))}</Text>
              {took != null && <Text style={{ fontFamily: sans, fontSize: 13, color: C.muted }}>{h.finishedIn(clockText(took))}</Text>}
            </View>
          </View>
          {!!rows?.length && <ScrollView style={{ maxHeight: 200, borderTopWidth: 1, borderTopColor: C.line }} contentContainerStyle={{ gap: 6, paddingTop: 10 }}>
            {rows.map((r, i) => { const mine = r.you || r.user === session?.user.id; return <View key={r.user} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={{ width: 20, fontFamily: serif, fontSize: 14, color: C.muted, textAlign: "right" }}>{i + 1}</Text>
              <Avatar avatar={mine ? profile?.avatar as Record<string, unknown> | null : r.avatar} size={28} />
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: sans, fontSize: 14, color: C.ink, fontWeight: mine ? "600" : "400" }}>{mine ? e.you : r.name}</Text>
              {r.duration_s != null && <Text style={{ fontFamily: sans, fontSize: 12, color: C.muted }}>{clockText(r.duration_s)}</Text>}
              <Text style={{ fontFamily: serif, fontSize: 15, color: C.ink }}>{h.rankPoints(r.points)}</Text>
            </View>; })}
          </ScrollView>}
          {unpaid && <>
            <Text accessibilityRole="alert" style={{ alignSelf: "center", fontFamily: sans, fontSize: 13, color: C.wax }}>{e.rewardError}</Text>
            <Btn quiet title={e.retry} disabled={busy} onPress={() => void finale(hunt)} />
          </>}
          {me && canRemember(hunt) ? <Btn title={e.remember} onPress={() => setWriting(true)} /> : <Btn title={e.close} onPress={close} />}
        </View>}
        {!!note && <Text accessibilityRole="alert" style={{ alignSelf: "center", marginTop: 8, backgroundColor: C.ink, color: C.white, fontFamily: sans, fontSize: 13, paddingHorizontal: 16, paddingVertical: 9, borderRadius: radii.pill, overflow: "hidden" }}>{note}</Text>}
      </SafeAreaView>
    </KeyboardAvoidingView>
    {arriving != null && <ArrivalStamp title={e.arrived} place={arriving} onDone={() => arrived.current()} still={reduced} />}
    <Confetti shot={shot} width={width} still={reduced} />
    {writing && me && <MemorySheet hunt={hunt} me={me} onClose={() => setWriting(false)}
      onSaved={(group) => { setWriting(false); setNote(e.added); onChange(); if (group) router.push({ pathname: "/together/[id]", params: { id: group } }); }} />}
  </View>;
}
