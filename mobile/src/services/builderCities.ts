import { ADMIN_SAMPLE } from "./admin";
import { CITIES, type ExplorerCity } from "./cityPuzzle";
import type { Border } from "./border";
import { supabase } from "./supabase";

export const MAP_BUILDER_R4_BACKEND =
  process.env.EXPO_PUBLIC_MAP_BUILDER_R4_BACKEND === "1";
export const MAP_BUILDER_R4 = MAP_BUILDER_R4_BACKEND || ADMIN_SAMPLE;
export type CitySettings = {
  id: string;
  name_en: string;
  name_zh: string;
  timezone: string;
  currency: string;
  usd_rate: number;
  center_lat: number;
  center_lng: number;
  start_zoom: number;
  border: Border;
  city_status: "draft" | "staff" | "live";
};
export type Suggestion = {
  id: string;
  item: {
    type: "waypost" | "landmark" | "spot" | "price" | "question" | "vessel";
    prompt_zh?: string;
    prompt_en?: string;
    source_url?: string;
    reference_url?: string;
    name_en: string;
    name_zh: string;
    lat: number;
    lng: number;
  };
};
export type CityArea = {
  id: string;
  name: string;
  outline: Border;
  settings: CitySettings | null;
  checks: Record<string, boolean> | null;
  suggestions: Suggestion[];
};
export type CitySummary = {
  id: string;
  name_en: string;
  name_zh: string | null;
  configured: boolean;
};
type CitySelection = { cities: CitySummary[]; city: CityArea | null };
export function cityLabel(city: CitySummary, language: "zh" | "en") {
  if (language === "en") return city.name_en;
  return city.name_zh || CITIES.find((entry) => entry.id === city.id.replace(/-/g, ""))?.name_zh || city.name_en;
}

function citySelection(areas: CityArea[], id: string): CitySelection {
  return {
    cities: areas.map(({ id, name, settings }) => ({
      id,
      name_en: settings?.name_en ?? name,
      name_zh: settings?.name_zh ?? null,
      configured: settings !== null,
    })),
    city: areas.find((area) => area.id === id) ?? null,
  };
}

export const cityDefaults: Record<string, [string, string, number]> = {
  tokyo: ["Asia/Tokyo", "JPY", 150],
  kyoto: ["Asia/Tokyo", "JPY", 150],
  seoul: ["Asia/Seoul", "KRW", 1400],
  bangkok: ["Asia/Bangkok", "THB", 35],
  beijing: ["Asia/Shanghai", "CNY", 7],
  "kuala-lumpur": ["Asia/Kuala_Lumpur", "MYR", 4.5],
};
export function settingsFor(area: CityArea): CitySettings {
  if (area.settings) return area.settings;
  const c = CITIES.find((city) => city.id === area.id.replace(/-/g, ""))!;
  const [timezone, currency, usd_rate] = cityDefaults[area.id] ?? [
    "UTC",
    "USD",
    1,
  ];
  return {
    id: area.id,
    name_en: c.name_en,
    name_zh: c.name_zh,
    center_lat: c.lat,
    center_lng: c.lng,
    start_zoom: 15,
    timezone,
    currency,
    usd_rate,
    border: area.outline,
    city_status: "draft",
  };
}
async function rpc<T>(name: string, args = {}): Promise<T> {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw new Error(error.message);
  return data as T;
}
const sample: CityArea[] = CITIES.map((c) => {
  const id =
    c.id === "hongkong"
      ? "hong-kong"
      : c.id === "kualalumpur"
        ? "kuala-lumpur"
        : c.id;
  const outline: Border = {
    type: "Polygon",
    coordinates: [
      [
        [c.lng - 0.02, c.lat - 0.02],
        [c.lng + 0.02, c.lat - 0.02],
        [c.lng + 0.02, c.lat + 0.02],
        [c.lng - 0.02, c.lat + 0.02],
        [c.lng - 0.02, c.lat - 0.02],
      ],
    ],
  };
  const area: CityArea = {
    id,
    name: c.name_en,
    outline,
    settings: null,
    checks: null,
    suggestions: [],
  };
  if (c.playable) area.settings = { ...settingsFor(area), city_status: "live" };
  return area;
});
export const builderCities = {
  list: async (id: string): Promise<CitySelection> => {
    if (ADMIN_SAMPLE) return citySelection(sample, id);

    const { data, error } = await supabase.rpc(
      "admin_builder_cities" as never, { p_region: id } as never,
    );
    if (!error) return data as CitySelection;
    // Older backends still expose the original no-argument function.
    if (error.code === "PGRST202") {
      return citySelection(await rpc<CityArea[]>("admin_builder_cities"), id);
    }
    throw new Error(error.message);
  },
  save: async (id: string, data: CitySettings) => {
    if (ADMIN_SAMPLE) {
      sample.find((a) => a.id === id)!.settings = data;
      return;
    }
    await rpc("admin_builder_city_save", { p_region: id, p_data: data });
  },
  status: async (id: string, status: string) => {
    if (ADMIN_SAMPLE) {
      sample.find((a) => a.id === id)!.settings!.city_status =
        status as CitySettings["city_status"];
      return;
    }
    await rpc("admin_builder_city_status", { p_region: id, p_status: status });
  },
  upload: async (
    id: string,
    pack: { city: string; items: Suggestion["item"][] },
  ) => {
    if (ADMIN_SAMPLE) {
      if (pack.city !== id) throw Error("bad_pack");
      sample
        .find((a) => a.id === id)!
        .suggestions.push(
          ...pack.items.map((item) => ({ id: crypto.randomUUID(), item })),
        );
      return;
    }
    await rpc("admin_starter_import", { p_region: id, p_pack: pack });
  },
  review: async (id: string, ids: string[], accept: boolean) => {
    if (ADMIN_SAMPLE) {
      const a = sample.find((a) => a.id === id)!;
      a.suggestions = a.suggestions.filter((s) => !ids.includes(s.id));
      return;
    }
    await rpc("admin_starter_review", { p_ids: ids, p_accept: accept });
  },
};
export async function journeyCities(): Promise<ExplorerCity[]> {
  const rows = await rpc<(ExplorerCity & { state: string })[]>(
    "journey_builder_cities",
  );
  return CITIES.flatMap<ExplorerCity>((c) => {
    const r = rows.find((row) => row.id === c.id);
    if (!r) return [];
    if (r.state === "tiles") return [{ ...c, playable: false }];
    return [{ ...c, ...r, playable: true, staffOnly: r.state === "staff" }];
  });
}
