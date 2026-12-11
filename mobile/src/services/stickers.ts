// Stickers (docs/design/stickers.md in PR #277; vessel stickers in docs/design/sticker-vessels.md).
// The contract is Codex's backend in PR #283, posted on issue #280. Until it is released, development builds
// use a local sample and production shows no sticker screens.
import { supabase } from "./supabase";

/** Codex's sticker backend (#283). Switch on in the release that applies its migration. */
export const STICKERS_BACKEND = false;
export const STICKERS_SAMPLE = !STICKERS_BACKEND && typeof __DEV__ !== "undefined" && __DEV__;
export const STICKERS = STICKERS_BACKEND || STICKERS_SAMPLE;

export type Colour = "grey" | "blue" | "yellow" | "orange";
export const COLOURS: Colour[] = ["grey", "blue", "yellow", "orange"];
/** Each sticker has one fixed tier (Roy, 2026-12-11): it is grey, blue, yellow or orange forever. */
export type CatalogueSticker = { vessel_id: string; art_key: string; colour: Colour;
  /** A thing (an object with a face) or a phrase (an object beside a bubble the app writes in); #294 adds it. */ kind?: "thing" | "phrase";
  /** Which series (pack colour) the sticker came out in. Development sample only until Roy agrees series. */ series?: number };
/** A pack you can buy. Today #283 sells one pack per city; Roy wants the pack's colour to mark a series instead
 *  (2026-12-11), which the development sample shows: Series 1 in mint, Series 2 in rose. */
export type PackKind = { pack_id: string; foil: "mint" | "rose" | "honey" | "lilac"; cover: string; series?: number; city_id?: string };
export type StickerCity = { city_id: string; name_zh: string; name_en: string; stickers: CatalogueSticker[] };
export type Catalogue = {
  cities: StickerCity[];
  packs?: PackKind[];
  pack: { cost: number; size: number; odds: Record<Colour, number> };
  coin_rewards: { todays_hunt: number; landmark: number; catch: number; spin: number };
};
/** Owned stickers carry no colour: the tier belongs to the sticker. Duplicates add copies. */
export type OwnedSticker = { city_id: string; vessel_id: string; copies: number };
export type Wallet = { gold_coins: number; owned: OwnedSticker[] };
export type PackSticker = { city_id: string; vessel_id: string; art_key: string; colour: Colour; is_new: boolean; copies: number };
export type PackResult = { gold_coins: number; stickers: PackSticker[] };
export type Placer = { id: string; name: string; avatar: Record<string, unknown> | null };
export type Placement = {
  waypost_id: string; city_id: string; vessel_id: string; art_key: string; colour: Colour;
  /** Percent of the board from its top-left, 0–100. */ x: number; y: number;
  /** Degrees, −180 to 180. */ rotation: number;
  placed_at: string; placer: Placer; is_mine: boolean;
};
export type Board = { count: number; placements: Placement[] };
export type Fix = { lat: number; lng: number; accuracy: number | null };

export type StickerErrorCode = "not_signed_in" | "stickers_disabled" | "invalid_sticker_city" | "invalid_sticker" | "insufficient_coins"
  | "insufficient_stickers" | "invalid_sticker_placement" | "too_far" | "accuracy" | "unknown";
const CODES: StickerErrorCode[] = ["not_signed_in", "stickers_disabled", "invalid_sticker_city", "invalid_sticker", "insufficient_coins",
  "insufficient_stickers", "invalid_sticker_placement", "too_far", "accuracy"];
export class StickerError extends Error { constructor(public code: StickerErrorCode) { super(code); } }
const call = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  // Longer codes first, so `invalid_sticker_city` isn't read as `invalid_sticker`.
  if (error) throw new StickerError([...CODES].sort((a, b) => b.length - a.length).find((c) => error.message.includes(c)) ?? "unknown");
  return data as T;
};
const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); });

