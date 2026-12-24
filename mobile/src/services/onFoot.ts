// Hunts on foot: the two styles (City Challenge, Orienteering), the punch card of a run, and its replay.
// The route is only held in memory while the app is open: nothing is written on the phone, and it is only sent if you
// choose to save it for that run.
// The contract is Codex's Release 3 backend. Until it is live, development builds have sample hunts.
import type { Hunt } from "./cityHunt";
import type { QuestKind } from "./quests";
import { distanceMeters } from "./data";
import { eventHunts } from "./groupEvent";
import {
  byRank, cleanCode, fromHome, inOrder, pickupRadius, placed, privateHunt, PrivateHuntError,
  type LeaderRow, type PrivateHunt, type Quest,
} from "./privateHunt";
import { supabase } from "./supabase";
import { ON_FOOT_HUNT, ON_FOOT_HUNT_BACKEND, ON_FOOT_SAMPLE } from "./onFootFlag";
export { ON_FOOT_HUNT, ON_FOOT_HUNT_BACKEND, ON_FOOT_SAMPLE };

/** challenge: reach the place and do its quest. orienteering: reach the flag, punch, move on. */
export type HuntStyle = "challenge" | "orienteering";
export const STYLES: readonly HuntStyle[] = ["challenge", "orienteering"];
export const isOrienteering = (h: { style?: HuntStyle; play_mode?: string }) =>
  ON_FOOT_HUNT && h.style === "orienteering" && h.play_mode !== "from_home";

/** One place of a run, and when I punched it (null: not yet). */
export type Stop = { id: string; n: number; name_zh: string; name_en: string; lat: number; lng: number; at: string | null; /** What you do there, for its quest pin. */ type?: Quest["quest_type"] };
export type RunKind = "private" | "city";
/** A run on foot, the same shape for a private hunt and a City Hunt. */
export type Run = {
  kind: RunKind; id: string; name_zh: string; name_en: string;
  started_at: string | null; ends_at: string | null; finished_at: string | null;
  area: { lat: number; lng: number; radius_m: number }; stops: Stop[];
  /** Orienteering is played and replayed on an orienteering map. */ style: HuntStyle; /** Visited in order. */ ordered: boolean;
};
export function privateRunOf(h: PrivateHunt): Run {
  const past = ON_FOOT_SAMPLE ? pastOf(h.id) : undefined;
  return {
    kind: "private", id: h.id, style: isOrienteering(h) ? "orienteering" : "challenge", ordered: h.route_mode === "ordered",
    name_zh: past?.nameZh ?? h.name, name_en: past?.name ?? h.name,
    started_at: h.started_at ?? h.run_started_at ?? null, ends_at: h.run_ends_at ?? null, finished_at: h.finished_at, area: h.area,
    stops: inOrder(h).filter(placed).map((w, i) => ({ id: w.id, n: i + 1, name_zh: past?.flags[i]?.nameZh ?? w.name, name_en: past?.flags[i]?.name ?? w.name, lat: w.location_lat, lng: w.location_lng, at: w.done_at ?? null, type: w.quest_type })),
  };
}
export function cityRunOf(h: Hunt): Run {
  return {
    kind: "city", id: h.id, style: isOrienteering(h) ? "orienteering" : "challenge", ordered: h.route_mode === "ordered", name_zh: h.name_zh, name_en: h.name_en,
    started_at: h.run_started_at ?? h.checked_in_at, ends_at: h.run_ends_at ?? null, finished_at: h.finished_at, area: h.area,
    stops: [...(h.punches ?? [])].sort((a, b) => a.ordinal - b.ordinal).map((p) => ({ id: p.quest_id, n: p.ordinal, name_zh: p.name_zh, name_en: p.name_en, lat: p.lat, lng: p.lng, at: p.at, type: p.type })),
  };
}
const seconds = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));
/** Seconds from the start of the run to this punch, or null. */
export const punchTime = (run: Run, stop: Stop) => run.started_at && stop.at ? seconds(run.started_at, stop.at) : null;
export const totalTime = (run: Run) => run.started_at && run.finished_at ? seconds(run.started_at, run.finished_at) : null;

// ---------- the route, in memory until it is saved ----------
/** Seconds since the start of the run, and where. */
export type RoutePoint = { t: number; lat: number; lng: number };
export const MAX_POINTS = 2000;
const MIN_STEP_M = 4, MIN_STEP_S = 3, WORST_ACCURACY_M = 60;

