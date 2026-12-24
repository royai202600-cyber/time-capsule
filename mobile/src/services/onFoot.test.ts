import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubGlobal("__DEV__", true);
vi.mock("./onFootFlag", () => ({ ON_FOOT_HUNT_BACKEND: false, ON_FOOT_SAMPLE: true, ON_FOOT_HUNT: true }));
const setItem = vi.fn(async () => {});
const getSession = vi.fn<() => Promise<{ data: { session: object | null } }>>(async () => ({ data: { session: null } }));
const rpc = vi.fn<() => Promise<{ data: unknown; error: null }>>(async () => { throw new Error("offline"); });
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: async () => null, setItem, removeItem: async () => {} } }));
vi.mock("./supabase", () => ({ supabase: { rpc, auth: { getSession } } }));

const foot = await import("./onFoot");
const { huntProblems, blankDraft } = await import("./privateHuntOrganizer") as unknown as { huntProblems: (d: object, q: object[]) => string[]; blankDraft: () => object };
const admin = await import("./cityHuntAdmin");
const { onFootStrings } = await import("../features/hunt/onFootStrings");

const HERE = { lat: 25.0384, lng: 121.5634 };
const run = (over: object = {}) => ({ kind: "private" as const, id: "h", name_zh: "", name_en: "", style: "challenge" as const, ordered: false, started_at: new Date(Date.now() - 60_000).toISOString(), ends_at: null, finished_at: null,
  area: { ...HERE, radius_m: 500 }, stops: [], ...over });

describe("the route of a run", () => {
  it("skips points that say nothing new", () => {
    const one = foot.addPoint([], { t: 0, ...HERE });
    expect(foot.addPoint(one, { t: 1, lat: HERE.lat + .001, lng: HERE.lng })).toBe(one);
    expect(foot.addPoint(one, { t: 9, ...HERE })).toBe(one);
    expect(foot.addPoint(one, { t: 9, lat: HERE.lat + .001, lng: HERE.lng })).toHaveLength(2);
  });
  it("never grows past the limit and keeps both ends", () => {
    let r: { t: number; lat: number; lng: number }[] = [];
    for (let i = 0; i < 5000; i++) r = foot.addPoint(r, { t: i * 5, lat: 25 + i * .0001, lng: 121.5 });
    expect(r.length).toBeLessThanOrEqual(foot.MAX_POINTS);
    expect(r[0]!.t).toBe(0); expect(r[r.length - 1]!.t).toBe(4999 * 5);
  });
  it("records only a running hunt, inside its area, with a usable position, and never writes it on the phone", () => {
    const r = run({ id: "rec" });
    foot.runRecorder.add(r, { ...HERE, accuracy: 200 });
    foot.runRecorder.add(r, { lat: 25.2, lng: 121.5, accuracy: 5 });
    foot.runRecorder.add({ ...r, finished_at: new Date().toISOString() }, { ...HERE, accuracy: 5 });
    foot.runRecorder.add({ ...r, ends_at: new Date(Date.now() - 1000).toISOString() }, { ...HERE, accuracy: 5 });
    expect(foot.runRecorder.route(r)).toHaveLength(0);
    foot.runRecorder.add(r, { ...HERE, accuracy: 5 });
    expect(foot.runRecorder.route(r)).toHaveLength(1);
    foot.runRecorder.forget(r);
    expect(foot.runRecorder.route(r)).toHaveLength(0);
    expect(setItem).not.toHaveBeenCalled();
  });
  it("offers only the points the server accepts: before the finish and inside the area", () => {
    vi.useFakeTimers();
    const start = Date.parse("2026-12-20T08:00:00Z"), r = run({ id: "fit", started_at: new Date(start).toISOString(), ends_at: null });
    const step = (s: number, lat: number) => { vi.setSystemTime(start + s * 1000); foot.runRecorder.add(r, { lat, lng: HERE.lng, accuracy: 5 }); };
    step(0, HERE.lat); step(30, HERE.lat + .0005); step(60, HERE.lat + .001); step(84, HERE.lat);
    vi.useRealTimers();
    expect(foot.runRecorder.route(r)).toHaveLength(4);
    expect(foot.runRecorder.fitting(r)).toHaveLength(0);
    const done = { ...r, finished_at: new Date(start + 83_400).toISOString() };
    expect(foot.runRecorder.fitting(done).map((p) => p.t)).toEqual([0, 30, 60]);
    expect(foot.runRecorder.fitting({ ...done, area: { ...HERE, radius_m: 80 } }).map((p) => p.t)).toEqual([0, 30]);
  });
});

