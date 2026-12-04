import { supabase } from "./supabase";
import { ADMIN_SAMPLE } from "./admin";
import {
  vesselParts,
  type IllustratedParts,
  type ArtLayer,
} from "../art/manifest";
import { crackOverlays } from "../art/crackOverlays";
import { VESSELS } from "../features/shop/strings";
import { strings } from "../i18n/strings";

export const MAP_BUILDER_R5_BACKEND =
  typeof __DEV__ !== "undefined" &&
  __DEV__ &&
  process.env.EXPO_PUBLIC_MAP_BUILDER_R5_BACKEND === "1";
export const MAP_BUILDER_R5 = MAP_BUILDER_R5_BACKEND || ADMIN_SAMPLE;
export type Motion = Omit<
  IllustratedParts,
  "layers" | "assembled" | "glint"
> & { layers: Omit<ArtLayer, "source">[]; glint?: string };
export type Pack = {
  id: string;
  idea: string;
  state: "uploading" | "review" | "returned" | "approved" | "published";
  motion: Motion | null;
  note: string | null;
};
export type Idea = {
  id: string;
  region: string;
  kind: string;
  tier: string;
  name_en: string;
  name_zh: string;
  description_zh: string;
  description_en: string;
  reference_url: string;
  opening: string;
  idle: string;
  done: boolean;
  packs: Pack[];
};
export type PackFiles = {
  spec: IllustratedParts;
  crack: string;
  small: string;
  large: string;
};
const bucket = supabase.storage.from("vessel-packs");
const builtins = new Set(Object.keys(vesselParts));
export async function packRpc<T>(name: string, args = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw Error(error.message);
  return data as T;
}
function names(m: Motion) {
  return [
    "assembled.webp",
    "crack.webp",
    "preview-40.webp",
    "preview-120.webp",
    "motion.json",
    ...m.layers.map((l) => "layer-" + l.name + ".webp"),
    ...(m.glint ? ["glint.webp"] : []),
  ];
}
function validate(m: Motion) {
  if (
    !m ||
    !Array.isArray(m.layers) ||
    m.layers.length < 2 ||
    m.layers.length > 24 ||
    !m.mouth ||
    !Number.isFinite(m.baseY) ||
    !Number.isFinite(m.idleMs)
  )
    throw Error("bad_motion");
  if (
    !m.layers.every((l) => /^[a-z][a-z0-9-]{0,40}$/.test(l.name)) ||
    new Set(m.layers.map((l) => l.name)).size !== m.layers.length
  )
    throw Error("bad_layer");
}
function filesFor(m: Motion, urls: Record<string, string>): PackFiles {
  const { glint, layers, ...rest } = m;
  return {
    spec: {
      ...rest,
      assembled: { uri: urls["assembled.webp"] },
      layers: layers.map((l) => ({
        ...l,
        source: { uri: urls["layer-" + l.name + ".webp"] },
      })),
      glint: glint ? { uri: urls["glint.webp"] } : undefined,
    },
    crack: urls["crack.webp"],
    small: urls["preview-40.webp"],
    large: urls["preview-120.webp"],
  };
}
const sampleFiles = new Map<string, PackFiles>();
export async function packFiles(p: Pack): Promise<PackFiles> {
  if (ADMIN_SAMPLE) return sampleFiles.get(p.id)!;
  if (!p.motion) throw Error("bad_motion");
  validate(p.motion);
  const prefix = "classic/" + p.id + "/",
    files = names(p.motion).filter((n) => !n.endsWith(".json"));
  const { data, error } = await bucket.createSignedUrls(
    files.map((n) => prefix + n),
    3600,
  );
  if (error || !data || data.some((row) => !row.signedUrl))
    throw Error(error?.message ?? "missing_asset");
  return filesFor(
    p.motion,
    Object.fromEntries(
      data.map((row) => [row.path!.slice(prefix.length), row.signedUrl!]),
    ),
  );
}
export const sampleIdeas: Idea[] = [
  {
    id: "marble-soda",
    region: "taipei",
    kind: "food",
    name_en: "Marble soda",
    name_zh: "彈珠汽水",
    description_zh: "瓶頸裡卡著一顆玻璃珠的汽水瓶。",
    description_en: "A glass soda bottle with a marble in its neck",
    tier: "common",
    reference_url: "https://en.wikipedia.org/wiki/Codd-neck_bottle",
    opening: "D",
    idle: "Bubbles drift",
    done: false,
    packs: [],
  },
];
export const vesselIdeas = () =>
  ADMIN_SAMPLE
    ? Promise.resolve([...sampleIdeas])
    : packRpc<Idea[]>("admin_vessel_ideas");
