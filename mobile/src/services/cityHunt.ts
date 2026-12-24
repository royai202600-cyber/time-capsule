// City Hunt (docs/design/city-hunt.md). Signed-in players use the server functions.
// Signed-out development retains a preview that counts progress on this device only
// and grants no reward.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { distanceMeters } from "./data";
import { GAME_ACTION_RADIUS_M, cityHuntNameZh, onGameEvent, type Coords, type Waypost } from "./game";
import { runClock } from "./huntClock";
import { sampleCityHunts } from "./onFoot";


import type { CityHuntQuestType } from "./questTypes";
import type { Quest } from "./quests";
export type { CityHuntQuestType } from "./questTypes";
export type CityHuntQuest = { key: CityHuntQuestType; goal: number; count: number };
export type Hunt = {
  id: string; name_zh: string; name_en: string; city_zh: string; city_en: string;
  starts_at: string; ends_at: string;
  keeper: { lat: number; lng: number };
  area: { lat: number; lng: number; radius_m: number };
  landmark: string;
  /** Where the Keeper stands and the Landmark's name, for his lines. Optional until the backend returns them. */
  keeper_spot_zh?: string; keeper_spot_en?: string;
  landmark_name_zh?: string; landmark_name_en?: string;
  reward: { xp: number; gold: number };
  quests: CityHuntQuest[];
  joined_at: string | null; checked_in_at: string | null; finished_at: string | null;
  /** Timed runs (docs/design/city-orienteering.md). Absent until the backend returns them: the hunt is then untimed. */
  time_limit_min?: number | null; run_started_at?: string | null; run_ends_at?: string | null;
  best_s?: number | null; today_s?: number | null; finished_today?: boolean;
  /** Signed-out development preview, counted on this device only. */
  preview?: boolean;
  /** Map builder R3: not public yet; only admin members see and play it. */
  staff_only?: boolean;
  /** Release 3: the style, the order rule (the server locks the pins) and how close you must be. Older servers send none. */
  style?: "challenge" | "orienteering"; route_mode?: "any" | "ordered"; pickup_radius_m?: number | null;
  /** This run's places and when I punched each, also after the run is finished. */
  punches?: { quest_id: string; ordinal: number; name_zh: string; name_en: string; lat: number; lng: number; at: string | null; type?: Quest["type"] }[];
};
/** How close a player must be to the Keeper and the quests: the hunt's own circle, else the normal map's. */
export const cityReach = (h: Pick<Hunt, "pickup_radius_m">) =>
  h.pickup_radius_m && h.pickup_radius_m >= 20 && h.pickup_radius_m <= GAME_ACTION_RADIUS_M ? h.pickup_radius_m : GAME_ACTION_RADIUS_M;
export type HuntFinish = { hunt: Hunt; xp_gained: number; gold_gained: number; /** A sticker pack, the first time only. */ pack?: unknown };

/** Fallbacks for hunts whose server object doesn't carry the spot names yet. */
const KNOWN_NAMES: Record<string, { spot: { zh: string; en: string }; landmark: { zh: string; en: string } }> = {
  "xinyi-2026-11": { spot: { zh: "市府廣場", en: "Civic Square" }, landmark: { zh: "101", en: "101" } },
};
/** Where the Keeper stands, or null (his line then says "the starting point"). */
export const keeperSpot = (h: Hunt, language: "zh" | "en") =>
  (language === "zh" ? h.keeper_spot_zh : h.keeper_spot_en) || KNOWN_NAMES[h.id]?.spot[language] || null;
/** The Landmark's name for his lines, or null (he then says "the Landmark"). */
export const landmarkName = (h: Hunt, language: "zh" | "en") =>
  // Preserve the approved Xinyi Keeper line ("101") when the server adds the full Waypost name.
  (h.id === "xinyi-2026-11" ? KNOWN_NAMES[h.id].landmark[language] : null)
  || (language === "zh" ? h.landmark_name_zh : h.landmark_name_en) || KNOWN_NAMES[h.id]?.landmark[language] || null;