/** Adds a point if it says something new. A route that gets too long keeps every other point, and both ends. */
export function addPoint(route: RoutePoint[], p: RoutePoint): RoutePoint[] {
  const last = route[route.length - 1];
  if (last && (p.t - last.t < MIN_STEP_S || distanceMeters(last.lat, last.lng, p.lat, p.lng) < MIN_STEP_M)) return route;
  const next = [...route, p];
  return next.length <= MAX_POINTS ? next : next.filter((_, i) => i % 2 === 0 || i === next.length - 1);
}
const routes = new Map<string, RoutePoint[]>();
const keyOf = (run: Pick<Run, "kind" | "id" | "started_at">) => `${run.kind}:${run.id}:${run.started_at}`;
export const runRecorder = {
  /** Called with every new position while a run is on. */
  add(run: Run, fix: { lat: number; lng: number; accuracy?: number | null; at?: number }): void {
    if (!ON_FOOT_HUNT || !run.started_at || run.finished_at || (fix.accuracy ?? 0) > WORST_ACCURACY_M) return;
    const now = Date.now();
    if (run.ends_at && now > Date.parse(run.ends_at)) return;
    if (distanceMeters(run.area.lat, run.area.lng, fix.lat, fix.lng) > run.area.radius_m) return;
    const key = keyOf(run);
    const before = routes.get(key) ?? [];
    const after = addPoint(before, { t: Math.max(0, Math.round((now - Date.parse(run.started_at)) / 1000)), lat: +fix.lat.toFixed(5), lng: +fix.lng.toFixed(5) });
    routes.set(key, after);
  },
  route: (run: Run): RoutePoint[] => routes.get(keyOf(run)) ?? [],
  /** The part the server accepts: before the finish by its clock, and inside the hunt. One point outside would refuse the whole route. */
  fitting(run: Run): RoutePoint[] {
    if (!run.started_at || !run.finished_at) return [];
    const total = Date.parse(run.finished_at) - Date.parse(run.started_at);
    return runRecorder.route(run).filter((p) => p.t * 1000 < total && distanceMeters(run.area.lat, run.area.lng, p.lat, p.lng) < run.area.radius_m);
  },
  /** Once it is saved. */
  forget(run: Run): void { routes.delete(keyOf(run)); },
};

// ---------- saved routes ----------
/** A run someone chose to share. `punches` are seconds since its start. */
export type SavedRoute = {
  id: string; user: string; name: string; avatar?: Record<string, unknown> | null; you: boolean; duration_s: number;
  /** The start of the run it was saved from. */ started_at?: string | null;
  points: RoutePoint[]; punches: { quest_id: string; t: number }[];
};
/** My saved route of exactly this run, never an earlier one of mine. */
export const savedFrom = (list: SavedRoute[], run: Pick<Run, "started_at">) =>
  list.find((r) => r.you && !!r.started_at && !!run.started_at && Date.parse(r.started_at) === Date.parse(run.started_at));
/** Mine first, then the fastest. */
export const byTime = (list: SavedRoute[]) => [...list].sort((a, b) => Number(b.you) - Number(a.you) || a.duration_s - b.duration_s);
/** Where a runner is `t` seconds in, on the line between two points. */
export function routeAt(points: RoutePoint[], t: number): RoutePoint {
  const i = points.findIndex((p) => p.t >= t);
  if (i === 0) return points[0]!;
  if (i < 0) return points[points.length - 1]!;
  const a = points[i - 1]!, b = points[i]!, k = (t - a.t) / Math.max(1, b.t - a.t);
  return { t, lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k };
}
/** When a saved run is over: you may stand still at the last flag, so its last punch can come after its last recorded place. */
export const runEnd = (r: Pick<SavedRoute, "points" | "punches" | "duration_s">) =>
  Math.max(r.duration_s, r.points[r.points.length - 1]?.t ?? 0, ...r.punches.map((p) => p.t));
