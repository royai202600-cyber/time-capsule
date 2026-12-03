import { ADMIN_SAMPLE, type AdminRole } from "./admin";
import { adminHuntLoop, type PoolEntry } from "./adminHuntLoop";
import { supabase } from "./supabase";
export const MAP_BUILDER_R6_BACKEND =
  typeof __DEV__ !== "undefined" &&
  __DEV__ &&
  process.env.EXPO_PUBLIC_MAP_BUILDER_R6_BACKEND === "1";
export const MAP_BUILDER_R6 = MAP_BUILDER_R6_BACKEND || ADMIN_SAMPLE;
type Person = { id: string; name: string; avatar: Record<string, unknown> };
export type WatchRow = {
  id: string;
  name: string;
  organizer: Person;
  state: string;
  players: number;
  finishes: number;
  reports: number;
};
export type HuntDetail = {
  id: string;
  name: string;
  hidden: boolean;
  guide: { mode: string; lat: number | null; lng: number | null };
  quests: {
    id: string;
    ordinal: number;
    name: string;
    type: string;
    lat: number | null;
    lng: number | null;
    description: string | null;
  }[];
  players:
    | {
        person: Person;
        points: number;
        finished: string | null;
        steps: Record<string, { done: boolean; tries: number; caught: number }>;
      }[]
    | null;
};
export type BankFilters = {
  city: string;
  type: string;
  status: string;
  located: string;
  used: string;
};
export type BankPage = { items: PoolEntry[]; next_cursor: string | null };
async function rpc<T>(name: string, args = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw Error(error.message);
  return data as T;
}
const person = {
  id: "sample",
  name: "Lin",
  avatar: { set: "illus", id: "01" },
};
const sample: WatchRow = {
  id: "sample",
  name: "Riverside walk",
  organizer: person,
  state: "published",
  players: 1,
  finishes: 0,
  reports: 0,
};
const detail: HuntDetail = {
  id: "sample",
  name: sample.name,
  hidden: false,
  guide: { mode: "fixed", lat: 25.037, lng: 121.563 },
  quests: [
    {
      id: "q1",
      ordinal: 1,
      name: "Riverside",
      type: "question",
      lat: 25.038,
      lng: 121.563,
      description: null,
    },
  ],
  players: [{ person, points: 0, finished: null, steps: {} }],
};
export const watch = {
  list: () =>
    ADMIN_SAMPLE
      ? Promise.resolve([sample])
      : rpc<WatchRow[]>("admin_private_hunts"),
  detail: (id: string, role: AdminRole) =>
    ADMIN_SAMPLE
      ? Promise.resolve({
          ...detail,
          players: role === "viewer" ? null : detail.players,
        })
      : rpc<HuntDetail>("admin_private_hunt_detail", { p_id: id }),
  answers: (id: string) =>
    ADMIN_SAMPLE
      ? Promise.resolve({ q1: { answer: "Blue" } } as Record<string, unknown>)
      : rpc<Record<string, unknown>>("admin_private_hunt_answers", {
          p_id: id,
        }),
  visibility: async (id: string, hidden: boolean) => {
    if (ADMIN_SAMPLE) {
      sample.state = hidden ? "hidden" : "published";
      detail.hidden = hidden;
    } else
      await rpc("admin_private_hunt_visibility", {
        p_id: id,
        p_hidden: hidden,
      });
  },
  bank: async (f: BankFilters, cursor: string | null): Promise<BankPage> => {
    const bool = (value: string) => (value === "all" ? null : value === "yes");
    if (!ADMIN_SAMPLE)
      return rpc("admin_question_bank", {
        p_city: f.city === "all" ? null : f.city,
        p_type: f.type === "all" ? null : f.type,
        p_status: f.status === "all" ? null : f.status,
        p_located: bool(f.located),
        p_used: bool(f.used),
        p_cursor: cursor,
      });
    const pages = await Promise.all(
      (f.city === "all"
        ? ["taipei", "hongkong", "macau", "singapore"]
        : [f.city]
      ).map((city) => adminHuntLoop.pool(city, "all", null)),
    );
    return {
      items: pages
        .flatMap((p) => p.items)
        .filter(
          (p) =>
            (f.type === "all" || p.type === f.type) &&
            (f.status === "all" || p.status === f.status) &&
            (bool(f.used) === null || !!p.uses.length === bool(f.used)) &&
            (bool(f.located) === null ||
              (p.location_lat !== null) === bool(f.located)),
        ),
      next_cursor: null,
    };
  },
};