export const stickers = {
  catalogue: (): Promise<Catalogue> => STICKERS_BACKEND ? call("sticker_catalogue") : sample.catalogue(),
  wallet: (): Promise<Wallet> => STICKERS_BACKEND ? call("sticker_wallet") : sample.wallet(),
  /** One request id per tap; a network retry reuses it so the pack is only bought once. */
  newRequest: uuid,
  /** Buys one pack: a city id for #283's city packs, a series pack id in the sample. */
  buyPack: (pack: string, request: string): Promise<PackResult> =>
    STICKERS_BACKEND ? call("buy_sticker_pack", { p_city_id: pack, p_request_id: request }) : sample.buyPack(pack),
  board: (waypost: string, fix: Fix): Promise<Board> =>
    STICKERS_BACKEND ? call("waypost_sticker_board", { p_waypost_id: waypost, p_lat: fix.lat, p_lng: fix.lng, p_accuracy: fix.accuracy }) : sample.board(waypost),
  place: (waypost: string, s: { city: string; vessel: string; x: number; y: number; rotation: number }, fix: Fix): Promise<{ placement: Placement; copies: number; count: number }> =>
    STICKERS_BACKEND ? call("place_waypost_sticker", { p_waypost_id: waypost, p_city_id: s.city, p_vessel_id: s.vessel, p_x: s.x, p_y: s.y, p_rotation: s.rotation, p_lat: fix.lat, p_lng: fix.lng, p_accuracy: fix.accuracy })
      : sample.place(waypost, s),
  counts: (ids: string[]): Promise<{ waypost_id: string; count: number }[]> =>
    STICKERS_BACKEND ? call("waypost_sticker_counts", { p_waypost_ids: ids }) : Promise.resolve(ids.map((id) => ({ waypost_id: id, count: sample.boardOf(id).length }))),
};

/** The packs on sale: the catalogue's own list, or one per city (#283), each showing the city's blue sticker. */
export const packsOf = (cat: Catalogue): PackKind[] => cat.packs ?? cat.cities.map((c) =>
  ({ pack_id: c.city_id, city_id: c.city_id, foil: "mint" as const, cover: (c.stickers.find((x) => x.colour === "blue") ?? c.stickers[0]).art_key }));
/** Every sticker a pack can give. */
export const stickersIn = (cat: Catalogue, pack: PackKind) => cat.cities
  .filter((c) => !pack.city_id || c.city_id === pack.city_id)
  .flatMap((c) => c.stickers.filter((x) => !pack.series || x.series === pack.series).map((x) => ({ ...x, city_id: c.city_id })));

/** How many of one sticker you hold. */
export const held = (w: Wallet | null, city: string, vessel: string) =>
  w?.owned.find((o) => o.city_id === city && o.vessel_id === vessel)?.copies ?? 0;
/** Whether you've ever found this sticker (even if you've stuck every copy on Wayposts). */
export const found = (w: Wallet | null, city: string, vessel: string) =>
  !!w?.owned.some((o) => o.city_id === city && o.vessel_id === vessel);

// ---- development sample ----
// Twelve stickers per city with fixed tiers (docs/design/sticker-content.md, #290): six grey, three blue, two yellow
// and one orange. Series 1 is #278's six per city; Series 2 is #293's two new things and four phrases per city.
type Row = [id: string, colour: Colour, series: number, kind?: "phrase"];
const city = (city_id: string, name_zh: string, name_en: string, rows: Row[]): StickerCity =>
  ({ city_id, name_zh, name_en, stickers: rows.map(([v, colour, series, kind]) => ({ vessel_id: v, art_key: v, colour, series, kind: kind ?? "thing" })) });