describe("replays", () => {
  it("puts a runner on the line between two points, and stops at the ends", () => {
    const pts = [{ t: 10, lat: 0, lng: 0 }, { t: 20, lat: 1, lng: 2 }];
    expect(foot.routeAt(pts, 0)).toMatchObject({ lat: 0, lng: 0 });
    expect(foot.routeAt(pts, 15)).toMatchObject({ lat: .5, lng: 1 });
    expect(foot.routeAt(pts, 99)).toMatchObject({ lat: 1, lng: 2 });
  });
  it("ends a run at its finish, not at its last recorded place", () => {
    const run = { points: [{ t: 0, lat: 0, lng: 0 }, { t: 70, lat: 1, lng: 1 }], punches: [{ quest_id: "a", t: 51 }, { quest_id: "b", t: 72 }], duration_s: 72 };
    expect(foot.runEnd(run)).toBe(72);
    expect(foot.runEnd({ ...run, duration_s: 71 })).toBe(72);
    expect(foot.runEnd({ ...run, punches: [] })).toBe(72);
  });
  it("finds only the route saved from this very run, not another of mine with the same time", () => {
    const r = (id: string, you: boolean, started_at?: string) => ({ id, user: id, name: id, you, duration_s: 300, started_at, points: [], punches: [] });
    const list = [r("old", true, "2026-12-01T08:00:00+00:00"), r("friend", false, "2026-12-02T08:00:00.000Z"), r("undated", true)];
    expect(foot.savedFrom(list, { started_at: "2026-12-02T08:00:00.000Z" })).toBeUndefined();
    expect(foot.savedFrom(list, { started_at: null })).toBeUndefined();
    expect(foot.savedFrom([...list, r("this", true, "2026-12-02T08:00:00+00:00")], { started_at: "2026-12-02T08:00:00.000Z" })?.id).toBe("this");
  });
  it("lists my run first, then the fastest", () => {
    const r = (id: string, you: boolean, duration_s: number) => ({ id, user: id, name: id, you, duration_s, points: [], punches: [] });
    expect(foot.byTime([r("slow", false, 90), r("me", true, 300), r("fast", false, 50)]).map((x) => x.id)).toEqual(["me", "fast", "slow"]);
  });
});

describe("the sample hunt", () => {
  beforeEach(() => { foot.resetFootSample(); });
  it("is played flag by flag within its own circle, then lists saved routes", async () => {
    const at = (lat: number, lng: number) => ({ lat, lng, accuracy: 5 });
    let h = await foot.playedHunts.join((await foot.playedHunts.preview("tpe040", null))!);
    h = await foot.playedHunts.start(h, at(HERE.lat, HERE.lng));
    expect(foot.isOrienteering(h)).toBe(true);
    const first = h.quests[0]!;
    await expect(foot.playedHunts.complete(h, first, at(first.location_lat! + .0006, first.location_lng!))).rejects.toMatchObject({ code: "too_far" });
    for (const w of h.quests) h = (await foot.playedHunts.complete(h, w, at(w.location_lat!, w.location_lng!))).hunt;
    const r = foot.privateRunOf(h);
    expect(r.finished_at).toBeTruthy();
    expect(r.stops.every((s) => foot.punchTime(r, s) !== null)).toBe(true);
    expect((await foot.savedRoutes.list(r)).some((x) => x.you)).toBe(false);
    await foot.savedRoutes.save(r, [{ t: 0, ...HERE }, { t: 9, lat: 25.039, lng: 121.562 }]);
    expect((await foot.savedRoutes.list(r))[0]!.you).toBe(true);
    // Running it again clears the card and clock but keeps the saved run to race against.
    foot.runAgain();
    h = (await foot.playedHunts.mine({ userId: "", at: null, previewAllowed: true } as never)).find((x) => x.id === foot.FOOT_SAMPLE_ID)!;
    expect(h.started_at).toBeNull(); expect(h.quests.every((w) => !w.done_at)).toBe(true);
    h = await foot.playedHunts.start(h, at(HERE.lat, HERE.lng));
    for (const w of h.quests) h = (await foot.playedHunts.complete(h, w, at(w.location_lat!, w.location_lng!))).hunt;
    await foot.savedRoutes.save(foot.privateRunOf(h), [{ t: 0, ...HERE }, { t: 5, lat: 25.039, lng: 121.562 }]);
    const own = (await foot.savedRoutes.list(r)).filter((x) => x.you);
    expect(own).toHaveLength(2);
    for (const x of own) await foot.savedRoutes.remove(x.id);
    expect((await foot.savedRoutes.list(r)).some((x) => x.you)).toBe(false);
  });
  it("has a finished hunt whose replay is there to watch", async () => {
    const h = (await foot.playedHunts.mine({ userId: "", at: null, previewAllowed: true } as never)).find((x) => x.id === foot.PAST_SAMPLE_ID)!;
    const r = foot.privateRunOf(h), list = await foot.savedRoutes.list(r);
    expect(list).toHaveLength(4); expect(list[0]!.you).toBe(true); expect(foot.totalTime(r)).toBe(list[0]!.duration_s);
    expect(foot.canRunAgain(r)).toBe(false);
  });
});