export async function uploadPack(idea: Idea, files: File[]) {
  const entries = new Map(files.map((f) => [f.name, f]));
  const text = await entries.get("motion.json")?.text();
  if (!text || text.length > 65536) throw Error("bad_motion");
  const motion: Motion = JSON.parse(text);
  validate(motion);
  const expected = names(motion);
  if (
    expected.length !== files.length ||
    expected.some((name) => !entries.has(name))
  )
    throw Error("missing_asset");
  let canvas = 0;
  for (const name of expected.filter((n) => n.endsWith(".webp"))) {
    const f = entries.get(name)!;
    if (
      f.size > 4194304 ||
      String.fromCharCode(
        ...new Uint8Array(await f.slice(8, 12).arrayBuffer()),
      ) !== "WEBP"
    )
      throw Error("bad_image: " + name);
    const bitmap = await createImageBitmap(f);
    if (name === "assembled.webp") canvas = bitmap.width;
    const size =
      name === "preview-40.webp"
        ? 40
        : name === "preview-120.webp"
          ? 120
          : canvas;
    const valid =
      bitmap.width === size &&
      bitmap.height === size &&
      (canvas === 512 || canvas === 1024);
    bitmap.close();
    if (!valid) throw Error("bad_dimensions: " + name);
  }
  if (ADMIN_SAMPLE) {
    const id = crypto.randomUUID();
    sampleFiles.set(
      id,
      filesFor(
        motion,
        Object.fromEntries(files.map((f) => [f.name, URL.createObjectURL(f)])),
      ),
    );
    idea.packs.unshift({
      id,
      idea: idea.id,
      motion,
      state: "review",
      note: null,
    });
    return;
  }
  const id = await packRpc<string>("admin_pack_begin", { p_idea: idea.id });
  const uploaded: string[] = [];
  try {
    for (const name of expected) {
      const path = "classic/" + id + "/" + name;
      const { error } = await bucket.upload(path, entries.get(name)!, {
        contentType: name.endsWith(".json") ? "application/json" : "image/webp",
        upsert: false,
      });
      if (error) throw error;
      uploaded.push(path);
    }
    await packRpc("admin_pack_submit", { p_id: id, p_motion: text });
  } catch (e) {
    if (uploaded.length) await bucket.remove(uploaded);
    await packRpc("admin_pack_abandon", { p_id: id }).catch(() => undefined);
    throw e;
  }
}
export async function reviewPack(p: Pack, approve: boolean, note: string) {
  if (ADMIN_SAMPLE) {
    p.state = approve ? "approved" : "returned";
    p.note = note;
    return;
  }
  await packRpc("admin_pack_review", {
    p_id: p.id,
    p_approve: approve,
    p_note: note,
  });
}
export async function publishPack(p: Pack, target: Record<string, unknown>) {
  if (ADMIN_SAMPLE) {
    p.state = "published";
    return;
  }
  await packRpc("admin_pack_publish", { p_id: p.id, p_target: target });
  callbacks.forEach((refresh) => refresh());
}
const registered = new Map<string, { id: string; expires: number }>();
const callbacks = new Set<() => void>();
export function onPackChange(refresh: () => void) {
  callbacks.add(refresh);
  return () => {
    callbacks.delete(refresh);
  };
}
export function clearPublishedPacks(keep = new Set<string>()) {
  let removed = false;
  for (const key of registered.keys()) {
    if (keep.has(key)) continue;
    registered.delete(key);
    removed = true;
    Reflect.deleteProperty(vesselParts, key);
    Reflect.deleteProperty(crackOverlays, key);
    Reflect.deleteProperty(VESSELS, key);
    for (const lang of ["zh", "en"] as const)
      for (const prefix of ["shop.vessel.", "shop.desc."])
        Reflect.deleteProperty(strings[lang], prefix + key);
  }
  return removed;
}
type Published = Pack & {
  name_zh: string;
  name_en: string;
  description_zh: string;
  description_en: string;
  price: number;
};
export async function loadPublishedPacks(active: () => boolean) {
  const rows = await packRpc<Published[]>("player_vessel_packs");
  const loaded = await Promise.all(
    rows
      .filter(
        (r) =>
          !builtins.has(r.idea) &&
          (registered.get(r.idea)?.id !== r.id ||
            registered.get(r.idea)!.expires < Date.now()),
      )
      .map(async (r) => ({ r, files: await packFiles(r) })),
  );
  if (!active()) return false;
  const removed = clearPublishedPacks(new Set(rows.map((r) => r.idea)));
  for (const { r, files } of loaded) {
    registered.set(r.idea, { id: r.id, expires: Date.now() + 45 * 60 * 1000 });
    Object.assign(vesselParts, { [r.idea]: files.spec });
    crackOverlays[r.idea] = { uri: files.crack };
    Object.assign(VESSELS, {
      [r.idea]: {
        name: { zh: r.name_zh, en: r.name_en },
        desc: { zh: r.description_zh, en: r.description_en },
        price: r.price,
      },
    });
    for (const lang of ["zh", "en"] as const)
      Object.assign(strings[lang], {
        ["shop.vessel." + r.idea]: r[("name_" + lang) as "name_zh" | "name_en"],
        ["shop.desc." + r.idea]:
          lang === "zh" ? r.description_zh : r.description_en,
      });
  }
  return removed || loaded.length > 0;
}