/** A quest's goal, for his lines. */
export const questGoal = (h: Hunt, key: CityHuntQuestType) => h.quests.find((s) => s.key === key)?.goal ?? 0;

export const huntStatus = (h: Hunt, now = Date.now()) =>
  now < new Date(h.starts_at).getTime() ? "upcoming" : now > new Date(h.ends_at).getTime() ? "closed" : "open";
const quest = (h: Hunt, key: CityHuntQuestType) => h.quests.find((s) => s.key === key);
/** Quests between check-in and the return are all done: time to go back to the Keeper. */
/**
 * Every quest is done, so it's time to go back to the Keeper. With located quests (HL-C3) that is every located
 * quest done, as city_hunt_finish checks; pass null for a hunt still on the old step counts.
 */
export const readyToReturn = (h: Hunt, located: Quest[] | null = null) => !!h.checked_in_at && !h.finished_at
  && (located ? located.length > 0 && located.every((q) => q.done)
    : h.quests.filter((s) => s.key !== "checkin" && s.key !== "return").every((s) => s.count >= s.goal));
/** The seal over the Keeper's head: ! (a quest for you), ✓ (come back) or nothing. */
export const keeperMark = (h: Hunt, located: Quest[] | null = null): "!" | "✓" | null =>
  h.finished_at ? null : readyToReturn(h, located) ? "✓" : !h.checked_in_at ? "!" : null;

// ---------- live ----------
// Call through the client (never a detached supabase.rpc, which loses its `this`).
type RpcResult = { data: unknown; error: { message?: string; code?: string } | null };
const rpc = (fn: string, args?: Record<string, unknown>): Promise<RpcResult> =>
  (supabase as unknown as { rpc: (f: string, a?: Record<string, unknown>) => Promise<RpcResult> }).rpc(fn, args);
const missing = (e: { message?: string; code?: string } | null) => !!e && (e.code === "PGRST202" || /could not find the function|does not exist/i.test(e.message ?? ""));
const CODES = ["too_far", "closed", "not_joined", "not_checked_in", "incomplete", "already_finished", "too_fast", "time_up"] as const;
export type HuntErrorCode = typeof CODES[number] | "unknown";
export class HuntError extends Error { constructor(public code: HuntErrorCode) { super(code); } }
// The server's messages ("join first", "check in first", "already finished") mapped to our codes.
const ALIASES: [string, HuntErrorCode][] = [["join first", "not_joined"], ["check in first", "not_checked_in"], ["already finished", "already_finished"]];
const fail = (e: { message?: string } | null) => {
  if (!e) return;
  const m = e.message ?? "";
  throw new HuntError(ALIASES.find(([text]) => m.includes(text))?.[1] ?? CODES.find((c) => m.includes(c)) ?? "unknown");
};
const fromServer = (hunt: Hunt): Hunt => {
  const named = { ...hunt, name_zh: cityHuntNameZh(hunt.name_zh) };
  return named;
};
const signedIn = async () => !!(await supabase.auth.getSession()).data.session;

// ---------- preview (device-only) ----------
const XINYI = {
  id: "xinyi-2026-11", name_zh: "信義城市定向", name_en: "Xinyi City Hunt", city_zh: "台北", city_en: "Taipei",
  starts_at: "2026-11-10T00:00:00+08:00", ends_at: "2026-11-30T23:59:59+08:00",
  keeper: { lat: 25.037546, lng: 121.562754 }, area: { lat: 25.033263, lng: 121.564887, radius_m: 1200 },
  landmark: "Taipei 101", reward: { xp: 300, gold: 5 }, time_limit_min: 60,
};
type Progress = { joined_at: string | null; checked_in_at: string | null; finished_at: string | null; spun: string[]; restored: number; won: number; best_s?: number | null; today_s?: number | null };
const empty = (): Progress => ({ joined_at: null, checked_in_at: null, finished_at: null, spun: [], restored: 0, won: 0 });
let previewUser = "";
let previewHunt: Hunt | null = null;
let progress: Progress = empty();
const changed = new Set<() => void>();
export const onHuntChange = (l: () => void) => { changed.add(l); return () => { changed.delete(l); }; };
const key = () => `tc-hunt-preview-${previewUser}-${previewHunt?.id}`;
const save = () => { void AsyncStorage.setItem(key(), JSON.stringify(progress)).catch(() => {}); changed.forEach((l) => l()); };
const offset = (at: Coords, north: number, east: number) => ({ lat: at.lat + north / 110540, lng: at.lng + east / (111320 * Math.cos(at.lat * Math.PI / 180)) });