const rpc = async <T>(fn: string, args: object): Promise<T> => {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new Error(error.message);
  return data as T;
};
export const savedRoutes = {
  /** The routes I may watch: a private hunt's members', or for a City Hunt mine and my friends'. */
  async list(run: Run): Promise<SavedRoute[]> {
    if (ON_FOOT_HUNT_BACKEND) return byTime(await rpc<SavedRoute[]>("hunt_routes", { p_kind: run.kind, p_hunt: run.id }));
    if (!ON_FOOT_SAMPLE) return [];
    return byTime(run.id === FOOT_SAMPLE_ID ? [...sample.routes, ...CREW()] : pastOf(run.id)?.routes ?? []);
  },
  async save(run: Run, points: RoutePoint[]): Promise<void> {
    if (ON_FOOT_HUNT_BACKEND) await rpc("hunt_route_save", { p_kind: run.kind, p_hunt: run.id, p_points: points, p_started_at: run.started_at });
    else sample.routes.push({ id: `sample-route-me-${Date.now()}-${sample.routes.length}`, user: "me", name: "", you: true, started_at: run.started_at, points,
      duration_s: totalTime(run) ?? points[points.length - 1]!.t, punches: run.stops.flatMap((s) => { const t = punchTime(run, s); return t == null ? [] : [{ quest_id: s.id, t }]; }) });
  },
  async remove(id: string): Promise<void> {
    if (ON_FOOT_HUNT_BACKEND) await rpc("hunt_route_delete", { p_id: id });
    else for (const l of [sample, ...PASTS]) l.routes = l.routes.filter((r) => r.id !== id);
  },
};

// ---------- development sample: orienteering around Taipei's Civic Square ----------
export const FOOT_SAMPLE_ID = "sample-on-foot";
export const FOOT_SAMPLE_CODE = "TPE040";
type Flag = { name: string; nameZh?: string; lat: number; lng: number };
type FlagName = string | [zh: string, en: string];
/** Made-up runners on real ground: every route follows OpenStreetMap paths and squares and stays out of the buildings. */
type Course = { start: number[]; flags: number[][]; runs: { user: string; points: number[]; punches: number[][] }[] };
const COURSES: Record<string, Course> = typeof __DEV__ !== "undefined" && __DEV__ && ON_FOOT_SAMPLE ? require("./samples/footRuns.json") : {};
const flagsOf = (c: Course, names: FlagName[]): Flag[] => c.flags.map(([lat, lng], i) => {
  const label = names[i]!;
  return { lat: lat!, lng: lng!, name: typeof label === "string" ? label : label[1], nameZh: typeof label === "string" ? undefined : label[0] };
});
const PEOPLE: Record<string, { name: string; pic: string }> = { me: { name: "", pic: "01" }, mei: { name: "Mei", pic: "01" }, kai: { name: "Kai", pic: "05" }, lin: { name: "Lin", pic: "03" }, tom: { name: "Tom", pic: "07" } };
/** A point is three whole numbers: tenths of a second, then millionths of a degree from the start. */
const runsOf = (c: Course, hunt: string): SavedRoute[] => c.runs.map((r) => {
  const points: RoutePoint[] = [];
  for (let i = 0; i < r.points.length; i += 3) points.push({ t: r.points[i]! / 10, lat: c.start[0]! + r.points[i + 1]! / 1e6, lng: c.start[1]! + r.points[i + 2]! / 1e6 });
  const { name, pic } = PEOPLE[r.user]!;
  const punches = r.punches.map(([n, t]) => ({ quest_id: `${hunt}-${n}`, t: t! }));
  const duration_s = Math.round(Math.max(points.at(-1)!.t, punches.at(-1)?.t ?? 0));
  return { id: `${hunt}-route-${r.user}`, user: r.user, name, avatar: { set: "illus", id: pic }, you: r.user === "me", duration_s, points, punches };
});
const FLAGS = ON_FOOT_SAMPLE ? flagsOf(COURSES.civic!, ["北側路口 North junction", "西北角 North-west corner", "西側路口 West junction", "南側花園 South garden"]) : [];
const sample: { joined: string | null; started: string | null; finished: string | null; collected: string | null; done: Record<string, string>; routes: SavedRoute[] } =
  { joined: null, started: null, finished: null, collected: null, done: {}, routes: [] };
