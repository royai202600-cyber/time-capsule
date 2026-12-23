import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true; });
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => {}) } }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "me" } } } }) }, rpc } }));
vi.mock("../i18n", () => ({ useLanguage: () => ({ language: "zh" }) }));
// Exercise the sample regardless of the deployed Group Events switch.
vi.mock("./groupEventFlag", () => ({
  GROUP_EVENT_BACKEND: false,
  GROUP_EVENT_SAMPLE: true,
  GROUP_EVENT: true,
}));
import { eventStrings } from "../features/hunt/eventStrings";
import { canRemember, eventHunts, eventQuest, groupEvent, resetSampleEvent, SAMPLE_CODE } from "./groupEvent";
import { inOrder, privateHunt } from "./privateHunt";
import { blankDraft, blankQuest, huntProblems } from "./privateHuntOrganizer";

const shape = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" ? shape(v).map((s) => `${k}.${s}`) : [k]).sort();
beforeEach(() => { resetSampleEvent(); rpc.mockReset(); rpc.mockResolvedValue({ data: [], error: null }); });

describe("a From home event", () => {
  it("plays from start to stamp without a position", async () => {
    let h = await eventHunts.preview(SAMPLE_CODE);
    await eventHunts.join(h);
    h = await eventHunts.start(h, null);
    const [arrive, sign, price, own] = inOrder(h);
    expect(await groupEvent.answer(h, arrive!)).toMatchObject({ done: true, points: 10 });
    expect(await groupEvent.answer(h, sign!, { choice: 1 })).toMatchObject({ ok: false, done: false });
    expect(await groupEvent.answer(h, sign!, { choice: 0 })).toMatchObject({ ok: true, done: true });
    expect(await groupEvent.answer(h, price!, { usd: 9 })).toMatchObject({ done: false, hint: "lower", tries_left: 2 });
    expect(await groupEvent.answer(h, price!, { usd: 1 })).toMatchObject({ ok: true, done: true });
    expect(await groupEvent.answer(h, own!, { choice: 0 })).toMatchObject({ ok: false, done: false });
    expect(await groupEvent.answer(h, own!, { choice: 1 })).toMatchObject({ ok: true, done: true });
    h = (await eventHunts.mine({ userId: "me", at: null, previewAllowed: false }))[0]!;
    expect(h).toMatchObject({ points: 70 });
    expect(h.finished_at).toBeTruthy();
    expect((await eventHunts.collect(h, null)).reward_collected_at).toBeTruthy();
  });
  it("sends the server no position, and still refuses an on-foot start without one", async () => {
    const h = await eventHunts.preview(SAMPLE_CODE);
    await privateHunt.start({ ...h, id: "real" }, null);
    expect(rpc).toHaveBeenCalledWith("private_hunt_start", { p_hunt: "real", p_lat: null, p_lng: null, p_accuracy: null });
    await expect(privateHunt.start({ ...h, id: "real", play_mode: "on_foot" }, null)).rejects.toMatchObject({ code: "too_far" });
  });
  it("asks the organizer's own question on the shared card", async () => {
    const h = await eventHunts.preview(SAMPLE_CODE);
    expect(eventQuest(h, h.quests[3]!)).toMatchObject({ type: "question", question: { kind: "choice", choices: [{}, {}, {}] } });
  });
});

describe("the group capsule", () => {
  it("takes memories once you have started, until it opens", async () => {
    const h = await eventHunts.preview(SAMPLE_CODE);
    expect(canRemember(h)).toBe(false);
    const started = { ...h, started_at: new Date().toISOString() };
    expect(canRemember(started)).toBe(true);
    expect(canRemember({ ...started, capsule_open_at: null })).toBe(false);
    expect(canRemember(started, Date.parse(h.capsule_open_at!) + 1)).toBe(false);
    expect(canRemember(started, Date.parse(h.ends_at) + 6 * 86_400_000)).toBe(true);
    expect(canRemember(started, Date.parse(h.ends_at) + 8 * 86_400_000)).toBe(false);
  });
});

describe("the organizer's form", () => {
  const spot = { lat: 25.03, lng: 121.56 }, draft = { ...blankDraft(), name: "Club night", play_mode: "from_home" as const };
  it("keeps on-site quests out of a From home hunt", () => {
    expect(huntProblems(draft, [blankQuest(1, spot)])).toEqual([]);
    expect(huntProblems(draft, [{ ...blankQuest(1, spot), quest_type: "catch" }])).toEqual(["homeQuests"]);
    expect(huntProblems(draft, [{ ...blankQuest(1, spot), arrive_check: "gps_qr" }])).toEqual(["homeQuests"]);
    expect(huntProblems({ ...draft, play_mode: "on_foot" }, [{ ...blankQuest(1, spot), quest_type: "catch" }])).toEqual([]);
  });
  it("opens the capsule after the hunt ends", () =>
    expect(huntProblems({ ...draft, capsule_open_at: draft.ends_at }, [blankQuest(1, spot)])).toEqual(["capsuleDate"]));
});

it("has every line in both languages", () => expect(shape(eventStrings.zh)).toEqual(shape(eventStrings.en)));