const SERIES: StickerCity[] = [
  city("taipei", "台北", "Taipei", [["beef-noodles", "grey", 1], ["soup-dumplings", "grey", 1], ["pineapple-cake", "grey", 1], ["lu-rou-fan", "grey", 2],
    ["phrase-zan", "grey", 2, "phrase"], ["phrase-to-sia", "grey", 2, "phrase"], ["bubble-tea", "blue", 1], ["mango-ice", "blue", 2],
    ["phrase-tsiah-pa-bue", "blue", 2, "phrase"], ["sky-lantern", "yellow", 1], ["phrase-koo-tsui", "yellow", 2, "phrase"], ["taipei-101", "orange", 1]]),
  city("hongkong", "香港", "Hong Kong", [["egg-waffle", "grey", 1], ["milk-tea", "grey", 1], ["har-gow", "grey", 1], ["fish-balls", "grey", 2],
    ["phrase-add-oil", "grey", 2, "phrase"], ["phrase-m-goi", "grey", 2, "phrase"], ["bolo-bun", "blue", 1], ["minibus", "blue", 2],
    ["phrase-do-ze", "blue", 2, "phrase"], ["harbour-ferry", "yellow", 1], ["phrase-yum-cha", "yellow", 2, "phrase"], ["tram", "orange", 1]]),
  city("macau", "澳門", "Macau", [["almond-cookie", "grey", 1], ["pork-chop-bun", "grey", 1], ["rooster", "grey", 1], ["serradura", "grey", 2],
    ["phrase-obrigado", "grey", 2, "phrase"], ["phrase-zou-san", "grey", 2, "phrase"], ["egg-tart", "blue", 1], ["azulejo", "blue", 2],
    ["phrase-hou-zeng", "blue", 2, "phrase"], ["pedicab", "yellow", 1], ["phrase-saudade", "yellow", 2, "phrase"], ["st-pauls", "orange", 1]]),
  city("singapore", "新加坡", "Singapore", [["kaya-toast", "grey", 1], ["ice-kacang", "grey", 1], ["chilli-crab", "grey", 1], ["chicken-rice", "grey", 2],
    ["phrase-can-lah", "grey", 2, "phrase"], ["phrase-shiok", "grey", 2, "phrase"], ["durian", "blue", 1], ["kopi", "blue", 2],
    ["phrase-terima-kasih", "blue", 2, "phrase"], ["orchid", "yellow", 1], ["phrase-chope", "yellow", 2, "phrase"], ["merlion", "orange", 1]]),
];
const CAT: Catalogue = {
  cities: SERIES,
  packs: [{ pack_id: "series-1", series: 1, foil: "mint", cover: "bubble-tea" }, { pack_id: "series-2", series: 2, foil: "rose", cover: "mango-ice" }],
  pack: { cost: 100, size: 3, odds: { grey: 85, blue: 12, yellow: 2.7, orange: .3 } },
  coin_rewards: { todays_hunt: 40, landmark: 60, catch: 10, spin: 5 },
};
const me: Placer = { id: "me", name: "", avatar: null };
const wallet: Wallet = { gold_coins: 320, owned: [
  { city_id: "taipei", vessel_id: "beef-noodles", copies: 4 }, { city_id: "taipei", vessel_id: "pineapple-cake", copies: 2 },
  { city_id: "taipei", vessel_id: "bubble-tea", copies: 1 }, { city_id: "taipei", vessel_id: "sky-lantern", copies: 1 },
  { city_id: "hongkong", vessel_id: "milk-tea", copies: 2 }, { city_id: "macau", vessel_id: "egg-tart", copies: 1 }, { city_id: "singapore", vessel_id: "merlion", copies: 1 },
  { city_id: "taipei", vessel_id: "lu-rou-fan", copies: 2 }, { city_id: "taipei", vessel_id: "phrase-tsiah-pa-bue", copies: 1 },
  { city_id: "hongkong", vessel_id: "phrase-add-oil", copies: 1 }, { city_id: "macau", vessel_id: "serradura", copies: 1 },
  { city_id: "macau", vessel_id: "phrase-saudade", copies: 1 }, { city_id: "singapore", vessel_id: "phrase-shiok", copies: 1 },
] };
const boards = new Map<string, Placement[]>();
const sample = {
  boardOf(id: string) {
    if (!boards.has(id)) boards.set(id, [
      { waypost_id: id, city_id: "taipei", vessel_id: "soup-dumplings", art_key: "soup-dumplings", colour: "grey", x: 26, y: 22, rotation: -8, placed_at: new Date(Date.now() - 3 * 86_400_000).toISOString(), placer: { id: "p1", name: "Mei", avatar: { set: "illus", id: "03" } }, is_mine: false },
      { waypost_id: id, city_id: "hongkong", vessel_id: "bolo-bun", art_key: "bolo-bun", colour: "blue", x: 70, y: 28, rotation: 9, placed_at: new Date(Date.now() - 86_400_000).toISOString(), placer: { id: "p2", name: "Ken", avatar: { set: "illus", id: "05" } }, is_mine: false },
      { waypost_id: id, city_id: "taipei", vessel_id: "sky-lantern", art_key: "sky-lantern", colour: "yellow", x: 34, y: 60, rotation: 6, placed_at: new Date(Date.now() - 5 * 3_600_000).toISOString(), placer: { id: "p3", name: "Ana", avatar: { set: "illus", id: "06" } }, is_mine: false },
      { waypost_id: id, city_id: "macau", vessel_id: "st-pauls", art_key: "st-pauls", colour: "orange", x: 72, y: 72, rotation: -12, placed_at: new Date(Date.now() - 3_600_000).toISOString(), placer: { id: "p4", name: "Leo", avatar: { set: "illus", id: "02" } }, is_mine: false },
    ]);
    return boards.get(id)!;
  },
  async catalogue() { return CAT; },
  async wallet() { return { ...wallet, owned: wallet.owned.map((o) => ({ ...o })) }; },
  async buyPack(id: string): Promise<PackResult> {
    const pack = packsOf(CAT).find((p) => p.pack_id === id);
    if (!pack) throw new StickerError("invalid_sticker_city");
    if (wallet.gold_coins < CAT.pack.cost) throw new StickerError("insufficient_coins");
    wallet.gold_coins -= CAT.pack.cost;
    const all = stickersIn(CAT, pack);
    const seen = new Set(wallet.owned.map((o) => `${o.city_id}/${o.vessel_id}`));
    const stickers = Array.from({ length: CAT.pack.size }, () => {
      // The odds pick the tier, then one sticker of that tier from anywhere in the pack.
      const r = Math.random() * 100;
      const colour: Colour = r < .3 ? "orange" : r < 3 ? "yellow" : r < 15 ? "blue" : "grey";
      const pool = all.filter((x) => x.colour === colour);
      const s = pool[Math.floor(Math.random() * pool.length)], key = `${s.city_id}/${s.vessel_id}`;
      const is_new = !seen.has(key);
      seen.add(key); // a second copy in the same pack is not NEW again
      let row = wallet.owned.find((o) => o.city_id === s.city_id && o.vessel_id === s.vessel_id);
      if (!row) { row = { city_id: s.city_id, vessel_id: s.vessel_id, copies: 0 }; wallet.owned.push(row); }
      row.copies += 1;
      return { city_id: s.city_id, vessel_id: s.vessel_id, art_key: s.art_key, colour, is_new, copies: row.copies };
    });
    return { gold_coins: wallet.gold_coins, stickers };
  },
  async board(id: string): Promise<Board> { const b = sample.boardOf(id); return { count: b.length, placements: b.slice(-30).reverse() }; },
  async place(id: string, s: { city: string; vessel: string; x: number; y: number; rotation: number }) {
    const row = wallet.owned.find((o) => o.city_id === s.city && o.vessel_id === s.vessel);
    if (!row || row.copies < 1) throw new StickerError("insufficient_stickers");
    row.copies -= 1;
    const b = sample.boardOf(id).filter((p) => !p.is_mine);
    const placement: Placement = { waypost_id: id, city_id: s.city, vessel_id: s.vessel, art_key: s.vessel, colour: SERIES.find((c) => c.city_id === s.city)?.stickers.find((x) => x.vessel_id === s.vessel)?.colour ?? "grey", x: s.x, y: s.y, rotation: s.rotation, placed_at: new Date().toISOString(), placer: me, is_mine: true };
    b.push(placement); boards.set(id, b);
    return { placement, copies: row.copies, count: b.length };
  },
};
