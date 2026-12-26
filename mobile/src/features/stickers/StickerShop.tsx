// The Sticker book's two tabs (docs/design/stickers.md; Roy, 2026-12-11): My stickers, an album page per city in the
// old Passport's paper look, and Packs, the city packs you swipe through, with the odds, Buy and how to earn coins, and
// the pack opening (shake, the strip tears off, three stickers). Each sticker has one fixed tier; duplicates add to ×n.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { Toast } from "../../components/Toast";
import { SealLoader } from "../../components/SealLoader";
import { haptics } from "../../components/haptics";
import { useLanguage } from "../../i18n";
import { COLOURS, found, held, packsOf, StickerError, stickers, type Catalogue, type PackKind, type PackResult, type StickerCity, type Wallet } from "../../services/stickers";
import { useReducedMotion } from "../../useReducedMotion";
import { noWebSelect, useNoWebDrag } from "../game/noWebDrag";
import { C, sans, serif } from "../../theme";
import { Sticker } from "./Sticker";
import { CoinCount, CoinIcon, Confetti, Night, NightButton, PackArt, Pill, Sheet, TierTag, useStickerName } from "./StickerBits";
import { BOX, BURST, kf, PACK_KF } from "./stickerArt";
import { PHRASE_INFO, useStickerText } from "./strings";

export { CoinCount };
const SYSTEM = Platform.OS === "web" ? "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" : undefined;
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;

/** My stickers | Sticker packs, as two bookmark tabs on the page. */
function Tabs({ tab, onTab, order }: { tab: "packs" | "mine"; onTab: (t: "packs" | "mine") => void; order: ("packs" | "mine")[] }) {
  const s = useStickerText();
  return <View style={{ flexDirection: "row", justifyContent: "center", gap: 28, borderBottomWidth: 1, borderBottomColor: "rgba(201,161,90,.45)" }}>
    {order.map((k) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => onTab(k)}
      style={{ paddingTop: 6, paddingBottom: 8, borderBottomWidth: 2.5, borderBottomColor: tab === k ? C.brass : "transparent", marginBottom: -1.5 }}>
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 16, color: tab === k ? C.plum : C.muted }}>{k === "packs" ? s.packs : s.mine}</Text>
    </Pressable>)}
  </View>;
}

/** The sticker book (from the dock) puts My stickers first; `tab` picks the opening tab. */
export function StickerShop({ onCoins, onFound, book, tab: first }: { onCoins?: (n: number) => void; onFound?: (n: number, of: number) => void; book?: boolean; tab?: "packs" | "mine" }) {
  const s = useStickerText();
  const { language } = useLanguage();
  const [cat, setCat] = useState<Catalogue | null>(null), [wallet, setWallet] = useState<Wallet | null>(null);
  const [tab, setTab] = useState<"packs" | "mine">(first ?? (book ? "mine" : "packs")), [packId, setPackId] = useState("");
  const [opening, setOpening] = useState<string | null>(null), [detail, setDetail] = useState<string | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const clearing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (m: string) => { setNotice(m); clearTimeout(clearing.current); clearing.current = setTimeout(() => setNotice(""), 1900); };
  const load = useCallback(async () => {
    try { const [c, w] = await Promise.all([stickers.catalogue(), stickers.wallet()]); setCat(c); setWallet(w); onCoins?.(w.gold_coins); setError(""); }
    catch { setError(s.errors.unknown); }
  }, [s]);
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!cat || !wallet) return;
    const all = cat.cities.flatMap((c) => c.stickers.map((x) => found(wallet, c.city_id, x.vessel_id)));
    onFound?.(all.filter(Boolean).length, all.length);
  }, [cat, wallet]);
  const setW = (w: Wallet) => { setWallet(w); onCoins?.(w.gold_coins); };
  if (!cat || !wallet) return error ? <View style={{ gap: 10 }}><Toast message={error} /><Pill title={s.retry} onPress={() => void load()} /></View> : <SealLoader size={44} />;
  const cname = (c: { name_zh: string; name_en: string }) => language === "zh" ? c.name_zh : c.name_en;
  const packs = packsOf(cat), pack = packs.find((p) => p.pack_id === packId) ?? packs[0];
  // A series pack is named by its series, a city pack (#283) by its city.
  const label = (p: PackKind) => p.city_id ? cname(cat.cities.find((c) => c.city_id === p.city_id)!) : s.series(p.series ?? 1);
  return <View style={{ gap: 12 }}>
    <Tabs tab={tab} onTab={setTab} order={book ? ["mine", "packs"] : ["packs", "mine"]} />
    {tab === "packs"
      ? <Packs cat={cat} wallet={wallet} packs={packs} pick={pack.pack_id} label={label} onPick={setPackId} onBuy={() => { void haptics.tick(); setOpening(pack.pack_id); }} />
      : <Album cat={cat} wallet={wallet} cname={cname} onOpen={(c, v) => setDetail(`${c}/${v}`)} onMissing={() => say(s.notFound)} />}
    <Toast message={notice || error} />
    {opening && <PackOpening pack={packs.find((p) => p.pack_id === opening)!} label={label(packs.find((p) => p.pack_id === opening)!)}
      onDone={(w, next) => { setOpening(null); if (w) setW(w); if (next === "mine") setTab("mine"); }} />}
    <StickerSheet cat={cat} pick={detail} wallet={wallet} cname={cname} onClose={() => setDetail(null)} />
  </View>;
}

