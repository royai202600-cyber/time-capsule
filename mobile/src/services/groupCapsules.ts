// Group capsules (一起寫): several writers, one capsule (docs/design/group-capsules.md).
// n→1 goes to one friend; n→n (recipient null) goes to everyone who wrote.
// The backend is Codex's GC1 (docs/review/group-capsules-backend.md). Until its switch is on,
// development builds keep group capsules in a sample on this device; production hides 一起寫.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

import { GROUP_CAPSULES_BACKEND } from "./groupCapsuleFlag";
export { GROUP_CAPSULES_BACKEND };
export const GROUP_SAMPLE = !GROUP_CAPSULES_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
/** Create offers 一起寫 wherever this is on. */
export const GROUP_CAPSULES = GROUP_CAPSULES_BACKEND || GROUP_SAMPLE;

export const GROUP_LIMITS = { name: 40, writers: 50, message: 500 } as const;
/** Writing deadlines Create offers, in days from now. */
export const DEADLINES = { d3: 3, w1: 7, w2: 14 } as const;
export type Deadline = keyof typeof DEADLINES;

export type GroupPerson = { id: string; name: string; avatar: Record<string, unknown> | null };
export type GroupWriter = GroupPerson & { wrote: boolean; opened_at: string | null };
export type GroupStatus = "writing" | "sealed" | "cancelled";
export type GroupCapsule = {
  id: string; name: string; organizer: string;
  /** One friend (n→1), or null for everyone who wrote (n→n). */
  recipient: GroupPerson | null;
  vessel: string; open_at: string; writes_until: string; status: GroupStatus; sealed_at: string | null;
  invite_code: string; writers: GroupWriter[];
  /** n→1: when the recipient opened it. n→n: when I opened it. */
  opened_at: string | null;
  /** From the backend room: whether I may seal it now. */
  may_seal?: boolean;
};
export type GroupPage = { message: string; drawing: string | null; photo: string | null; voice_path: string | null; voice_ms: number | null };
export type WrittenPage = GroupPage & { writer: string };
export type GroupPreview = { id: string; name: string; organizer: GroupPerson; recipient: GroupPerson | null; writers: number; writes_until: string; status: GroupStatus };
export type CreateGroup = {
  name: string; recipient: GroupPerson | null; vessel: string; open_at: string; writes_until: string;
  invite: GroupPerson[]; page: GroupPage | null; me: GroupPerson;
};

export type GroupErrorCode = "no_name" | "bad_deadline" | "not_friend" | "recipient" | "full" | "no_pages" | "empty_page" | "sealed" | "cancelled" | "locked" | "not_allowed" | "not_found" | "not_owned" | "no_copies" | "unknown";
export class GroupError extends Error { constructor(public code: GroupErrorCode) { super(code); } }
/** GC1's error codes, raised or returned as `{ error }`, mapped to what the screens say. */
const BACKEND_CODES: Record<string, GroupErrorCode> = {
  name_required: "no_name", name_too_long: "no_name",
  deadline_not_before_open: "bad_deadline", deadline_not_future: "bad_deadline",
  invitee_not_friend: "not_friend", recipient_not_friend: "not_friend", recipient_cannot_write: "recipient",
  too_many_writers: "full", no_pages: "no_pages", empty_page: "empty_page",
  group_sealed: "sealed", writing_deadline_passed: "sealed", group_cancelled: "cancelled", locked: "locked",
  seal_forbidden: "not_allowed", organizer_only: "not_allowed", organizer_cannot_leave: "not_allowed", writer_removed: "not_allowed",
  group_not_found: "not_found", writer_not_found: "not_found",
  vessel_not_owned: "not_owned", unknown_vessel: "not_owned", no_copies: "no_copies",
};
export const groupError = (text: string) => new GroupError(Object.entries(BACKEND_CODES).find(([k]) => text.includes(k))?.[1] ?? "unknown");

