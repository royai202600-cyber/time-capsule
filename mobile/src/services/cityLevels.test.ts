import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.hoisted(() => { (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true; });
vi.mock("./supabase", () => ({ supabase: { rpc: vi.fn() } }));
vi.mock("../i18n", () => ({ useLanguage: () => ({ language: "zh" }) }));
vi.mock("./cityLevelsFlag", () => ({ CITY_LEVELS_BACKEND: false, CITY_LEVELS_SAMPLE: true, CITY_LEVELS: true }));
import { cityStrings } from "../features/city/cityStrings";
import { mapHtml } from "../features/journey/live/mapHtml";
import { CITIES } from "./cityPuzzle";
import { COINS } from "./waxBalls";
import { canRaise, COPY_COSTS, COSTS, earnSample, HUNT_COPIES, huntCopies, cityLevel, cityLevels, cityPeople, LEVEL_CITIES, resetCitySample, waitsForOthers } from "./cityLevels";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const manifest = source("art/manifest.ts"), names = source("features/shop/strings.ts");
const TODAY = COINS.todaysHunt;
const shape = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => v && typeof v === "object" ? shape(v).map((s) => `${k}.${s}`) : [k]).sort();
beforeEach(() => resetCitySample(200, [2, 1, 2, 2, 2, 2], [9, 9, 9, 9, 9, 9]));

describe("your city", () => {
  it("is as far along as its lowest capsule, with 20 people a level-up", async () => {
    const c = await cityLevels.mine("taipei");
    expect(cityLevel(c)).toBe(1);
    expect(cityPeople(c)).toBe(100);
    expect(waitsForOthers(c, c.capsules[0]!)).toBe(true);
    expect(canRaise(c, c.capsules[0]!)).toBe(false);
    expect(canRaise(c, c.capsules[1]!)).toBe(true);
  });
  it("charges once for the same request, then lets the others rise", async () => {
    let c = await cityLevels.raise("taipei", "pineapple-cake", "one");
    c = await cityLevels.raise("taipei", "pineapple-cake", "one");
    expect(c.coins).toBe(180);
    expect(cityLevel(c)).toBe(2);
    c = await cityLevels.raise("taipei", "teapot", "two");
    expect(c.coins).toBe(140);
    await expect(cityLevels.raise("taipei", "teapot", "three")).rejects.toMatchObject({ code: "city_level" });
    for (const v of ["bubble-tea", "pineapple-cake", "sky-lantern"]) await cityLevels.raise("taipei", v, v);
    await expect(cityLevels.raise("taipei", "north-gate", "five")).rejects.toMatchObject({ code: "insufficient_coins" });
  });
  it("doubles in cost each level, and one hunt raises the first two capsules", () => {
    COSTS.slice(1).forEach((c, i) => expect(c).toBe(COSTS[i]! * 2));
    expect(TODAY / COSTS[0]!).toBe(2);
    expect(COSTS.map((c) => c * 6 / TODAY)).toEqual([3, 6, 12, 24, 48]);
  });
  it("needs enough copies, uses them up, and gets them from hunts", async () => {
    resetCitySample(200, [1, 1, 1, 1, 1, 1], [3, 1, 0, 0, 0, 0]);
    let c = await cityLevels.mine("taipei");
    expect(canRaise(c, c.capsules[0]!)).toBe(true);
    await expect(cityLevels.raise("taipei", "pineapple-cake", "a")).rejects.toMatchObject({ code: "insufficient_copies" });
    c = await cityLevels.raise("taipei", "bubble-tea", "b");
    expect(c.capsules[0]).toMatchObject({ level: 2, copies: 1 });
    expect(huntCopies(c)).toEqual(["pineapple-cake", "teapot"]);
    earnSample(TODAY, "taipei");
    c = await cityLevels.mine("taipei");
    expect(c.capsules.map((x) => x.copies)).toEqual([1, 3, 2, 0, 0, 0]);
    expect(COPY_COSTS.map((n) => n * 6 / (2 * HUNT_COPIES))).toEqual(COSTS.map((n) => n * 6 / TODAY));
  });
  it("has nothing left at the top, and hides a friend's coins", async () => {
    resetCitySample(999, [6, 6, 6, 6, 6, 6]);
    await expect(cityLevels.raise("taipei", "teapot", "x")).rejects.toMatchObject({ code: "top_level" });
    expect((await cityLevels.friend("taipei", "mei")).coins).toBeUndefined();
    expect((await cityLevels.friend("taipei", "mei")).capsules[0]!.copies).toBeUndefined();
  });
  it("gives every city six drawn and named capsules, its own levels and one purse", async () => {
    for (const id of LEVEL_CITIES) {
      const c = await cityLevels.mine(id);
      expect(CITIES.find((x) => x.id === id)?.playable).toBe(true);
      expect(c.capsules).toHaveLength(6);
      for (const { vessel_id } of c.capsules) {
        expect(manifest).toContain(`/vessel-${vessel_id}.webp`);
        expect(names.split(`"shop.vessel.${vessel_id}": `)).toHaveLength(3); // both languages
      }
    }
    expect((await cityLevels.raise("macau", "egg-tart", "m1")).coins).toBe(180);
    expect((await cityLevels.mine("taipei")).coins).toBe(180);
    expect((await cityLevels.mine("hongkong")).capsules.every((x) => x.level === 1)).toBe(true);
  });
  it("has every line in both languages, and a page script that parses", () => {
    expect(shape(cityStrings.en)).toEqual(shape(cityStrings.zh));
    const script = mapHtml({ pmtiles: "https://example.test/x.pmtiles", center: { lat: 25, lng: 121 }, city: true }).split("<script>").pop()!.split("</script>")[0]!;
    expect(() => new Function(script)).not.toThrow();
  });
});