/** The city packs as a carousel: drag or swipe left and right (it snaps), or tap a side pack or a city name to bring
 *  it to the middle. The middle pack is the one you buy; the name, odds and button follow it. */
function Packs({ cat, wallet, packs, pick, label, onPick, onBuy }: { cat: Catalogue; wallet: Wallet; packs: PackKind[]; pick: string; label: (p: PackKind) => string; onPick: (id: string) => void; onBuy: () => void }) {
  const s = useStickerText();
  const reduced = useReducedMotion();
  useNoWebDrag(); // a mouse drag on a pack must not turn into dragging its picture
  const [width, setWidth] = useState(0);
  const STEP = 200, PW = 330, H = PW * .86, last = packs.length - 1;
  const i = Math.max(0, packs.findIndex((p) => p.pack_id === pick));
  const pack = packs[i];
  const pos = useRef(new Animated.Value(i)).current, at = useRef(i), start = useRef(i);
  const iRef = useRef(i); iRef.current = i;
  const go = (k: number) => {
    k = Math.min(last, Math.max(0, k)); at.current = k;
    if (reduced) pos.setValue(k); else Animated.spring(pos, { toValue: k, friction: 8, tension: 70, useNativeDriver: true }).start();
    if (k !== iRef.current) { void haptics.tap(); onPick(packs[k].pack_id); }
  };
  const goRef = useRef(go); goRef.current = go;
  const drag = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { pos.stopAnimation((v) => { start.current = v; }); },
    onPanResponderMove: (_, g) => pos.setValue(Math.min(last + .3, Math.max(-.3, start.current - g.dx / STEP))),
    // One swipe moves one pack, like a card carousel, however far or fast: past a third of a step or a flick.
    onPanResponderRelease: (_, g) => {
      const from = Math.round(start.current), dir = g.dx < -STEP / 3 || g.vx < -.3 ? 1 : g.dx > STEP / 3 || g.vx > .3 ? -1 : 0;
      goRef.current(from + dir);
    },
    onPanResponderTerminate: () => goRef.current(Math.round(at.current)),
    onPanResponderTerminationRequest: () => false,
  })).current;
  const short = cat.pack.cost - wallet.gold_coins;
  const earn: [string, number][] = [[s.earnTodaysHunt, cat.coin_rewards.todays_hunt], [s.earnLandmark, cat.coin_rewards.landmark], [s.earnCatch, cat.coin_rewards.catch], [s.earnSpin, cat.coin_rewards.spin]];
  return <View style={{ alignItems: "center", gap: 12 }}>
    <View {...drag.panHandlers} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[{ alignSelf: "stretch", height: H }, Platform.OS === "web" ? ({ cursor: "grab", touchAction: "pan-y" } as object) : null, noWebSelect]}>
      {width > 0 && packs.map((c, k) => {
        const d = Animated.subtract(k, pos);
        return <Animated.View key={c.pack_id} style={{ position: "absolute", top: 0, left: width / 2 - PW / 2, width: PW, height: H, alignItems: "center", zIndex: k === i ? 2 : 1,
          opacity: d.interpolate({ inputRange: [-2, -1, 0, 1, 2], outputRange: [0, .55, 1, .55, 0], extrapolate: "clamp" }),
          transform: [{ translateX: Animated.multiply(d, STEP) }, { scale: d.interpolate({ inputRange: [-1, 0, 1], outputRange: [.78, 1, .78], extrapolate: "clamp" }) }] }}>
          {/* Only the pouch itself takes taps (the art's clear margins would cover the side packs). */}
          <Pressable accessibilityRole="button" accessibilityState={{ selected: k === i }} accessibilityLabel={s.packTitle(label(c))} onPress={() => k !== i ? go(k) : undefined}
            style={{ width: PW * .56, height: H }}>
            <View pointerEvents="none" style={{ position: "absolute", left: -PW * .22, top: -PW * .08 }}><PackArt width={PW} city={label(c)} cover={c.cover} foil={c.foil} idle={k === i} /></View>
          </Pressable>
        </Animated.View>;
      })}
    </View>
    {/* The packs' names under the carousel; the middle one is marked. */}
    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
      {packs.map((c, k) => <Pressable key={c.pack_id} accessibilityRole="tab" accessibilityState={{ selected: k === i }} onPress={() => go(k)}
        style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: k === i ? C.brass : "transparent", backgroundColor: k === i ? "rgba(201,161,90,.14)" : "transparent" }}>
        <Text style={{ fontFamily: serif, fontSize: 13.5, color: k === i ? C.plum : C.muted }}>{label(c)}</Text>
      </Pressable>)}
    </View>
    <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 17, color: C.ink }}>{s.packTitle(label(pack))} · {s.packSize(cat.pack.size)}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 12, rowGap: 4 }}>
      {COLOURS.map((c) => <View key={c} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><TierTag c={c} /><Text style={{ fontFamily: sans, fontSize: 12.5, color: C.ink }}>{pct(cat.pack.odds[c])}</Text></View>)}
    </View>
    <Pill title={s.buy(cat.pack.cost)} coin disabled={short > 0} onPress={onBuy} />
    {short > 0 && <Text style={{ fontFamily: sans, fontSize: 13, color: C.wax }}>{s.short(short)}</Text>}
    {/* How to earn coins, printed on the page like the Passport's notes: no card, a brass heading rule and dashed lines. */}
    <View style={{ alignSelf: "stretch", marginTop: 10, paddingHorizontal: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: C.brass, opacity: .6 }} />
        <Text style={{ fontFamily: serif, fontSize: 15, color: C.plum }}>{s.earn}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: C.brass, opacity: .6 }} />
      </View>
      {earn.map(([l, n], k) => <View key={l} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7,
        borderBottomWidth: k < earn.length - 1 ? 1 : 0, borderStyle: "dashed", borderBottomColor: "rgba(201,161,90,.55)" }}>
        <Text style={{ fontFamily: serif, fontSize: 14, color: C.ink }}>{l}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><CoinIcon size={15} /><Text style={{ fontFamily: serif, fontSize: 14, color: C.ink }}>{n}</Text></View>
      </View>)}
    </View>
  </View>;
}