export const resetFootSample = () => Object.assign(sample, { joined: null, started: null, finished: null, collected: null, done: {}, routes: [] });
/** Only the sample can be run again from its run sheet: a fresh card and clock, and the runs you saved stay to race against. */
export const canRunAgain = (run: Run) => ON_FOOT_SAMPLE && run.id === FOOT_SAMPLE_ID && !!run.finished_at;
export const runAgain = () => Object.assign(sample, { started: null, finished: null, collected: null, done: {} });
const HOUR = 3_600_000, OPENED = Date.now();
function sampleHunt(): PrivateHunt {
  return {
    id: FOOT_SAMPLE_ID, name: "Civic Square Orienteering", join_code: FOOT_SAMPLE_CODE, status: "published",
    play_mode: "on_foot", style: "orienteering", pickup_radius_m: 40, route_mode: "any", leaderboard_visible: true,
    area: { lat: 25.0377, lng: 121.5623, radius_m: 500 }, guide_mode: "near", time_limit_min: 30,
    starts_at: new Date(OPENED - HOUR).toISOString(), ends_at: new Date(OPENED + 48 * HOUR).toISOString(),
    started_at: sample.started, run_started_at: sample.started,
    run_ends_at: sample.started ? new Date(Date.parse(sample.started) + 30 * 60_000).toISOString() : null,
    joined_at: sample.joined, finished_at: sample.finished, reward_collected_at: sample.collected,
    points: Object.keys(sample.done).length * 10,
    quests: FLAGS.map((f, i) => ({ id: `${FOOT_SAMPLE_ID}-${i + 1}`, ordinal: i + 1, name: f.name, quest_type: "arrive" as const, points: 10,
      location_lat: f.lat, location_lng: f.lng, image: "tpl:park", arrive_check: "gps" as const, done_at: sample.done[`${FOOT_SAMPLE_ID}-${i + 1}`] ?? null })),
  };
}
const CREW = () => runsOf(COURSES.civic!, FOOT_SAMPLE_ID);