export const everyone = (g: GroupCapsule) => g.recipient === null;
export const writerOf = (g: GroupCapsule, me: string) => g.writers.find((w) => w.id === me);
export const wroteCount = (g: GroupCapsule) => g.writers.filter((w) => w.wrote).length;
/** Only the organizer seals, so nobody seals it by mistake before everyone has written. */
export const canSeal = (g: GroupCapsule, me: string) => g.status === "writing" && g.organizer === me && g.may_seal !== false;
/** A red dot: my page isn't written yet, or (organizer) everyone has written and it's ready to seal. */
export const needsMe = (g: GroupCapsule, me: string) => {
  if (g.status !== "writing") return false;
  const mine = writerOf(g, me);
  return (!!mine && !mine.wrote) || (g.organizer === me && g.writers.length > 0 && g.writers.every(w => w.wrote));
};
/** n→1: the recipient. n→n: everyone who wrote a page. */
export const inInbox = (g: GroupCapsule, me: string) => g.status === "sealed" && (g.recipient?.id === me || (everyone(g) && !!writerOf(g, me)?.wrote));
/** While writing, everyone invited. Once sealed, only those who wrote a page: the others sent nothing. */
export const inSent = (g: GroupCapsule, me: string) => g.status === "writing" ? !!writerOf(g, me) : g.status === "sealed" && !!writerOf(g, me)?.wrote;
/** Sent starts with the writing queue. Both tabs interleave all sealed cards by actual seal time. */
export function homeCapsules<One extends { id: string; sealed_at: string | null }>(
  rows: One[], groups: GroupCapsule[], side: "inbox" | "sent", me: string,
): { key: string; one?: One; group?: GroupCapsule }[] {
  const visible = groups.filter(g => side === "inbox" ? inInbox(g, me) : inSent(g, me));
  const writing = visible.filter(g => g.status === "writing")
    .sort((a, b) => Number(needsMe(b, me)) - Number(needsMe(a, me)) || Date.parse(a.writes_until) - Date.parse(b.writes_until));
  const sealed = [
    ...rows.map(one => ({ key: one.id, one, at: one.sealed_at })),
    ...visible.filter(g => g.status === "sealed").map(group => ({ key: group.id, group, at: group.sealed_at })),
  ];
  const sealTime = (at: string | null) => at === null ? -Infinity : Date.parse(at);
  sealed.sort((a, b) => sealTime(b.at) - sealTime(a.at) || a.key.localeCompare(b.key));
  return [...writing.map(group => ({ key: group.id, group })), ...sealed];
}
/** The same states as a 1→1 card, plus writing. */
export function groupState(g: GroupCapsule, side: "inbox" | "sent", now = Date.now()) {
  if (g.status === "writing") return "writing" as const;
  if (g.opened_at) return "opened" as const;
  if (new Date(g.open_at).getTime() > now) return "time" as const;
  return side === "inbox" ? "ready" as const : "waiting" as const;
}
const daysFrom = (n: number, from = Date.now()) => new Date(from + n * 86_400_000).toISOString();

// ---------- Development sample: group capsules kept on this device ----------

const SAMPLE_PEOPLE: Record<string, GroupPerson> = Object.fromEntries(([
  ["mia", "小美", "Mia", "03"], ["jay", "阿傑", "Jay", "02"], ["leo", "Leo", "Leo", "04"], ["kiki", "佳佳", "Kiki", "05"],
  ["ben", "Ben", "Ben", "06"], ["tina", "雅婷", "Tina", "07"], ["max", "Max", "Max", "08"],
] as const).map(([k, zh, en, pic]) => [k, { id: `sample-${k}`, name: `${zh} · ${en}`, avatar: { set: "illus", id: pic } }]));
const SAMPLE_LETTERS: Record<string, string> = {
  mia: "記得那天我們在頂樓看日落嗎？十年後再一起看一次。\nRemember the sunset on the roof? Let's watch one again.",
  jay: "希望那時候的你，還是會為小事大笑。\nI hope you still laugh at small things.",
  kiki: "謝謝你一直都在。\nThank you for always being there.",
  leo: "我們做到了。\nWe made it.",
  ben: "一路順風，記得回來。\nSafe travels, and come back.",
  tina: "把這封信當成一個擁抱。\nTake this letter as a hug.",
  max: "下次見面，我請客。\nNext time, dinner is on me.",
};
type Sample = { groups: GroupCapsule[]; pages: Record<string, Record<string, GroupPage>> };
let sample: Sample | null = null, sampleUser = "";
const sampleKey = (me: string) => `tc.groupSample.${me}`;
const page = (message: string): GroupPage => ({ message, drawing: null, photo: null, voice_path: null, voice_ms: null });
const writer = (p: GroupPerson, wrote: boolean, opened_at: string | null = null): GroupWriter => ({ ...p, wrote, opened_at });
const nameOf = (zh: string, en: string) => `${zh} · ${en}`;

