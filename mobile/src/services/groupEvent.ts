// A group event is a private hunt with two more choices by its organizer: played From home (your figure jumps
// from pin to pin, no location needed) or On foot, and a group capsule everyone adds a memory to at the end.
// The contract is Codex's Release 2 backend. Until it is live, development builds have one sample event.
import { judge } from "./cityPuzzle";
import { GroupError, groupError, groups, type GroupPage, type GroupPerson } from "./groupCapsules";
import {
  byRank, cleanCode, fromHome, privateHunt, PrivateHuntError, sameAnswer, sharedQuest,
  type LeaderRow, type PrivateHunt, type Quest,
} from "./privateHunt";
import type { Quest as SharedQuest, HomeAttempt, QuestAnswer, QuestAttempt, QuestResult } from "./quests";
import { supabase } from "./supabase";

import { GROUP_EVENT, GROUP_EVENT_BACKEND, GROUP_EVENT_SAMPLE } from "./groupEventFlag";
export { GROUP_EVENT, GROUP_EVENT_BACKEND, GROUP_EVENT_SAMPLE };

export type LobbyPlayer = GroupPerson & { started: boolean; finished: boolean };

/** What the card asks at a pin. The organizer's own question is saved as a puzzle, with its text in the description. */
export function eventQuest(h: PrivateHunt, w: Quest): SharedQuest {
  const q = sharedQuest(h, w);
  if (w.quest_type === "question" || w.quest_type === "price") return q;
  if (w.quest_type !== "puzzle") return { ...q, type: "arrive" };
  const prompt = w.description?.trim() || w.name;
  return { ...q, type: "question", question: {
    kind: w.puzzle_kind === "choice" ? "choice" : "text", prompt_zh: prompt, prompt_en: prompt,
    choices: w.puzzle_kind === "choice" ? (w.choices ?? []).map((c) => ({ zh: c, en: c })) : undefined,
  } };
}
const WEEK = 7 * 24 * 3_600_000;
/** A player who has started may add a memory until a week after the event, or until the capsule opens if that is sooner. */
export const canRemember = (h: PrivateHunt, now = Date.now()) =>
  GROUP_EVENT && !!h.capsule_open_at && !!(h.started_at ?? h.run_started_at) && now < Math.min(Date.parse(h.ends_at) + WEEK, Date.parse(h.capsule_open_at));

const rpc = async <T>(fn: string, p_hunt: string): Promise<T> => {
  const { data, error } = await supabase.rpc(fn as never, { p_hunt } as never);
  if (error) throw new Error(error.message);
  return data as T;
};
const isSample = (h: { id: string }) => GROUP_EVENT_SAMPLE && h.id === SAMPLE_ID;

export const groupEvent = {
  /** Everyone who has joined, for members only. */
  async lobby(h: PrivateHunt): Promise<LobbyPlayer[]> {
    if (isSample(h)) return SAMPLE_CREW;
    return GROUP_EVENT_BACKEND ? rpc<LobbyPlayer[]>("private_hunt_lobby", h.id) : [];
  },
  /** The page I already wrote, so adding again changes it instead of losing it. */
  async myPage(h: PrivateHunt, me: GroupPerson): Promise<GroupPage | null> {
    if (isSample(h)) return sample.page;
    if (!h.group_capsule_id) return null;
    try { return await groups.myPage(h.group_capsule_id, me); }
    // Someone who hasn't written isn't a writer yet, so the group refuses them: that just means no page. A lost
    // connection is different: an empty page then would be saved over the one already written.
    catch (e) { if (e instanceof GroupError && e.code !== "unknown") return null; throw e; }
  },
  /** Joins the event's group capsule (the first memory creates it) and saves my page. Returns the capsule's id. */
  async remember(h: PrivateHunt, me: GroupPerson, page: GroupPage): Promise<string | null> {
    if (isSample(h)) { sample.page = page; return null; }
    // A capsule that was sealed or cancelled meanwhile comes back as `error`, not as a failed call.
    const { data, error } = await supabase.rpc("private_hunt_memory" as never, { p_hunt: h.id } as never);
    const made = data as { id?: string; error?: string } | null;
    if (error || !made?.id) throw groupError(error?.message ?? made?.error ?? "");
    await groups.writePage(made.id, me, page);
    return made.id;
  },
  /** Answers one quest of a From home event. A wrong answer comes back as not done, never as an error. */
  async answer(h: PrivateHunt, w: Quest, answer: QuestAnswer = {}): Promise<QuestResult> {
    if (w.quest_type === "question" || w.quest_type === "price")
      return eventHunts.attempt({ quest_id: w.id, lat: null, lng: null, accuracy: null, answer });
    const text = answer.choice != null ? w.choices?.[answer.choice] : answer.text;
    try {
      const out = await eventHunts.complete(h, w, null, text);
      return { ok: true, done: true, points: out.points_gained, correct_answer: answer.choice != null ? { choice: answer.choice } : undefined };
    } catch (e) {
      if (e instanceof PrivateHuntError && e.code === "wrong_answer") return { ok: false, done: false, points: 0 };
      throw e;
    }
  },
};