/** My stickers: an album page per city. A found sticker sits a little tilted on its spot; one you haven't found is an
 *  empty spot with its number and a faint printed outline, like a sticker album. */
function Album({ cat, wallet, cname, onOpen, onMissing }: { cat: Catalogue; wallet: Wallet; cname: (c: StickerCity) => string; onOpen: (city: string, v: string) => void; onMissing: () => void }) {
  const s = useStickerText(), name = useStickerName();
  let no = 0;
  return <View style={{ gap: 22 }}>
    {cat.cities.map((c) => {
      const n = c.stickers.filter((x) => found(wallet, c.city_id, x.vessel_id)).length;
      return <View key={c.city_id} style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: "rgba(201,161,90,.5)", borderStyle: "dashed", paddingBottom: 4 }}>
          <Text style={{ fontFamily: serif, fontSize: 19, color: C.plum }}>{cname(c)}</Text>
          <Text style={{ fontFamily: serif, fontSize: 13, color: C.brassInk }}>{n} / {c.stickers.length}</Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8, rowGap: 12 }}>
          {c.stickers.map((x, k) => {
            no += 1;
            const got = found(wallet, c.city_id, x.vessel_id), copies = held(wallet, c.city_id, x.vessel_id);
            const tilt = [-6, 4, -3, 5, -4, 3, -5][k % 7];
            return <Pressable key={x.vessel_id} accessibilityRole="button" accessibilityLabel={got ? name(x.vessel_id) : `${String(no).padStart(2, "0")} · ${s.notFound}`} onPress={() => got ? onOpen(c.city_id, x.vessel_id) : onMissing()}
              style={{ width: "31%", flexGrow: 1, maxWidth: "33%", minHeight: 138, alignItems: "center", justifyContent: "flex-end", gap: 2, paddingTop: 16, paddingBottom: 6, paddingHorizontal: 4,
                borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: got ? "transparent" : "rgba(201,161,90,.7)", backgroundColor: got ? "transparent" : "rgba(255,249,234,.65)" }}>
              <Text style={{ position: "absolute", left: 8, top: 4, fontFamily: serif, fontSize: 11, color: C.brassInk }}>{String(no).padStart(2, "0")}</Text>
              <View style={{ height: 84, justifyContent: "center", transform: [{ rotate: got ? `${tilt}deg` : "0deg" }] }}>
                {got ? <Sticker art={x.art_key} colour={x.colour} size={76} /> : <View style={{ opacity: .35 }}><Sticker art={x.art_key} colour={x.colour} size={64} ghost still /></View>}
              </View>
              {got ? <>
                <Text numberOfLines={2} style={{ fontFamily: serif, fontSize: 12.5, lineHeight: 16, color: C.ink, textAlign: "center" }}>{name(x.vessel_id)}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><TierTag c={x.colour} />{copies > 1 && <Text style={{ fontFamily: serif, fontSize: 12, color: C.muted }}>×{copies}</Text>}</View>
              </> : <Text style={{ fontFamily: serif, fontSize: 12, color: C.brassInk }}>{s.colour[x.colour]}</Text>}
            </Pressable>;
          })}
        </View>
      </View>;
    })}
  </View>;
}