function seed(me: GroupPerson): Sample {
  const P = SAMPLE_PEOPLE, day = 86_400_000, now = Date.now();
  const grad: GroupCapsule = { id: "sample-grad", name: nameOf("2027 畢業班", "Class of 2027"), organizer: P.mia!.id, recipient: null, vessel: "dome",
    open_at: new Date(now - day).toISOString(), writes_until: new Date(now - 30 * day).toISOString(), status: "sealed", sealed_at: new Date(now - 365 * day).toISOString(), invite_code: "GRD7Q2",
    writers: [writer(P.mia!, true, new Date(now - day / 2).toISOString()), writer(P.jay!, true), writer(me, true), writer(P.kiki!, true, new Date(now - day / 3).toISOString()), writer(P.tina!, true)], opened_at: null };
  const leo: GroupCapsule = { id: "sample-leo", name: nameOf("Leo 30 歲生日", "Leo's 30th"), organizer: me.id, recipient: P.leo!, vessel: "lantern",
    open_at: daysFrom(100), writes_until: daysFrom(6), status: "writing", sealed_at: null, invite_code: "LEO30K",
    writers: [writer(me, false), writer(P.mia!, true), writer(P.jay!, true), writer(P.kiki!, true), writer(P.ben!, false), writer(P.tina!, false), writer(P.max!, false)], opened_at: null };
  const ben: GroupCapsule = { id: "sample-ben", name: nameOf("Ben 的送別", "Farewell, Ben"), organizer: P.kiki!.id, recipient: P.ben!, vessel: "suitcase",
    open_at: daysFrom(240), writes_until: daysFrom(5), status: "writing", sealed_at: null, invite_code: "K7Q2FD",
    writers: [writer(P.kiki!, true), writer(P.mia!, true), writer(P.jay!, false), writer(P.tina!, false)], opened_at: null };
  const bday: GroupCapsule = { id: "sample-bday", name: nameOf("你的生日", "Your birthday"), organizer: P.mia!.id, recipient: me, vessel: "musicbox",
    open_at: daysFrom(40), writes_until: new Date(now - 2 * day).toISOString(), status: "sealed", sealed_at: new Date(now - 2 * day).toISOString(), invite_code: "BDAY88",
    writers: [writer(P.mia!, true), writer(P.jay!, true), writer(P.kiki!, true), writer(P.max!, true)], opened_at: null };
  const pages: Sample["pages"] = {};
  for (const g of [grad, leo, ben, bday]) {
    pages[g.id] = {};
    for (const w of g.writers) if (w.wrote) pages[g.id]![w.id] = page(w.id === me.id ? "畢業快樂！十年後見。\nHappy graduation! See you in ten years." : SAMPLE_LETTERS[w.id.replace("sample-", "")] ?? "");
  }
  return { groups: [grad, leo, ben, bday], pages };
}
/** A join code from the Ben sample, for trying the invite screen. */
export const SAMPLE_JOIN_CODE = "BEN5ME";
const benInvite = (): GroupCapsule => ({ id: "sample-join", name: nameOf("阿傑升職", "Jay's promotion"), organizer: SAMPLE_PEOPLE.tina!.id, recipient: SAMPLE_PEOPLE.jay!, vessel: "envelope",
  open_at: daysFrom(60), writes_until: daysFrom(4), status: "writing", sealed_at: null, invite_code: SAMPLE_JOIN_CODE,
  writers: [writer(SAMPLE_PEOPLE.tina!, true), writer(SAMPLE_PEOPLE.kiki!, true), writer(SAMPLE_PEOPLE.max!, false)], opened_at: null });