describe("the styles", () => {
  const lm = { id: "l", ...HERE, name_zh: "塔", name_en: "Tower" };
  it("turns a City Hunt's Landmark quest into a flag and back", () => {
    const h = { ...admin.newHunt(lm, { zh: "台北", en: "Taipei" }), keeper: { ...HERE, spot_zh: "a", spot_en: "a" } };
    expect(admin.huntProblems(h)).toEqual([]);
    const flags = admin.withStyle(h, "orienteering", lm);
    expect(flags.quests.map((q) => q.type)).toEqual(["arrive"]);
    expect(admin.huntProblems(flags)).toEqual([]);
    expect(admin.withStyle(flags, "challenge", lm).quests.map((q) => q.type)).toEqual(["landmark"]);
    expect(admin.huntProblems({ ...h, style: "orienteering" })).toEqual(["flags_only"]);
  });
  it("lets an organizer's orienteering hunt have arrive quests only", () => {
    const d = { ...blankDraft(), name: "x", style: "orienteering" };
    const w = (quest_type: string) => ({ quest_type, arrive_check: "gps", location_lat: 25, location_lng: 121 });
    expect(huntProblems(d, [w("arrive")])).toEqual([]);
    expect(huntProblems(d, [w("arrive"), w("question")])).toEqual(["flagsOnly"]);
  });
});

it("has every line in both languages", () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" ? keys(v).map((x) => `${k}.${x}`) : [k]);
  expect(keys(onFootStrings.en)).toEqual(keys(onFootStrings.zh));
});