/** Tap the pack: it shakes, the strip tears off, the pack falls away and three stickers pop up in same-size boxes. */
function PackOpening({ pack, label: cname, onDone }: { pack: PackKind; label: string; onDone: (w: Wallet | null, next: "mine" | "shop") => void }) {
  const s = useStickerText(), name = useStickerName();
  const reduced = useReducedMotion();
  const { width: sw, height: sh } = useWindowDimensions();
  const W = Math.min(420, sw * 1.05, sh * .6);
  const shake = useRef(new Animated.Value(0)).current, strip = useRef(new Animated.Value(0)).current;
  const open = useRef(new Animated.Value(0)).current, release = useRef(new Animated.Value(0)).current, spin = useRef(new Animated.Value(0)).current;
  const pops = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const [result, setResult] = useState<PackResult | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [gone, setGone] = useState(false);
  const [shot, setShot] = useState(0), [ready, setReady] = useState(false);
  const request = useMemo(() => stickers.newRequest(), []);
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 18000, easing: Easing.linear, useNativeDriver: true })); loop.start(); return () => loop.stop();
  }, [reduced]);
  const run = (v: Animated.Value, ms: number) => new Promise<void>((r) => { setTimeout(r, ms + 60); Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }).start(() => r()); });
  const tear = async () => {
    if (busy || result) return;
    setBusy(true); setError(""); void haptics.tick();
    // The same request id on every try, so a retry after a lost answer can't charge twice. The rejection is
    // caught at once (and shown after the tear), so it is never left unhandled during the animation.
    const buying = stickers.buyPack(pack.pack_id, request);
    buying.catch(() => undefined);
    try {
      if (!reduced) { const tore = Promise.all([run(shake, 450), run(strip, 450)]); setTimeout(() => setShot((n) => n + 1), 260); await tore; await run(open, 300); }
      const res = await buying;
      void haptics.success();
      setResult(res);
      if (reduced) { setGone(true); pops.forEach((p) => p.setValue(1)); setReady(true); return; }
      // The buttons come up only once the pack has fallen away and the last sticker has landed.
      const fell = run(release, 1150).then(() => setGone(true));
      const landed = new Promise<void>((r) => Animated.stagger(350, pops.map((p) => Animated.spring(p, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }))).start(() => r()));
      void Promise.all([fell, landed]).then(() => setTimeout(() => setReady(true), 250));
    } catch (e) {
      [shake, strip, open].forEach((v) => v.setValue(0));
      setError(s.errors[e instanceof StickerError ? e.code : "unknown"] ?? s.errors.unknown);
    } finally { setBusy(false); }
  };
  const close = (next: "mine" | "shop") => void stickers.wallet().then((w) => onDone(w, next), () => onDone(null, next));
  // The body opens (drops a little), then falls away and fades; the release rows start where the open ends.
  const drop = Animated.add(open.interpolate(kf(PACK_KF.open, 1)), release.interpolate({ ...kf(PACK_KF.release, 1), outputRange: PACK_KF.release.map((r) => r[1] - PACK_KF.release[0][1]) }));
  const bodyStyle = { opacity: release.interpolate(kf(PACK_KF.release, 2)), transform: [{ translateY: Animated.multiply(drop, W) }] };
  const stripStyle = { opacity: strip.interpolate(kf(PACK_KF.strip, 4)), transform: [
    { translateX: strip.interpolate({ ...kf(PACK_KF.strip, 1), outputRange: PACK_KF.strip.map((r) => r[1] * W) }) },
    { translateY: strip.interpolate({ ...kf(PACK_KF.strip, 2), outputRange: PACK_KF.strip.map((r) => r[2] * W) }) },
    { rotate: strip.interpolate({ ...kf(PACK_KF.strip, 3), outputRange: PACK_KF.strip.map((r) => `${r[3]}deg`) }) }] };
  return <Modal visible animationType="fade" onRequestClose={() => { if (!busy) close("shop"); }}>
    {/* The night from Today's Hunt's chest reward: navy with a soft glow and slowly turning light rays. */}
    <View style={{ flex: 1, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", padding: 16, overflow: "hidden" }}>
      <Night />
      <Animated.Image source={BURST} pointerEvents="none" resizeMode="contain" style={{ position: "absolute", width: 560, height: 560, top: sh * .42 - 280, opacity: .5, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }} />
      {!gone && <View style={{ position: "absolute", top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
        {!result && <Text style={{ fontFamily: sans, fontSize: 13, fontWeight: "700", letterSpacing: 2, color: C.white, opacity: .85, marginBottom: 6 }}>{s.from(cname)}</Text>}
        <Animated.View style={{ transformOrigin: "50% 60%", transform: [{ rotate: shake.interpolate({ ...kf(PACK_KF.shake, 1), outputRange: PACK_KF.shake.map((r) => `${r[1]}deg`) }) }] }}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.tap} disabled={busy || !!result} onPress={() => void tear()}>
            <PackArt width={W} city={cname} cover={pack.cover} foil={pack.foil} idle={!busy && !result} bodyStyle={bodyStyle} stripStyle={stripStyle} />
          </Pressable>
        </Animated.View>
        {!result && <Text style={{ fontFamily: sans, fontSize: 13, color: C.white, opacity: busy ? 0 : .7, marginTop: -W * .06 }}>{s.tap}</Text>}
      </View>}
      {result && <View style={{ alignItems: "center", gap: 18, width: "100%" }}>
        <Text style={{ fontFamily: sans, fontSize: 14, fontWeight: "900", letterSpacing: 3, color: C.white }}>{cname} · {s.packSize(result.stickers.length)}</Text>
        <View style={{ flexDirection: "row", gap: sw < 400 ? 8 : 14, justifyContent: "center" }}>
          {result.stickers.map((x, k) => <Animated.View key={k} style={{ width: sw < 400 ? 104 : 120, height: 186, justifyContent: "flex-end", alignItems: "center", gap: 6, paddingTop: 10, paddingHorizontal: 8, paddingBottom: 8,
            borderRadius: 14, backgroundColor: BOX[x.colour].bg, borderWidth: 1.5, borderColor: BOX[x.colour].line, opacity: pops[k],
            transform: [{ translateY: pops[k].interpolate({ inputRange: [0, 1], outputRange: [80, 0] }) }, { scale: pops[k].interpolate({ inputRange: [0, 1], outputRange: [.3, 1] }) }, { rotate: pops[k].interpolate({ inputRange: [0, 1], outputRange: ["-20deg", "0deg"] }) }] }}>
            <View style={{ flex: 1, justifyContent: "center" }}><Sticker art={x.art_key} colour={x.colour} size={70} /></View>
            <Text numberOfLines={2} style={{ fontFamily: serif, fontWeight: "500", fontSize: 12.5, lineHeight: 16, color: C.ink, textAlign: "center" }}>{name(x.vessel_id)}</Text>
            <View style={{ height: 18 }}>{x.is_new && <Text style={{ fontFamily: sans, fontWeight: "700", fontSize: 10, color: C.white, backgroundColor: C.wax, borderRadius: 999, paddingHorizontal: 6, overflow: "hidden" }}>{s.isNew}</Text>}</View>
          </Animated.View>)}
        </View>
        <View style={{ width: "100%", maxWidth: 320, gap: 10, marginTop: 10, opacity: ready ? 1 : 0 }} pointerEvents={ready ? "auto" : "none"}>
          <NightButton label={s.seeMine} onPress={() => close("mine")} /><NightButton ghost label={s.another} onPress={() => close("shop")} />
        </View>
      </View>}
      <Confetti shot={shot} width={sw} count={40} still={reduced} />
      {error !== "" && <View style={{ position: "absolute", bottom: 40, left: 16, right: 16, gap: 8, alignItems: "center" }}><Toast message={error} /><Pill title={s.close} kind="ghost" onPress={() => close("shop")} style={{ maxWidth: 300 }} /></View>}
    </View>
  </Modal>;
}

/** One found sticker, large: its name, tier and how many you hold. */
function StickerSheet({ cat, pick, wallet, cname, onClose }: { cat: Catalogue; pick: string | null; wallet: Wallet; cname: (c: StickerCity) => string; onClose: () => void }) {
  const name = useStickerName();
  const s = useStickerText(), { language } = useLanguage();
  const [cityId, vessel] = pick?.split("/") ?? [];
  const c = cat.cities.find((x) => x.city_id === cityId), x = c?.stickers.find((v) => v.vessel_id === vessel);
  return <Sheet visible={!!(c && x)} onClose={onClose}>
    {c && x && <>
      <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 19, color: C.ink, textAlign: "center" }}>{name(x.vessel_id)}</Text>
      <View style={{ alignItems: "center", paddingTop: 6, paddingBottom: 2 }}><Sticker art={x.art_key} colour={x.colour} size={150} /></View>
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 }}>
        <Text style={{ fontFamily: serif, fontSize: 14, color: C.muted }}>{cname(c)}</Text><TierTag c={x.colour} />
        <Text style={{ fontFamily: serif, fontWeight: "500", fontSize: 14, color: C.ink }}>× {held(wallet, c.city_id, x.vessel_id)}</Text>
      </View>
      {/* A phrase: how to say it and what it means, printed like a note on the page. */}
      {PHRASE_INFO[x.vessel_id] && <View style={{ alignSelf: "stretch", marginTop: 6, gap: 2, paddingTop: 10, borderTopWidth: 1, borderStyle: "dashed", borderTopColor: "rgba(201,161,90,.55)" }}>
        {([[s.romanisation, PHRASE_INFO[x.vessel_id].say], [s.meaning, PHRASE_INFO[x.vessel_id][language]]] as const).map(([k, v]) =>
          <View key={k} style={{ flexDirection: "row", gap: 12, paddingVertical: 3 }}>
            <Text style={{ fontFamily: serif, fontSize: 13.5, color: C.brassInk, width: 44 }}>{k}</Text>
            {/* Tâi-lô uses combining marks (a̍, U+030D) the app's fonts don't draw, so the reading uses the system font. */}
            <Text style={{ flex: 1, fontFamily: k === s.romanisation ? SYSTEM : serif, fontSize: 14.5, lineHeight: 21, color: C.ink }}>{v}</Text>
          </View>)}
      </View>}
    </>}
  </Sheet>;
}