function buildPreview(at: Coords, known: Waypost[]): Hunt {
  // Signed out in development: a small hunt around wherever you are, using the stand-in Wayposts.
  if (previewHunt && previewHunt.id === "dev-hunt") return previewHunt;
  return asPreview({
    ...XINYI, id: "dev-hunt", name_zh: "測試定向", name_en: "Test Hunt", city_zh: "這附近", city_en: "Nearby",
    starts_at: new Date(Date.now() - 3_600_000).toISOString(), ends_at: new Date(Date.now() + 3 * 3_600_000).toISOString(),
    keeper: offset(at, 40, -30), area: { ...at, radius_m: 1200 },
    landmark: known.find((w) => w.kind === "landmark")?.id ?? ""
  });
}
type Base = Omit<Hunt, "quests" | "joined_at" | "checked_in_at" | "finished_at" | "preview">;
const asPreview = (h: Base): Hunt => ({ ...h, preview: true, joined_at: null, checked_in_at: null, finished_at: null, quests: [] });
function withProgress(h: Hunt): Hunt {
  const goals = previewGoals(h);
  return {
    ...h, joined_at: progress.joined_at, checked_in_at: progress.checked_in_at, finished_at: progress.finished_at,
    run_started_at: progress.checked_in_at, best_s: progress.best_s ?? null, today_s: progress.today_s ?? null,
    quests: [
      { key: "checkin", goal: 1, count: progress.checked_in_at ? 1 : 0 },
      { key: "spin", goal: goals.spin, count: Math.min(goals.spin, progress.spun.length) },
      { key: "restore", goal: goals.restore, count: Math.min(goals.restore, progress.restored) },
      { key: "landmark", goal: 1, count: Math.min(1, progress.won) },
      { key: "return", goal: 1, count: progress.finished_at ? 1 : 0 },
    ],
  };
}
// The signed-out stand-in has only two common Wayposts.
const previewGoals = (h: Hunt) => h.id === "dev-hunt" ? { spin: 2, restore: 3 } : { spin: 3, restore: 5 };
const counting = () => !!previewHunt && !!progress.checked_in_at && !progress.finished_at && huntStatus(previewHunt) === "open"
  && runClock({ ...previewHunt, checked_in_at: progress.checked_in_at, finished_at: null }).state !== "up";
onGameEvent((e) => {
  const h = previewHunt;
  if (!h || !counting()) return;
  // Any Waypost inside the hunt area counts, each one once.
  if (e.kind === "spin" && distanceMeters(h.area.lat, h.area.lng, e.lat, e.lng) <= h.area.radius_m && !progress.spun.includes(e.waypost)) { progress.spun.push(e.waypost); save(); }
  if (e.kind === "restore" && distanceMeters(h.area.lat, h.area.lng, e.lat, e.lng) <= h.area.radius_m) { progress.restored += 1; save(); }
  if (e.kind === "landmark" && e.waypost === h.landmark) { progress.won += 1; save(); }
});
// Live hunts: the server counts. Tell the screen to refresh after any counted action.
onGameEvent(() => { if (!previewHunt) changed.forEach((l) => l()); });

async function loadPreview(userId: string, at: Coords, known: Waypost[]): Promise<Hunt[]> {
  const next = buildPreview(at, known);
  if (!next) return [];
  if (previewUser !== userId || previewHunt?.id !== next.id) {
    previewUser = userId; previewHunt = next;
    progress = empty();
    try { const raw = await AsyncStorage.getItem(key()); if (raw) progress = { ...empty(), ...JSON.parse(raw) }; } catch { /* start fresh */ }
  } else previewHunt = next;
  return [withProgress(previewHunt)];
}
const near = (at: Coords | null, p: { lat: number; lng: number }) => !!at && distanceMeters(at.lat, at.lng, p.lat, p.lng) <= GAME_ACTION_RADIUS_M;