async function loadSample(me: GroupPerson): Promise<Sample> {
  if (sample && sampleUser === me.id) return sample;
  sampleUser = me.id;
  try { const raw = await AsyncStorage.getItem(sampleKey(me.id)); sample = raw ? JSON.parse(raw) : seed(me); } catch { sample = seed(me); }
  return sample!;
}
const saveSample = () => { if (sample) void AsyncStorage.setItem(sampleKey(sampleUser), JSON.stringify(sample)).catch(() => {}); };
/** At the deadline it seals with the pages written, or is cancelled when nobody wrote. */
function settle(g: GroupCapsule, now = Date.now()) {
  if (g.status !== "writing" || new Date(g.writes_until).getTime() > now) return g;
  g.status = wroteCount(g) ? "sealed" : "cancelled";
  g.sealed_at = g.status === "sealed" ? g.writes_until : null;
  if (g.status === "sealed") g.writers = g.writers.filter((w) => w.wrote);
  return g;
}
const findSample = (s: Sample, id: string) => { const g = s.groups.find((x) => x.id === id); if (!g) throw new GroupError("not_found"); return settle(g); };
const code = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
// Hand screens copies, so React sees a change after the sample is edited in place.
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const gone = (g: GroupCapsule) => { if (g.status !== "writing") throw new GroupError("sealed"); };

// ---------- The API the screens use ----------

// GC1 RPCs. Refusals come as a raised error, or as `{ error }` data when a lazy seal or cancel
// committed in the same request.
const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase.rpc as any)(name, args);
  if (error) throw groupError(`${error.message ?? ""} ${error.hint ?? ""}`);
  if (data && typeof data === "object" && "error" in data) throw groupError(String((data as any).error));
  return data as T;
};
type Profile = GroupPerson;
type Card = {
  id: string; name: string; organizer: Profile; recipient: Profile | null; vessel: string; open_at: string; writing_deadline: string;
  status: GroupStatus; sealed_at: string | null; opened_at: string | null; invite_code?: string; may_seal?: boolean;
  writers: { profile: Profile; joined: boolean; wrote: boolean; opened_at: string | null }[];
};
const fromCard = (c: Card): GroupCapsule => ({
  id: c.id, name: c.name, organizer: c.organizer.id, recipient: c.recipient, vessel: c.vessel, open_at: c.open_at, writes_until: c.writing_deadline,
  status: c.status, sealed_at: c.sealed_at, opened_at: c.opened_at, invite_code: c.invite_code ?? "", may_seal: c.may_seal,
  writers: c.writers.map((w) => ({ ...w.profile, wrote: w.wrote, opened_at: w.opened_at })),
});
const fromPage = (p: any): GroupPage => ({ message: p?.message ?? "", drawing: p?.drawing ?? null, photo: p?.photo ?? null, voice_path: p?.voice_path ?? null, voice_ms: p?.voice_ms ?? null });
const pageArgs = (p: GroupPage | null) => ({ p_message: p?.message || null, p_drawing: p?.drawing ?? null, p_photo: p?.photo ?? null, p_voice_path: p?.voice_path ?? null, p_voice_ms: p?.voice_ms ?? null });
const listBackend = async () => {
  const r = await rpc<{ writing: Card[]; inbox: Card[]; sent: Card[] }>("list_group_capsules", {});
  const all = new Map<string, GroupCapsule>();
  for (const c of [...r.writing, ...r.inbox, ...r.sent]) all.set(c.id, fromCard(c));
  return [...all.values()];
};
/** The room is for writers; the n→1 recipient finds the sealed card in their list instead. */
const getBackend = async (id: string) => {
  try { return fromCard(await rpc<Card>("group_capsule_room", { p_id: id })); }
  catch (e) {
    if (!(e instanceof GroupError) || e.code !== "not_found") throw e;
    const found = (await listBackend()).find((g) => g.id === id);
    if (!found) throw e;
    return found;
  }
};