// ---------- development sample: one From home event, kept in memory ----------
export const SAMPLE_ID = "sample-event";
export const SAMPLE_CODE = "TPE826";
const person = (id: string, name: string, pic: string, started = true, finished = false): LobbyPlayer =>
  ({ id: `sample-${id}`, name, avatar: { set: "illus", id: pic }, started, finished });
const SAMPLE_CREW = [person("mei", "Mei", "01", true, true), person("kai", "Kai", "05", true, true), person("jun", "Jun", "08"), person("ana", "Ana", "03", false)];
const SAMPLE_SPOTS: (Omit<Partial<Quest>, "id" | "ordinal"> & { name: string; quest_type: Quest["quest_type"]; points: number; location_lat: number; location_lng: number; right?: number | string })[] = [
  { name: "台北101 Taipei 101", quest_type: "arrive", points: 10, location_lat: 25.0338, location_lng: 121.5646, description: "Our first stop. Say hello to the tower!" },
  { name: "永康街 Yongkang Street", quest_type: "question", points: 20, location_lat: 25.0329, location_lng: 121.5297, right: 0,
    question: { kind: "choice", prompt_zh: "招牌寫「牛肉麵」，這家店賣什麼？", prompt_en: "The sign says 牛肉麵. What can you get here?", choices: [{ zh: "加牛肉的湯麵", en: "Beef noodles" }, { zh: "雞肉飯", en: "Chicken rice" }, { zh: "豆漿", en: "Soy milk" }] } },
  { name: "早餐店 Breakfast shop", quest_type: "price", points: 20, location_lat: 25.0441, location_lng: 121.5247, right: 32,
    price: { place_zh: "早餐店（示範）", place_en: "Breakfast shop (sample)", prompt_zh: "一杯豆漿多少錢？", prompt_en: "How much is a cup of soy milk?", currency: "TWD", rate: 32, tries_left: 3 } },
  { name: "西門町 Ximending", quest_type: "puzzle", points: 20, location_lat: 25.0421, location_lng: 121.5081, description: "How do you say “thank you”?", puzzle_kind: "choice", choices: ["再見 zàijiàn", "謝謝 xièxie", "你好 nǐ hǎo"], right: "謝謝 xièxie" },
];
const sample: { joined: string | null; started: string | null; finished: string | null; collected: string | null; done: Record<string, number>; tries: Record<string, number>; page: GroupPage | null } =
  { joined: null, started: null, finished: null, collected: null, done: {}, tries: {}, page: null };
const HOUR = 3_600_000, STARTED = Date.now();
function sampleHunt(): PrivateHunt {
  const quests: Quest[] = SAMPLE_SPOTS.map(({ right: _right, ...s }, i) => ({ ...s, id: `${SAMPLE_ID}-${i + 1}`, ordinal: i + 1, image: "tpl:park",
    price: s.price && { ...s.price, tries_left: 3 - (sample.tries[`${SAMPLE_ID}-${i + 1}`] ?? 0) },
    done_at: `${SAMPLE_ID}-${i + 1}` in sample.done ? new Date().toISOString() : null }));
  return {
    id: SAMPLE_ID, name: "Mandarin Club Night", join_code: SAMPLE_CODE, status: "published", play_mode: "from_home",
    description: "Four stops around Taipei, from wherever you are.",
    area: { lat: 25.0385, lng: 121.5365, radius_m: 4000 }, route_mode: "any", leaderboard_visible: true,
    starts_at: new Date(STARTED - HOUR).toISOString(), ends_at: new Date(STARTED + 48 * HOUR).toISOString(),
    capsule_open_at: new Date(STARTED + 365 * 24 * HOUR).toISOString(),
    guide_mode: "near", time_limit_min: 20, started_at: sample.started, run_started_at: sample.started,
    run_ends_at: sample.started ? new Date(new Date(sample.started).getTime() + 20 * 60_000).toISOString() : null,
    joined_at: sample.joined, finished_at: sample.finished, reward_collected_at: sample.collected,
    points: Object.values(sample.done).reduce((a, b) => a + b, 0), quests,
  };
}
const settle = (id: string, points: number) => {
  sample.done[id] = points;
  if (Object.keys(sample.done).length === SAMPLE_SPOTS.length) sample.finished = new Date().toISOString();
};
/** Development only: play the sample again. */
export const resetSampleEvent = () => Object.assign(sample, { joined: null, started: null, finished: null, collected: null, done: {}, tries: {}, page: null });

