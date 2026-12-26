// Replays: the routes people chose to save, run again at the same time. The map and the street are side by side, and
// tapping a runner shows the street through their eyes. The drawing is in the map's page (journey/live/replayScript.ts).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { characters, portraits } from "../../art/manifest";
import { ArtIcon } from "../../components/ArtIcon";
import { Avatar } from "../../components/Avatar";
import { figureFor, walkFor } from "../../components/Figure";
import { haptics } from "../../components/haptics";
import { clockText } from "../../services/huntClock";
import { runEnd, type Run, type SavedRoute } from "../../services/onFoot";
import { C, radii, sans, serif, shadows, spacing } from "../../theme";
import { useReducedMotion } from "../../useReducedMotion";
import { Chip } from "../journey/JourneyControls";
import { assetUri, type LiveMapHandle } from "../journey/live/types";
import { questPinFace } from "../quests/questArt";
import type { HuntMap } from "../todaysHunt/TodaysHuntScreen";
import { useOnFootText } from "./onFootStrings";
import { DemoTag } from "./ReplayList";

const COLORS = [C.blue, C.wax, "#2E7D6B", "#8A6420"];
/** A long run plays faster, so any race is over in a minute or two. */
const speedsFor = (seconds: number) => seconds > 900 ? [8, 20, 40] : [4, 8, 16];
/** Slower around a flag, so you see it found. */
const AT_FLAG = 3;
const THUMB = 24;