let liveMissing = false;
export const hunt = {
  /** Open and upcoming hunts. `known` is what the map already loaded, `previewAllowed` is dev or the test account. */
  async list(args: { userId: string; at: Coords; known: Waypost[]; previewAllowed: boolean }): Promise<Hunt[]> {
    const samples = sampleCityHunts();
    const live = await signedIn();
    if (live && !liveMissing) {
      const { data, error } = await rpc("city_hunt_list", { p_lat: args.at.lat, p_lng: args.at.lng });
      if (!error) { previewHunt = null; return [...((data as Hunt[] | null) ?? []).map(fromServer), ...samples]; }
      if (!missing(error)) fail(error);
      liveMissing = true;
    }
    const preview = __DEV__ && !live && args.previewAllowed ? await loadPreview(args.userId, args.at, args.known) : [];
    return [...preview, ...samples];
  },
  async join(h: Hunt): Promise<Hunt> {
    if (!h.preview) { const { data, error } = await rpc("city_hunt_join", { p_hunt: h.id }); fail(error); return fromServer(data as Hunt); }
    if (huntStatus(h) === "closed") throw new HuntError("closed");
    progress.joined_at ??= new Date().toISOString(); save();
    return withProgress(previewHunt!);
  },
  async checkIn(h: Hunt, at: Coords | null): Promise<Hunt> {
    if (!h.preview) {
      if (!at) throw new HuntError("too_far");
      const { data, error } = await rpc("city_hunt_check_in", { p_hunt: h.id, p_lat: at.lat, p_lng: at.lng, p_accuracy: at.accuracy ?? 10 });
      fail(error); return fromServer(data as Hunt);
    }
    if (huntStatus(h) !== "open") throw new HuntError("closed");
    if (!near(at, h.keeper)) throw new HuntError("too_far");
    progress.joined_at ??= new Date().toISOString();
    // Out of time: checking in again starts a fresh run.
    if (runClock(withProgress(previewHunt!)).state === "up") progress = { ...empty(), joined_at: progress.joined_at, best_s: progress.best_s };
    progress.checked_in_at ??= new Date().toISOString(); save();
    return withProgress(previewHunt!);
  },
  async finish(h: Hunt, at: Coords | null): Promise<HuntFinish> {
    if (!h.preview) {
      if (!at) throw new HuntError("too_far");
      const { data, error } = await rpc("city_hunt_finish", { p_hunt: h.id, p_lat: at.lat, p_lng: at.lng, p_accuracy: at.accuracy ?? 10 });
      fail(error);
      const result = data as HuntFinish;
      return { ...result, hunt: fromServer(result.hunt) };
    }
    if (!near(at, h.keeper)) throw new HuntError("too_far");
    if (!readyToReturn(h)) throw new HuntError("incomplete");
    if (runClock(h).state === "up") throw new HuntError("time_up");
    progress.finished_at = new Date().toISOString();
    if (h.time_limit_min && progress.checked_in_at) {
      progress.today_s = Math.round((Date.now() - new Date(progress.checked_in_at).getTime()) / 1000);
      progress.best_s = Math.min(progress.best_s ?? Infinity, progress.today_s);
    }
    save();
    // The preview grants nothing: rewards only ever come from the server.
    return { hunt: withProgress(previewHunt!), xp_gained: 0, gold_gained: 0 };
  },
  /** Hunt stamps finished in the preview, shown in the Passport alongside the server's. */
  previewStamps(): { id: string; name_zh: string; name_en: string; at: string }[] {
    return previewHunt && progress.finished_at ? [{ id: previewHunt.id, name_zh: previewHunt.name_zh, name_en: previewHunt.name_en, at: progress.finished_at }] : [];
  },
};