const withSample: typeof privateHunt = {
  ...privateHunt,
  async mine(args) { const list = await privateHunt.mine(args); return sample.joined ? [sampleHunt(), ...list] : list; },
  async preview(code, at) { return cleanCode(code) === SAMPLE_CODE ? sampleHunt() : privateHunt.preview(code, at); },
  async join(h) { if (!isSample(h)) return privateHunt.join(h); sample.joined ??= new Date().toISOString(); return sampleHunt(); },
  async start(h, at) { if (!isSample(h)) return privateHunt.start(h, at); sample.started ??= new Date().toISOString(); return sampleHunt(); },
  async collect(h, at) {
    if (!isSample(h)) return privateHunt.collect(h, at);
    if (!sample.finished) throw new PrivateHuntError("not_finished");
    sample.collected ??= new Date().toISOString(); return sampleHunt();
  },
  async attempt(p: QuestAttempt | HomeAttempt) {
    const i = Number(p.quest_id.replace(`${SAMPLE_ID}-`, "")) - 1, spot = p.quest_id.startsWith(`${SAMPLE_ID}-`) ? SAMPLE_SPOTS[i] : undefined;
    if (!spot) return privateHunt.attempt(p);
    if (spot.quest_type === "price") {
      const local = spot.right as number, usd = local / 32, verdict = judge(p.answer?.usd ?? 0, usd);
      if (verdict.hint === "solved") { settle(p.quest_id, spot.points); return { ok: true, done: true, points: spot.points, correct_answer: { usd, local_amount: local } }; }
      const tries = (sample.tries[p.quest_id] ?? 0) + 1;
      sample.tries[p.quest_id] = tries;
      if (tries < 3) return { ok: false, done: false, points: 0, hint: verdict.hint, tries_left: 3 - tries };
      settle(p.quest_id, 0);
      return { ok: false, done: true, points: 0, tries_left: 0, correct_answer: { usd, local_amount: local } };
    }
    if (p.answer?.choice !== spot.right) return { ok: false, done: false, points: 0 };
    settle(p.quest_id, spot.points);
    return { ok: true, done: true, points: spot.points, correct_answer: { choice: spot.right as number } };
  },
  async complete(h, w, at, answer, qr) {
    if (!isSample(h)) return privateHunt.complete(h, w, at, answer, qr);
    const spot = SAMPLE_SPOTS[w.ordinal - 1]!;
    if (typeof spot.right === "string" && !sameAnswer(answer ?? "", spot.right)) throw new PrivateHuntError("wrong_answer");
    settle(w.id, w.points);
    return { hunt: sampleHunt(), points_gained: w.points, tries_left: 3, wait_s: 0 };
  },
  async leaderboard(h) {
    if (!isSample(h)) return privateHunt.leaderboard(h);
    const s = sampleHunt(), took = sample.finished && sample.started ? Math.round((+new Date(sample.finished) - +new Date(sample.started)) / 1000) : null;
    const crew: LeaderRow[] = SAMPLE_CREW.filter((p) => p.started).map((p, i) => ({ user: p.id, name: p.name, avatar: p.avatar, points: [60, 50, 30][i] ?? 0, duration_s: p.finished ? [312, 405][i] : null }));
    return byRank([...crew, { user: "me", name: "", points: s.points, duration_s: took, you: true }]);
  },
  async report(h) { if (!isSample(h)) await privateHunt.report(h); },
};
/** Every private hunt call the player's screens make; in development it also knows the sample event. */
export const eventHunts = GROUP_EVENT_SAMPLE ? withSample : privateHunt;
export { fromHome };