export function ReplayScreen({ run, list, demo, zh, avatar, map, onMap, onClose }: {
  run: Run; list: SavedRoute[]; demo?: boolean; zh: boolean; avatar?: Record<string, unknown> | null;
  map: React.RefObject<LiveMapHandle | null>; onMap: (m: HuntMap | null) => void; onClose: () => void;
}) {
  const t = useOnFootText();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions(), wide = width >= 760 || width > height;
  // Mine and the fastest three to begin with, each in a colour of their own.
  const [on, setOn] = useState<string[]>(() => list.slice(0, COLORS.length).map((r) => r.id));
  const [who, setWho] = useState(on[0]!);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const [speed, setSpeed] = useState(1);
  const clock = useRef(0);
  const runners = useMemo(() => on.flatMap((id) => list.find((r) => r.id === id && r.points.length) ?? []), [on, list]);
  const colorOf = (id: string) => COLORS[on.indexOf(id)] ?? C.line;
  const end = Math.max(1, ...runners.map(runEnd));
  const SPEEDS = useMemo(() => speedsFor(end), [end]);
  const seen = runners.find((r) => r.id === who) ?? runners[0];
  const stopAt = seen ? Math.min(end, runEnd(seen) + 2) : end;
  const nameOf = (r: SavedRoute) => r.you ? t.you : r.name;
  const face = (r: SavedRoute) => r.you ? avatar : r.avatar;
  const sport = run.style === "orienteering";

  useEffect(() => {
    // The orienteering map draws its own controls; otherwise the hunt's quest pins stand on the normal map.
    onMap({ you: run.stops[0] ?? run.area, pins: sport ? [] : run.stops.map((s) => ({
      id: `replay-${s.id}`, lat: s.lat, lng: s.lng, kind: "quest", vessel: "", quest: s.type ?? "arrive", blue: run.kind === "city", tag: String(s.n),
      ...questPinFace(s.type ?? "arrive", run.kind === "city" ? "blue" : "brass", false, null),
    })) });
    return () => { map.current?.motion({ type: "runs", runs: [] }); onMap(null); };
  }, []);
  useEffect(() => {
    map.current?.motion({ type: "runs", who, sport, ordered: run.ordered, stops: run.stops.map(({ n, lat, lng, type }) => ({ n, lat, lng, ...(sport ? null : questPinFace(type ?? "arrive", run.kind === "city" ? "blue" : "brass", false, null)) })),
      runs: runners.map((r) => ({ id: r.id, name: nameOf(r), view: t.view(r.you ? "" : r.name), color: colorOf(r.id),
        figure: assetUri(figureFor(face(r))) ?? null, walk: assetUri(walkFor(face(r))) ?? null, face: assetUri(face(r)?.set === "keeper" ? characters.keeperPortrait : portraits[String(face(r)?.id ?? "01")] ?? portraits["01"]) ?? null, points: r.points.map((p) => [p.t, p.lat, p.lng]),
        hits: r.punches.flatMap((p) => { const i = run.stops.findIndex((s) => s.id === p.quest_id); return i < 0 ? [] : [[i, p.t] as [number, number]]; }) })) });
    map.current?.motion({ type: "runsAt", t: clock.current, play: false });
  }, [runners, zh]);
  // The map's page keeps the whole course in view, clear of the panel below, whatever size the window is.
  const [panel, setPanel] = useState(0);
  useEffect(() => {
    if (panel) map.current?.motion({ type: "runsFit", points: [...run.stops, ...list.flatMap((r) => r.points)].map(({ lat, lng }) => ({ lat, lng })), top: sport ? 34 : 88, bottom: panel + 14, label: t.whole });
  }, [panel, zh]);

  // The page draws every frame; this clock tells it ten times a second when and how fast.
  useEffect(() => {
    if (!playing) { map.current?.motion({ type: "runsAt", t: clock.current, play: false }); return; }
    let last = Date.now(), rate = 0;
    const tick = () => {
      const now = Date.now(), before = clock.current;
      clock.current = Math.min(stopAt, before + (now - last) / 1000 * rate);
      last = now;
      if (seen?.punches.some((p) => p.t > before && p.t <= clock.current)) void haptics.tick();
      rate = seen?.punches.some((p) => clock.current > p.t - 6 && clock.current < p.t + 2.5) ? Math.min(AT_FLAG, SPEEDS[speed]!) : SPEEDS[speed]!;
      const over = clock.current >= stopAt;
      map.current?.motion({ type: "runsAt", t: clock.current, play: !over, rate });
      setTime(clock.current);
      if (over) setPlaying(false);
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [playing, speed, stopAt, seen]);
  const seek = (next: number) => { clock.current = Math.max(0, Math.min(end, next)); setTime(clock.current); map.current?.motion({ type: "runsAt", t: clock.current, play: false }); };
  const watch = (id: string) => {
    void haptics.tick();
    // A fifth runner takes the place of the last one you aren't watching.
    if (!on.includes(id)) { const out = [...on].reverse().find((x) => x !== who) ?? who; setOn(on.map((x) => x === out ? id : x)); }
    setWho(id); map.current?.motion({ type: "runsWho", id });
  };
  // Walked in order: how far behind the first to reach the same stop each runner was, as it stands at this moment.
  const behind = (r: SavedRoute) => {
    const last = run.ordered && runners.includes(r) ? r.punches.filter((p) => p.t <= time).pop() : undefined;
    return last && time < end ? last.t - Math.min(...runners.flatMap((o) => o.punches.filter((p) => p.quest_id === last.quest_id).map((p) => p.t))) : null;
  };
  const ticks = (seen?.punches ?? []).map((p) => Math.min(1, p.t / end));

  return <View pointerEvents="box-none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, zIndex: 36 }}>
    <SafeAreaView edges={["top", "left", "right"]} pointerEvents="box-none">
      <View pointerEvents="box-none" style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
        <Chip onPress={onClose} label={t.close}><ArtIcon name="close" size={20} /></Chip>
        <View accessibilityRole="header" style={{ flexShrink: 1, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: "rgba(246,248,251,.94)", flexDirection: "row", alignItems: "center", gap: 8, ...shadows.card }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: serif, fontSize: 16, color: C.ink }}>{zh ? run.name_zh : run.name_en}</Text>
          {demo && <DemoTag label={t.demo} />}
        </View>
      </View>
    </SafeAreaView>
    <View style={{ flex: 1 }} pointerEvents="none" />
    <SafeAreaView edges={["bottom"]} pointerEvents="box-none" onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))} style={{ marginLeft: wide ? "50%" : 0, paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
      <View style={{ width: "100%", maxWidth: 560, alignSelf: "center", gap: 10, backgroundColor: "rgba(255,255,255,.97)", borderRadius: 22, padding: 12, borderWidth: 1, borderColor: C.line, ...shadows.card }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" contentContainerStyle={{ gap: spacing.sm }}>
          {list.map((r) => { const shown = on.includes(r.id), mine = r.id === seen?.id, got = r.punches.filter((p) => p.t <= time).length, gap = shown ? behind(r) : null; return <Pressable key={r.id} accessibilityRole="radio" accessibilityState={{ checked: mine }}
            accessibilityLabel={`${t.view(r.you ? "" : r.name)}, ${clockText(r.duration_s)}`} onPress={() => watch(r.id)}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderRadius: radii.pill, borderWidth: 2, borderColor: mine ? colorOf(r.id) : C.line, backgroundColor: C.white, opacity: shown ? 1 : .55 }}>
            <Avatar avatar={face(r)} size={32} />
            <View>
              <Text style={{ fontFamily: sans, fontWeight: "600", fontSize: 13, color: shown ? colorOf(r.id) : C.ink }}>{nameOf(r)}</Text>
              <Text style={{ fontFamily: sans, fontSize: 11, color: C.muted, fontVariant: ["tabular-nums"] }}>{shown ? `${got}/${run.stops.length} · ` : ""}{gap === null ? clockText(r.duration_s) : gap < 1 ? t.first : `+${clockText(gap)}`}</Text>
            </View>
          </Pressable>; })}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? t.pause : t.play}
            onPress={() => { void haptics.tick(); if (!playing && clock.current >= stopAt) seek(0); setPlaying((p) => !p); }}
            style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: C.blue }}><PlayMark playing={playing} /></Pressable>
          <View style={{ flex: 1 }}><Scrubber value={time / end} ticks={ticks} label={t.time} text={clockText(time)} onSeek={(k) => { setPlaying(false); seek(k * end); }} /></View>
          <Text style={{ minWidth: 46, textAlign: "right", fontFamily: serif, fontSize: 17, color: C.ink, fontVariant: ["tabular-nums"] }}>{clockText(time)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.speed} ${SPEEDS[speed]}×`} onPress={() => { void haptics.tick(); setSpeed((n) => (n + 1) % SPEEDS.length); }}
            style={{ minWidth: 50, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.blue }}>
            <Text style={{ fontFamily: serif, fontSize: 15, color: C.blue }}>{SPEEDS[speed]}×</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  </View>;
}

function PlayMark({ playing }: { playing: boolean }) {
  return playing
    ? <View style={{ flexDirection: "row", gap: 5 }}>{[0, 1].map((i) => <View key={i} style={{ width: 5, height: 18, borderRadius: 2, backgroundColor: C.white }} />)}</View>
    : <View style={{ marginLeft: 4, width: 0, height: 0, borderTopWidth: 10, borderBottomWidth: 10, borderLeftWidth: 16, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: C.white }} />;
}

/** The run's timeline, 0 to 1, with a mark at each punch of the runner you watch. */
function Scrubber({ value, ticks, label, text, onSeek }: { value: number; ticks: number[]; label: string; text: string; onSeek: (k: number) => void }) {
  const [width, setWidth] = useState(0);
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const left = useRef(0);
  const room = Math.max(1, width - THUMB);
  const move = useRef((_x: number) => {});
  move.current = (x) => { if (width) onSeek(Math.max(0, Math.min(1, (x - left.current - THUMB / 2) / room))); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { const x = e.nativeEvent.pageX; track.current?.measure((_x, _y, _w, _h, pageX) => { left.current = pageX; move.current(x); }); },
    onPanResponderMove: (e) => move.current(e.nativeEvent.pageX),
  })).current;
  const at = Math.max(0, Math.min(1, value)) * room;
  return <View ref={track} {...pan.panHandlers} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text }}
    accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
    onAccessibilityAction={(e) => onSeek(Math.max(0, Math.min(1, value + (e.nativeEvent.actionName === "increment" ? .05 : -.05))))}
    style={[{ height: 32, justifyContent: "center" }, Platform.OS === "web" ? { touchAction: "none", cursor: "pointer", userSelect: "none" } as object : null]}>
    <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line, marginHorizontal: THUMB / 2 }} />
    <View style={{ position: "absolute", left: THUMB / 2, width: at, height: 6, borderRadius: 3, backgroundColor: C.blue }} />
    {ticks.map((k, i) => <View key={i} style={{ position: "absolute", left: THUMB / 2 + k * room - 1.5, width: 3, height: 14, borderRadius: 2, backgroundColor: C.wax }} />)}
    <View pointerEvents="none" style={{ position: "absolute", left: at, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: C.white, borderWidth: 2, borderColor: C.blue }} />
  </View>;
}