/** `me` is the signed-in person; the sample needs their name and picture to seat them in the samples. */
export const groups = {
  async list(me: GroupPerson): Promise<GroupCapsule[]> {
    if (GROUP_CAPSULES_BACKEND) return listBackend();
    const s = await loadSample(me);
    s.groups.forEach((g) => settle(g));
    return copy(s.groups.filter((g) => inSent(g, me.id) || inInbox(g, me.id)));
  },
  async get(id: string, me: GroupPerson): Promise<GroupCapsule> {
    if (GROUP_CAPSULES_BACKEND) return getBackend(id);
    const s = await loadSample(me), g = findSample(s, id);
    // The n→1 recipient never sees it before sealing.
    if (!writerOf(g, me.id) && !(g.status === "sealed" && g.recipient?.id === me.id)) throw new GroupError("not_allowed");
    return copy(g);
  },
  async create(args: CreateGroup): Promise<GroupCapsule> {
    if (!args.name.trim()) throw new GroupError("no_name");
    if (new Date(args.writes_until) >= new Date(args.open_at)) throw new GroupError("bad_deadline");
    if (GROUP_CAPSULES_BACKEND) {
      const { id } = await rpc<{ id: string }>("create_group_capsule", {
        p_name: args.name.trim(), p_recipient_id: args.recipient?.id ?? null, p_vessel: args.vessel, p_open_at: args.open_at, p_writing_deadline: args.writes_until,
        p_invited: args.invite.map((p) => p.id), ...pageArgs(args.page),
      });
      return getBackend(id);
    }
    const s = await loadSample(args.me);
    const g: GroupCapsule = { id: `group-${Date.now()}`, name: args.name.trim(), organizer: args.me.id, recipient: args.recipient, vessel: args.vessel,
      open_at: args.open_at, writes_until: args.writes_until, status: "writing", sealed_at: null, invite_code: code(),
      writers: [writer(args.me, !!args.page), ...args.invite.filter((p) => p.id !== args.recipient?.id).map((p) => writer(p, false))], opened_at: null };
    s.groups.unshift(g); s.pages[g.id] = args.page ? { [args.me.id]: args.page } : {};
    saveSample();
    return copy(g);
  },
  async myPage(id: string, me: GroupPerson): Promise<GroupPage | null> {
    if (GROUP_CAPSULES_BACKEND) { const p = await rpc<unknown>("read_my_group_capsule_page", { p_id: id }); return p ? fromPage(p) : null; }
    const s = await loadSample(me);
    return copy(s.pages[id]?.[me.id] ?? null);
  },
  async writePage(id: string, me: GroupPerson, p: GroupPage): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("write_group_capsule_page", { p_id: id, ...pageArgs(p) }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    const w = writerOf(g, me.id); if (!w) throw new GroupError("not_allowed");
    (s.pages[id] ??= {})[me.id] = p; w.wrote = true; saveSample();
  },
  async invite(id: string, me: GroupPerson, people: GroupPerson[]): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("invite_group_capsule_friends", { p_id: id, p_invited: people.map((p) => p.id) }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    for (const p of people) {
      if (p.id === g.recipient?.id) throw new GroupError("recipient");
      if (!writerOf(g, p.id)) { if (g.writers.length >= GROUP_LIMITS.writers) throw new GroupError("full"); g.writers.push(writer(p, false)); }
    }
    saveSample();
  },
  async preview(inviteCode: string, me: GroupPerson): Promise<GroupPreview> {
    if (GROUP_CAPSULES_BACKEND) {
      const r = await rpc<{ name: string; organizer: Profile; recipient: Profile | null; writer_count: number; writing_deadline: string; still_writing: boolean }>("group_capsule_invite_preview", { p_code: inviteCode });
      return { id: "", name: r.name, organizer: r.organizer, recipient: r.recipient, writers: r.writer_count, writes_until: r.writing_deadline, status: r.still_writing ? "writing" : "sealed" };
    }
    const s = await loadSample(me);
    let g = s.groups.find((x) => x.invite_code === inviteCode.toUpperCase());
    if (!g && inviteCode.toUpperCase() === SAMPLE_JOIN_CODE) { g = benInvite(); s.groups.push(g); s.pages[g.id] = { [SAMPLE_PEOPLE.tina!.id]: page(SAMPLE_LETTERS.tina!), [SAMPLE_PEOPLE.kiki!.id]: page(SAMPLE_LETTERS.kiki!) }; saveSample(); }
    if (!g) throw new GroupError("not_found");
    settle(g);
    const organizer = g.writers.find((w) => w.id === g!.organizer) ?? me;
    return { id: g.id, name: g.name, organizer, recipient: g.recipient, writers: g.writers.length, writes_until: g.writes_until, status: g.status };
  },
  async join(inviteCode: string, me: GroupPerson): Promise<string> {
    if (GROUP_CAPSULES_BACKEND) return (await rpc<{ id: string }>("join_group_capsule", { p_code: inviteCode })).id;
    const s = await loadSample(me), g = s.groups.find((x) => x.invite_code === inviteCode.toUpperCase());
    if (!g) throw new GroupError("not_found");
    settle(g); gone(g);
    if (g.recipient?.id === me.id) throw new GroupError("recipient");
    if (!writerOf(g, me.id)) { if (g.writers.length >= GROUP_LIMITS.writers) throw new GroupError("full"); g.writers.push(writer(me, false)); saveSample(); }
    return g.id;
  },
  async leave(id: string, me: GroupPerson): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("leave_group_capsule", { p_id: id }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (g.organizer === me.id) throw new GroupError("not_allowed");
    g.writers = g.writers.filter((w) => w.id !== me.id); delete s.pages[id]?.[me.id]; saveSample();
  },
  async remove(id: string, me: GroupPerson, writerId: string): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("remove_group_capsule_writer", { p_id: id, p_writer_id: writerId }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (g.organizer !== me.id || writerId === me.id) throw new GroupError("not_allowed");
    g.writers = g.writers.filter((w) => w.id !== writerId); delete s.pages[id]?.[writerId]; saveSample();
  },
  async cancel(id: string, me: GroupPerson): Promise<void> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("cancel_group_capsule", { p_id: id }); return; }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (g.organizer !== me.id) throw new GroupError("not_allowed");
    g.status = "cancelled"; saveSample();
  },
  async seal(id: string, me: GroupPerson): Promise<GroupCapsule> {
    if (GROUP_CAPSULES_BACKEND) { await rpc("seal_group_capsule", { p_id: id }); return getBackend(id); }
    const s = await loadSample(me), g = findSample(s, id); gone(g);
    if (!canSeal(g, me.id)) throw new GroupError("not_allowed");
    if (!wroteCount(g)) throw new GroupError("no_pages");
    g.status = "sealed"; g.sealed_at = new Date().toISOString(); g.writers = g.writers.filter((w) => w.wrote); saveSample();
    return copy(g);
  },
  /** After the open time by the server clock: every written page, in the order people joined. */
  async open(id: string, me: GroupPerson): Promise<{ group: GroupCapsule; pages: WrittenPage[] }> {
    if (GROUP_CAPSULES_BACKEND) {
      const before = await getBackend(id);
      const r = await rpc<{ opened_at: string; opened_by: { profile: Profile; opened_at: string }[]; pages: (GroupPage & { writer_id: string })[] }>("open_group_capsule", { p_id: id });
      const opened = new Map(r.opened_by.map((o) => [o.profile.id, o.opened_at]));
      const group = { ...before, opened_at: r.opened_at, writers: before.writers.map((w) => ({ ...w, opened_at: opened.get(w.id) ?? w.opened_at })) };
      return { group, pages: r.pages.map((p) => ({ ...fromPage(p), writer: p.writer_id })) };
    }
    const s = await loadSample(me), g = findSample(s, id);
    if (!inInbox(g, me.id)) throw new GroupError("not_allowed");
    if (new Date(g.open_at).getTime() > Date.now()) throw new GroupError("not_allowed");
    const at = new Date().toISOString();
    if (!g.opened_at) g.opened_at = at;
    const w = writerOf(g, me.id); if (w && !w.opened_at) w.opened_at = at;
    saveSample();
    return copy({ group: g, pages: g.writers.filter((x) => s.pages[id]?.[x.id]).map((x) => ({ writer: x.id, ...s.pages[id]![x.id]! })) });
  },
  /** Development only: start the samples again. */
  async resetSample(me: GroupPerson) { sample = seed(me); sampleUser = me.id; saveSample(); },
};

/** The link a writer shares; it opens the invite screen. */
export const joinLink = (inviteCode: string) => `https://time-capsule-pi-two.vercel.app/together/join/${encodeURIComponent(inviteCode)}`;