describe("the seven city samples", () => {
  const cityArgs = { userId: "", at: HERE, known: [], previewAllowed: true };
  const privateArgs = { userId: "", at: null, previewAllowed: true } as never;
  const cases = [
    ["taipei", "city", "challenge", true, 3],
    ["hong-kong", "private", "orienteering", false, 4],
    ["macau", "private", "challenge", false, 3],
    ["singapore", "city", "orienteering", true, 2],
    ["tokyo", "private", "orienteering", true, 5],
    ["seoul", "private", "challenge", true, 3],
    ["beijing", "private", "orienteering", false, 1],
  ] as const;

  it("keeps the earlier samples and adds exactly two finished City Hunts and five finished private hunts", async () => {
    const { hunt } = await import("./cityHunt");
    const city = await hunt.list(cityArgs);
    const privateHunts = await foot.playedHunts.mine(privateArgs);
    expect(city.filter((h) => h.id.startsWith("sample-replay-")).map((h) => h.id)).toEqual(["sample-replay-taipei", "sample-replay-singapore"]);
    expect(privateHunts.filter((h) => h.id.startsWith("sample-replay-"))).toHaveLength(5);
    expect(privateHunts.filter((h) => h.id.startsWith(foot.PAST_SAMPLE_ID))).toHaveLength(3);
    expect(await foot.playedHunts.preview(foot.FOOT_SAMPLE_CODE, null)).toMatchObject({ id: foot.FOOT_SAMPLE_ID });
  });

  it.each(cases)("%s has the requested course and complete runs", async (city, kind, style, ordered, count) => {
    const id = `sample-replay-${city}`;
    const { hunt } = await import("./cityHunt");
    const { distanceMeters } = await import("./data");
    const run = kind === "city"
      ? foot.cityRunOf((await hunt.list(cityArgs)).find((h) => h.id === id)!)
      : foot.privateRunOf((await foot.playedHunts.mine(privateArgs)).find((h) => h.id === id)!);
    const routes = await foot.savedRoutes.list(run);
    const flags = run.stops.map((stop) => stop.id);

    expect(run).toMatchObject({ id, kind, style, ordered });
    expect(run.name_zh).not.toBe(run.name_en);
    expect(run.stops.length).toBeGreaterThanOrEqual(5);
    expect(run.stops.length).toBeLessThanOrEqual(8);
    expect(run.stops.every((stop) => stop.at && stop.name_zh !== stop.name_en)).toBe(true);
    if (city === "taipei") expect(new Set(run.stops.map((stop) => stop.type)).size).toBeGreaterThan(2);
    expect(routes).toHaveLength(count);
    expect(routes.filter((route) => route.you).map((route) => route.user)).toEqual(["me"]);
    expect(new Set(routes.map((route) => route.user)).size).toBe(count);
    expect(routes.every((route) => ["me", "mei", "kai", "lin", "tom"].includes(route.user))).toBe(true);
    expect(foot.totalTime(run)).toBe(routes[0]!.duration_s);

    for (const route of routes) {
      const punches = route.punches.map((punch) => punch.quest_id);
      expect(ordered ? punches : [...punches].sort()).toEqual(ordered ? flags : [...flags].sort());
      const end = foot.runEnd(route);
      expect(end).toBe(route.punches.at(-1)!.t);
      expect(route.duration_s).toBe(end);
      expect(end).toBeGreaterThanOrEqual(8 * 60);
      expect(end).toBeLessThanOrEqual(20 * 60);
      expect(route.points[0]!.t).toBe(0);
      expect(route.points.at(-1)!.t).toBeLessThanOrEqual(end);
      let lastPunch = -1;
      for (const punch of route.punches) {
        expect(punch.t).toBeGreaterThan(lastPunch);
        const stop = run.stops.find((s) => s.id === punch.quest_id)!;
        const at = foot.routeAt(route.points, punch.t);
        expect(distanceMeters(at.lat, at.lng, stop.lat, stop.lng)).toBeLessThanOrEqual(40);
        lastPunch = punch.t;
      }
      let moving = 0;
      for (const [i, point] of route.points.entries()) {
        expect(distanceMeters(point.lat, point.lng, run.area.lat, run.area.lng)).toBeLessThan(run.area.radius_m);
        if (!i) continue;
        const previous = route.points[i - 1]!;
        const elapsed = point.t - previous.t;
        const distance = distanceMeters(point.lat, point.lng, previous.lat, previous.lng);
        expect(elapsed).toBeGreaterThan(0);
        expect(distance).toBeLessThan(37);
        expect(distance / elapsed).toBeLessThanOrEqual(3.5);
        // Short samples can round by a tenth of a second; at a flag a runner can stand still.
        if (distance >= 2.3) {
          moving += 1;
          expect(distance / elapsed).toBeGreaterThanOrEqual(1.15);
        }
      }
      expect(moving).toBeGreaterThan(20);
    }
    if (city === "hong-kong") {
      expect(new Set(routes.map((route) => route.punches.map((punch) => punch.quest_id).join())).size).toBe(4);
    }
    if (city === "singapore") {
      const gap = Math.abs(routes[0]!.duration_s - routes[1]!.duration_s);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThanOrEqual(5);
    }
    if (city === "seoul") {
      expect(routes.filter((route) => route.duration_s - route.points.at(-1)!.t >= 20).map((route) => route.user)).toEqual(["tom"]);
    }
  });

  it.each([[false, false], [true, true], [false, true]])(
    "hides samples when development=%s and the backend=%s",
    async (development, backend) => {
      vi.resetModules();
      vi.stubGlobal("__DEV__", development);
      vi.doUnmock("./onFootFlag");
      vi.doMock("./onFootFlag", () => ({
        ON_FOOT_HUNT_BACKEND: backend, ON_FOOT_SAMPLE: false, ON_FOOT_HUNT: backend,
      }));
      getSession.mockResolvedValue({ data: { session: {} } });
      rpc.mockResolvedValue({ data: [], error: null });
      try {
        const disabled = await import("./onFoot");
        const { hunt } = await import("./cityHunt");
        expect(disabled.sampleCityHunts()).toEqual([]);
        expect((await hunt.list(cityArgs)).some((h) => h.id.startsWith("sample-replay-"))).toBe(false);
        expect((await disabled.playedHunts.mine(privateArgs)).some((h) => h.id.startsWith("sample-replay-"))).toBe(false);
        if (!backend) expect(await disabled.savedRoutes.list(run({ id: "sample-replay-taipei" }))).toEqual([]);
      } finally {
        getSession.mockReset();
        rpc.mockReset();
        vi.stubGlobal("__DEV__", true);
        vi.doUnmock("./onFootFlag");
        vi.resetModules();
      }
    },
  );
});
