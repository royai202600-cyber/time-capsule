// A Waypost's sticker board, as in the demo (docs/design/demos/stickers.html, "Waypost sticker board"), in place of
// the capsule rack when stickers are on. A wooden board with brass knobs and a paper face; everyone's stickers sit
// where they were placed, tilted, with the placer's profile picture at the corner. You keep one sticker per
// Waypost: pick one, drag it, turn it with the handle, then Stick it. The server checks you're within reach.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, PanResponder, Pressable, ScrollView, Text, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { haptics } from "../../components/haptics";
import type { RackAt } from "../../services/racks";
import { held, StickerError, stickers, type Board, type Catalogue, type Colour, type Placement, type Wallet } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { C, sans, serif } from "../../theme";
import { Sticker } from "./Sticker";
import { Pill, Sheet, TierTag, useStickerName } from "./StickerBits";
import { BOX, GEM, PAPER } from "./stickerArt";
import { useStickerText } from "./strings";

type Draft = { city: string; vessel: string; art: string; colour: Colour; x: number; y: number; rotation: number };
const SIZE = 74, WOOD_DARK = "#7A5238";
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function ago(iso: string, zh: boolean) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return zh ? `${m} 分鐘前` : `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return zh ? `${h} 小時前` : `${h} h ago`;
  const d = Math.round(h / 24); return zh ? `${d} 天前` : `${d} ${d === 1 ? "day" : "days"} ago`;
}

export function StickerBoard({ waypost, at, language, onShop }: { waypost: string; at: () => RackAt; language: "zh" | "en"; onShop?: () => void }) {
  const s = useStickerText(), name = useStickerName();
  const reduced = useReducedMotion();
  const [board, setBoard] = useState<Board | null>(null), [cat, setCat] = useState<Catalogue | null>(null), [wallet, setWallet] = useState<Wallet | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null), [picking, setPicking] = useState(false), [who, setWho] = useState<Placement | null>(null);
  const [busy, setBusy] = useState(false), [toast, setToast] = useState("");
  const [box, setBox] = useState({ w: 1, h: 1 });
  const stamp = useRef(new Animated.Value(1)).current;
  const fix = () => { const a = at(); return a ? { lat: a.lat, lng: a.lng, accuracy: a.accuracy ?? null } : null; };
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 1900); };
  const fail = (e: unknown) => say(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown);
  const load = useCallback(async () => {
    const f = fix(); if (!f) return;
    try { const [b, c, w] = await Promise.all([stickers.board(waypost, f), stickers.catalogue(), stickers.wallet()]); setBoard(b); setCat(c); setWallet(w); }
    catch (e) { fail(e); }
  }, [waypost]);
  useEffect(() => { void load(); }, [load]);

  const draftRef = useRef(draft); draftRef.current = draft;
  const boxRef = useRef(box); boxRef.current = box;
  const start = useRef({ x: 0, y: 0, rotation: 0 });
  // Drag the sticker anywhere on the board (kept off the edges; the server allows 0–100%).
  const move = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { const d = draftRef.current; if (d) start.current = { x: d.x, y: d.y, rotation: d.rotation }; },
    onPanResponderMove: (_, g) => setDraft((d) => d && { ...d, x: clamp(start.current.x + g.dx / boxRef.current.w * 100, 8, 92), y: clamp(start.current.y + g.dy / boxRef.current.h * 100, 8, 92) }),
    onPanResponderTerminationRequest: () => false,
  })).current;
  // Turn it with the corner handle: the angle from the sticker's centre to the finger.
  const turn = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { const d = draftRef.current; if (d) start.current = { x: d.x, y: d.y, rotation: d.rotation }; },
    onPanResponderMove: (_, g) => {
      const r = SIZE / 2 + 24; // the handle sits off the top-right corner, 45° from the centre
      const a = Math.atan2(-r * .7 + g.dy, r * .7 + g.dx) * 180 / Math.PI + 45;
      setDraft((d) => d && { ...d, rotation: clamp(Math.round(start.current.rotation + a), -180, 180) });
    },
    onPanResponderTerminationRequest: () => false,
  })).current;

  const stick = async () => {
    const d = draft, f = fix(); if (!d || !f) return;
    setBusy(true);
    try {
      await stickers.place(waypost, { city: d.city, vessel: d.vessel, x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10, rotation: d.rotation }, f);
      void haptics.success(); setDraft(null);
      const [b, w] = await Promise.all([stickers.board(waypost, f), stickers.wallet()]); setBoard(b); setWallet(w);
      say(s.stuck);
      if (!reduced) { stamp.setValue(1.5); Animated.timing(stamp, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(2.4)), useNativeDriver: true }).start(); }
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const mine = board?.placements.find((p) => p.is_mine);
  const shown = (board?.placements ?? []).filter((p) => !(draft && p.is_mine)).slice().reverse(); // oldest first, newest on top
  const spare: (Draft & { n: number })[] = [];
  cat?.cities.forEach((c) => c.stickers.forEach((x) => {
    const n = held(wallet, c.city_id, x.vessel_id);
    if (n > 0) spare.push({ city: c.city_id, vessel: x.vessel_id, art: x.art_key, colour: x.colour, x: 50, y: 48, rotation: -5, n });
  }));
  const at$ = (x: number, y: number) => ({ position: "absolute" as const, left: x / 100 * box.w - SIZE / 2, top: y / 100 * box.h - SIZE / 2 });
  const knob = { position: "absolute" as const, width: 12, height: 12, borderRadius: 6, backgroundColor: C.brass, borderWidth: 1, borderColor: "#8C6A2C" };

  return <View style={{ flex: 1 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 6 }}>
      <Image source={GEM} style={{ width: 26, height: 26 }} resizeMode="contain" />
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 15, color: C.ink }}>{s.board}</Text>
      {board && <Text style={{ marginLeft: "auto", fontFamily: sans, fontSize: 13, color: C.ink }}>{s.count(board.count)}</Text>}
    </View>
    {/* The board: a wooden frame with brass knobs around a paper face. */}
    <View style={{ flex: 1, marginHorizontal: 16, marginTop: 6, borderRadius: 16, padding: 14, backgroundColor: C.wood, borderBottomWidth: 4, borderBottomColor: WOOD_DARK,
      shadowColor: C.ink, shadowOpacity: .22, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}>
      <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={{ flex: 1, borderRadius: 8, backgroundColor: C.cream, overflow: "hidden", borderWidth: 1, borderColor: "rgba(94,59,38,.35)" }}>
        <Image source={PAPER} resizeMode="repeat" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%", opacity: .85 }} />
        {shown.map((p, i) => <Pressable key={`${p.placer.id}-${i}`} accessibilityRole="button" accessibilityLabel={`${name(p.vessel_id)} · ${p.is_mine ? s.you : p.placer.name}`} disabled={!!draft} onPress={() => setWho(p)}
          style={[at$(p.x, p.y), { transform: [{ rotate: `${p.rotation}deg` }] }]}>
          <Animated.View style={{ transform: [{ scale: p.is_mine ? stamp : 1 }] }}><Sticker art={p.art_key} colour={p.colour} size={SIZE} /></Animated.View>
          <View style={{ position: "absolute", right: -6, bottom: -6, width: 22, height: 22, borderRadius: 11, overflow: "hidden", borderWidth: 2, borderColor: p.is_mine ? C.wax : C.white, backgroundColor: C.white,
            shadowColor: C.ink, shadowOpacity: .3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }}>
            <Avatar avatar={p.placer.avatar as never} size={18} />
          </View>
        </Pressable>)}
        {draft && <View style={[at$(draft.x, draft.y), { transform: [{ rotate: `${draft.rotation}deg` }] }]}>
          <View {...move.panHandlers} style={{ opacity: .92 }}>
            <View pointerEvents="none" style={{ position: "absolute", top: -10, left: -10, right: -10, bottom: -10, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.wax, borderRadius: 10 }} />
            <Sticker art={draft.art} colour={draft.colour} size={SIZE} />
          </View>
          <View {...turn.panHandlers} accessibilityLabel={s.dragHint} style={{ position: "absolute", right: -24, top: -24, width: 26, height: 26, borderRadius: 13, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.wax, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: C.wax, fontSize: 14, lineHeight: 16 }}>↻</Text></View>
        </View>}
      </View>
      {[{ left: 6, top: 6 }, { right: 6, top: 6 }, { left: 6, bottom: 6 }, { right: 6, bottom: 6 }].map((p, i) => <View key={i} style={[knob, p]} />)}
    </View>
    <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 18, gap: 8 }}>
      {draft ? <><Pill kind="wax" title={s.stickIt} disabled={busy} onPress={() => void stick()} /><Pill kind="ghost" title={s.cancel} disabled={busy} onPress={() => setDraft(null)} /></>
        : <Pill kind="wax" title={mine ? s.replace : s.stick} disabled={!board} onPress={() => { void haptics.tap(); setPicking(true); }} />}
    </View>
    {!!toast && <Text accessibilityRole="alert" style={{ position: "absolute", alignSelf: "center", bottom: 90, backgroundColor: C.ink, color: C.white, fontFamily: sans, fontSize: 13.5, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, overflow: "hidden" }}>{toast}</Text>}

    <Sheet visible={picking} onClose={() => setPicking(false)}>
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 19, color: C.ink, textAlign: "center" }}>{s.pick}</Text>
      {mine && <Text style={{ fontFamily: sans, fontSize: 13.5, color: C.wax, textAlign: "center" }}>{s.oneEach}</Text>}
      {spare.length ? <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 14 }}>
        {spare.map((x) => <Pressable key={`${x.city}-${x.vessel}`} accessibilityRole="button" accessibilityLabel={name(x.vessel)} onPress={() => { setPicking(false); setDraft(x); }}
          style={{ width: "31%", flexGrow: 1, maxWidth: "32%", alignItems: "center", gap: 3, paddingTop: 10, paddingBottom: 8, paddingHorizontal: 4, borderRadius: 14, backgroundColor: BOX[x.colour].bg, borderWidth: 1.5, borderColor: BOX[x.colour].line }}>
          <Sticker art={x.art} colour={x.colour} size={70} />
          <Text numberOfLines={1} style={{ fontFamily: serif, fontWeight: "500", fontSize: 13, color: C.ink }}>{name(x.vessel)}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><TierTag c={x.colour} /><Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 12, color: C.ink }}>×{x.n}</Text></View>
        </Pressable>)}
      </ScrollView> : <View style={{ gap: 10 }}><Text style={{ fontFamily: sans, fontSize: 14, color: C.ink, textAlign: "center" }}>{s.noneToStick}</Text>
        {onShop && <Pill title={s.toShop} onPress={() => { setPicking(false); onShop(); }} />}</View>}
    </Sheet>

    <Sheet visible={!!who} onClose={() => setWho(null)}>
      {who && <>
        <View style={{ alignItems: "center", paddingTop: 6 }}><Sticker art={who.art_key} colour={who.colour} size={130} /></View>
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
          <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 17, color: C.ink }}>{name(who.vessel_id)}</Text><TierTag c={who.colour} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Avatar avatar={who.placer.avatar as never} size={40} />
          <View><Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 16, color: C.ink }}>{who.is_mine ? s.you : who.placer.name}</Text>
            <Text style={{ fontFamily: sans, fontSize: 13, color: C.blue }}>{s.stuckHere(ago(who.placed_at, language === "zh"))}</Text></View>
        </View>
      </>}
    </Sheet>
  </View>;
}