/** More samples: hunts already finished with friends, so there are replays of both styles to watch at once. */
export const PAST_SAMPLE_ID = "sample-on-foot-past";
type Past = {
  id: string; name: string; nameZh?: string; code?: string; hoursAgo: number;
  area: { lat: number; lng: number; radius_m?: number }; routeMode?: "ordered" | "any";
  city?: { zh: string; en: string; landmark: string };
  flags: Flag[]; routes: SavedRoute[]; took: number; punches: SavedRoute["punches"];
  /** A City Challenge does these at its stops; without them it is orienteering. */
  quests?: QuestKind[];
};
function finishedSample(h: Omit<Past, "flags" | "routes" | "took" | "punches">, course: Course, names: FlagName[], quests?: Past["quests"]): Past {
  const began = new Date(OPENED - h.hoursAgo * HOUR).toISOString();
  const routes = runsOf(course, h.id).map((r) => ({ ...r, started_at: began }));
  return { ...h, quests, flags: flagsOf(course, names), routes, took: routes[0]!.duration_s, punches: routes[0]!.punches };
}
const PASTS: Past[] = ON_FOOT_SAMPLE && __DEV__ ? [
  finishedSample({ id: PAST_SAMPLE_ID, name: "Daan Park Orienteering", code: "TPE041", hoursAgo: 26, area: { lat: 25.0299, lng: 121.5357 } }, COURSES.daan!,
    ["東側步道 East path", "西側步道 West path", "中央步道 Middle path", "東南步道 South-east path", "西側路口 West junction", "南側路口 South junction", "南側步道 South path"]),
  finishedSample({ id: `${PAST_SAMPLE_ID}-2`, name: "Liberty Square Orienteering", code: "TPE042", hoursAgo: 74, area: { lat: 25.0357, lng: 121.5204 } }, COURSES.liberty!,
    ["廣場東側 East of the square", "北側步道 North path", "紀念堂北側 North of the hall", "紀念堂東側 East of the hall", "南側步道 South path", "戲劇院旁 By the theater"]),
  finishedSample({ id: `${PAST_SAMPLE_ID}-3`, name: "Yongkang Street City Challenge", code: "TPE043", hoursAgo: 50, area: { lat: 25.0308, lng: 121.5297 } }, COURSES.yongkang!,
    ["永康街 Yongkang Street", "永康街37巷 Lane 37", "永康街61巷 Lane 61", "麗水街 Lishui Street", "金華街 Jinhua Street"], ["arrive", "question", "price", "arrive", "question"]),
  finishedSample({
    id: "sample-replay-taipei", name: "Songshan City Challenge", nameZh: "松山城市挑戰", hoursAgo: 32,
    area: { lat: 25.0441, lng: 121.5604, radius_m: 390 },
    city: { zh: "台北", en: "Taipei", landmark: "Taipei 101" },
  }, COURSES.taipei!, [
    ["北側街角", "North corner"], ["北側步道", "North walkway"], ["生態池東側", "East of the pond"],
    ["生態池南側", "South of the pond"], ["棕櫚大道", "Palm Tree Avenue"], ["楓香大道", "Maple Tree Avenue"],
  ], ["arrive", "question", "price", "arrive", "catch", "question"]),
  finishedSample({
    id: "sample-replay-hong-kong", name: "Kowloon Park Orienteering", nameZh: "九龍公園定向", code: "HKG041",
    hoursAgo: 35, routeMode: "any", area: { lat: 22.3006, lng: 114.1701, radius_m: 370 },
  }, COURSES.hongkong!, [
    ["西南步道", "Southwest path"], ["西側步道", "West path"], ["北側轉角", "North bend"],
    ["北側小廣場", "North plaza"], ["東側步道", "East path"], ["南側花園步道", "South garden path"],
  ]),
  finishedSample({
    id: "sample-replay-macau", name: "Macau Old Town City Challenge", nameZh: "澳門舊城城市挑戰", code: "MAC041",
    hoursAgo: 38, routeMode: "any", area: { lat: 22.1950, lng: 113.5411, radius_m: 420 },
  }, COURSES.macau!, [
    ["門官圍", "Pátio do Mercado"], ["大三巴街", "Rua de S. Paulo"], ["德香里", "Beco da Romã"],
    ["老饕巷", "Travessa de Sancho Pança"], ["斜巷北段", "Upper lane"], ["美麗街", "Rua Formosa"],
  ], ["arrive", "question", "price", "catch", "arrive", "question"]),
  finishedSample({
    id: "sample-replay-singapore", name: "Gardens by the Bay Orienteering", nameZh: "濱海灣花園定向", hoursAgo: 41,
    area: { lat: 1.2816, lng: 103.8632, radius_m: 460 },
    city: { zh: "新加坡", en: "Singapore", landmark: "Merlion" },
  }, COURSES.singapore!, [
    ["南側步道", "South walkway"], ["西南花園", "Southwest garden"], ["巨樹林西側", "West of Supertree Grove"],
    ["湖畔花園", "Lakeside garden"], ["北側岔路", "North fork"], ["北側花園", "North garden"],
  ]),
  finishedSample({
    id: "sample-replay-tokyo", name: "Ueno Park Orienteering", nameZh: "上野公園定向", code: "TYO041",
    hoursAgo: 44, area: { lat: 35.7161, lng: 139.7744, radius_m: 430 },
  }, COURSES.tokyo!, [
    ["南側步道", "South path"], ["東南步道", "Southeast path"], ["公園東側", "East side"],
    ["北側廣場", "North plaza"], ["廣場西側", "West of the plaza"], ["北側步道", "North path"],
  ]),
  finishedSample({
    id: "sample-replay-seoul", name: "Seoul Forest City Challenge", nameZh: "首爾林城市挑戰", code: "SEL041",
    hoursAgo: 47, area: { lat: 37.5449, lng: 127.0400, radius_m: 455 },
  }, COURSES.seoul!, [
    ["東南步道", "Southeast path"], ["東側花園", "East garden"], ["北側岔路", "North fork"],
    ["北側步道", "North path"], ["湖畔北側", "North of the lake"], ["湖畔西側", "West of the lake"],
  ], ["arrive", "question", "price", "arrive", "catch", "question"]),
  finishedSample({
    id: "sample-replay-beijing", name: "Chaoyang Park Orienteering", nameZh: "朝陽公園定向", code: "PEK041",
    hoursAgo: 53, routeMode: "any", area: { lat: 39.9409, lng: 116.4800, radius_m: 375 },
  }, COURSES.beijing!, [
    ["西側林徑", "West woodland path"], ["西南彎道", "Southwest bend"], ["南側岔路", "South fork"],
    ["東南步道", "Southeast path"], ["健身道", "Fitness path"], ["東北步道", "Northeast path"],
    ["北側岔路", "North fork"],
  ]),
] : [];
const pastOf = (id: string) => PASTS.find((p) => p.id === id);
function pastHunt(p: Past): PrivateHunt {
  const began = OPENED - p.hoursAgo * HOUR, at = (t: number) => new Date(began + t * 1000).toISOString();
  return {
    ...sampleHunt(), id: p.id, name: p.nameZh ? `${p.nameZh} ${p.name}` : p.name, join_code: p.code!,
    style: p.quests ? "challenge" : "orienteering", route_mode: p.routeMode ?? "ordered", area: { radius_m: 500, ...p.area },
    starts_at: new Date(began - HOUR).toISOString(), ends_at: new Date(began + 2 * HOUR).toISOString(), joined_at: at(0),
    started_at: at(0), run_started_at: at(0), run_ends_at: at(1800), finished_at: at(p.took), reward_collected_at: at(p.took), points: p.flags.length * 10,
    quests: p.flags.map((f, i) => ({ id: `${p.id}-${i + 1}`, ordinal: i + 1, name: f.nameZh ? `${f.nameZh} ${f.name}` : f.name, quest_type: p.quests?.[i] ?? "arrive" as const, points: 10, location_lat: f.lat, location_lng: f.lng,
      image: "tpl:park", arrive_check: "gps" as const, done_at: at(p.punches.find((x) => x.quest_id === `${p.id}-${i + 1}`)!.t) })),
  };
}
/** Finished City Hunts enter the same list as server hunts so the replay uses cityRunOf. */
export function sampleCityHunts(): Hunt[] {
  if (!ON_FOOT_SAMPLE) return [];
  return PASTS.flatMap((p) => {
    if (!p.city) return [];
    const began = OPENED - p.hoursAgo * HOUR, at = (t: number) => new Date(began + t * 1000).toISOString();
    const started = at(0);
    return [{
      id: p.id, name_zh: p.nameZh ?? p.name, name_en: p.name, city_zh: p.city.zh, city_en: p.city.en,
      style: p.quests ? "challenge" : "orienteering", route_mode: p.routeMode ?? "ordered", pickup_radius_m: 40,
      keeper: { lat: p.area.lat, lng: p.area.lng }, area: { radius_m: 500, ...p.area }, landmark: p.city.landmark,
      starts_at: at(-3600), ends_at: at(3600), joined_at: started, checked_in_at: started,
      time_limit_min: 30, run_started_at: started, run_ends_at: at(1800), finished_at: at(p.took), preview: true,
      reward: { xp: 0, gold: 0 }, quests: [],
      punches: p.flags.map((flag, i) => {
        const quest_id = `${p.id}-${i + 1}`;
        return { quest_id, ordinal: i + 1, name_zh: flag.nameZh ?? flag.name, name_en: flag.name,
          lat: flag.lat, lng: flag.lng, at: at(p.punches.find((punch) => punch.quest_id === quest_id)!.t), type: p.quests?.[i] };
      }),
    }];
  });
}
const mine = (h: { id: string }) => h.id === FOOT_SAMPLE_ID;
const withSample: typeof privateHunt = {
  ...eventHunts,
  async mine(args) { const list = await eventHunts.mine(args); return [...(sample.joined ? [sampleHunt()] : []), ...PASTS.filter((past) => !past.city).map(pastHunt), ...list]; },
  async preview(code, at) { return cleanCode(code) === FOOT_SAMPLE_CODE ? sampleHunt() : eventHunts.preview(code, at); },
  async join(h) { if (!mine(h)) return eventHunts.join(h); sample.joined ??= new Date().toISOString(); return sampleHunt(); },
  async start(h, at) { if (!mine(h)) return eventHunts.start(h, at); sample.started ??= new Date().toISOString(); return sampleHunt(); },
  async collect(h, at) {
    if (!mine(h)) return eventHunts.collect(h, at);
    if (!sample.finished) throw new PrivateHuntError("not_finished");
    sample.collected ??= new Date().toISOString(); return sampleHunt();
  },
  async complete(h, w: Quest, at, answer, qr) {
    if (!mine(h)) return eventHunts.complete(h, w, at, answer, qr);
    if (!at || !placed(w) || distanceMeters(at.lat, at.lng, w.location_lat, w.location_lng) > pickupRadius(h)) throw new PrivateHuntError("too_far");
    sample.done[w.id] ??= new Date().toISOString();
    if (Object.keys(sample.done).length === FLAGS.length) sample.finished ??= new Date().toISOString();
    return { hunt: sampleHunt(), points_gained: w.points, tries_left: 3, wait_s: 0 };
  },
  async leaderboard(h) {
    const old = pastOf(h.id);
    if (old) return byRank(old.routes.map((r) => ({ user: r.user, name: r.name, avatar: r.avatar, points: old.flags.length * 10, duration_s: r.duration_s, you: r.you })));
    if (!mine(h)) return eventHunts.leaderboard(h);
    const s = sampleHunt();
    const crew: LeaderRow[] = CREW().map((r) => ({ user: r.user, name: r.name, avatar: r.avatar, points: 40, duration_s: r.duration_s }));
    return byRank([...crew, { user: "me", name: "", points: s.points, duration_s: totalTime(privateRunOf(s)), you: true }]);
  },
  async report(h) { if (!mine(h) && !pastOf(h.id)) await eventHunts.report(h); },
};
/** Every private hunt call Journey makes; in development it also knows the sample hunts. */
export const playedHunts = ON_FOOT_SAMPLE ? withSample : eventHunts;
export { fromHome };
