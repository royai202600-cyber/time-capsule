// Sticker art from Codex's PR #278 (public/art/stickers), the gold coin and the city pack.
// Each city has twelve stickers with one fixed tier each (Roy, 2026-12-11; docs/design/sticker-content.md); a missing drawing falls back to a vessel of the same name.
import type { ImageSourcePropType } from "react-native";
import { vesselParts } from "../../art/manifest";
import type { Colour } from "../../services/stickers";

export const STICKER_ART: Record<string, ImageSourcePropType> = {
  "beef-noodles": require("../../../../public/art/stickers/sticker-beef-noodles.webp"),
  "soup-dumplings": require("../../../../public/art/stickers/sticker-soup-dumplings.webp"),
  "pineapple-cake": require("../../../../public/art/stickers/sticker-pineapple-cake.webp"),
  "bubble-tea": require("../../../../public/art/stickers/sticker-bubble-tea.webp"),
  "sky-lantern": require("../../../../public/art/stickers/sticker-sky-lantern.webp"),
  "taipei-101": require("../../../../public/art/stickers/sticker-taipei-101.webp"),
  "egg-waffle": require("../../../../public/art/stickers/sticker-egg-waffle.webp"),
  "milk-tea": require("../../../../public/art/stickers/sticker-milk-tea.webp"),
  "har-gow": require("../../../../public/art/stickers/sticker-har-gow.webp"),
  "bolo-bun": require("../../../../public/art/stickers/sticker-bolo-bun.webp"),
  "harbour-ferry": require("../../../../public/art/stickers/sticker-harbour-ferry.webp"),
  "tram": require("../../../../public/art/stickers/sticker-tram.webp"),
  "almond-cookie": require("../../../../public/art/stickers/sticker-almond-cookie.webp"),
  "pork-chop-bun": require("../../../../public/art/stickers/sticker-pork-chop-bun.webp"),
  "rooster": require("../../../../public/art/stickers/sticker-rooster.webp"),
  "egg-tart": require("../../../../public/art/stickers/sticker-egg-tart.webp"),
  "pedicab": require("../../../../public/art/stickers/sticker-pedicab.webp"),
  "st-pauls": require("../../../../public/art/stickers/sticker-st-pauls.webp"),
  "kaya-toast": require("../../../../public/art/stickers/sticker-kaya-toast.webp"),
  "ice-kacang": require("../../../../public/art/stickers/sticker-ice-kacang.webp"),
  "chilli-crab": require("../../../../public/art/stickers/sticker-chilli-crab.webp"),
  "durian": require("../../../../public/art/stickers/sticker-durian.webp"),
  "orchid": require("../../../../public/art/stickers/sticker-orchid.webp"),
  "merlion": require("../../../../public/art/stickers/sticker-merlion.webp"),
  // The 24 added in #290 / #293 (Roy approved the art 2026-12-11).
  "lu-rou-fan": require("../../../../public/art/stickers/sticker-lu-rou-fan.webp"),
  "mango-ice": require("../../../../public/art/stickers/sticker-mango-ice.webp"),
  "fish-balls": require("../../../../public/art/stickers/sticker-fish-balls.webp"),
  "minibus": require("../../../../public/art/stickers/sticker-minibus.webp"),
  "serradura": require("../../../../public/art/stickers/sticker-serradura.webp"),
  "azulejo": require("../../../../public/art/stickers/sticker-azulejo.webp"),
  "chicken-rice": require("../../../../public/art/stickers/sticker-chicken-rice.webp"),
  "kopi": require("../../../../public/art/stickers/sticker-kopi.webp"),
  "phrase-add-oil": require("../../../../public/art/stickers/sticker-phrase-add-oil.webp"),
  "phrase-can-lah": require("../../../../public/art/stickers/sticker-phrase-can-lah.webp"),
  "phrase-chope": require("../../../../public/art/stickers/sticker-phrase-chope.webp"),
  "phrase-do-ze": require("../../../../public/art/stickers/sticker-phrase-do-ze.webp"),
  "phrase-hou-zeng": require("../../../../public/art/stickers/sticker-phrase-hou-zeng.webp"),
  "phrase-koo-tsui": require("../../../../public/art/stickers/sticker-phrase-koo-tsui.webp"),
  "phrase-m-goi": require("../../../../public/art/stickers/sticker-phrase-m-goi.webp"),
  "phrase-obrigado": require("../../../../public/art/stickers/sticker-phrase-obrigado.webp"),
  "phrase-saudade": require("../../../../public/art/stickers/sticker-phrase-saudade.webp"),
  "phrase-shiok": require("../../../../public/art/stickers/sticker-phrase-shiok.webp"),
  "phrase-terima-kasih": require("../../../../public/art/stickers/sticker-phrase-terima-kasih.webp"),
  "phrase-to-sia": require("../../../../public/art/stickers/sticker-phrase-to-sia.webp"),
  "phrase-tsiah-pa-bue": require("../../../../public/art/stickers/sticker-phrase-tsiah-pa-bue.webp"),
  "phrase-yum-cha": require("../../../../public/art/stickers/sticker-phrase-yum-cha.webp"),
  "phrase-zan": require("../../../../public/art/stickers/sticker-phrase-zan.webp"),
  "phrase-zou-san": require("../../../../public/art/stickers/sticker-phrase-zou-san.webp"),
};
export const stickerSource = (artKey: string): ImageSourcePropType | null =>
  STICKER_ART[artKey] ?? (vesselParts as Record<string, { assembled?: ImageSourcePropType } | undefined>)[artKey]?.assembled ?? null;

export const COIN = require("../../../../public/art/coins/coin-gold.webp");
export const BURST = require("../../../../public/art/fx/fx-light-burst.webp");
export const PAPER = require("../../../../public/art/textures/paper-letter.webp");
export const GEM = require("../../../../public/art/game/waypost-gem-blue.webp");

/** The pack foils (Codex, #278 3dfa01a): reusable blank pouches in four colours, each a body and a top strip on one
 *  1024 canvas. A foil's colour marks a series of stickers, not a city (Roy, 2026-12-11). Boxes are measured in the
 *  art manifest's pack entries, as fractions of the canvas. */
export type Foil = "mint" | "rose" | "honey" | "lilac";
const f = (n: number) => n / 1024;
const foil = (body: ImageSourcePropType, strip: ImageSourcePropType, t: number[], w: number[], b: number[], l: number[], sp: number[]) => ({
  body, strip,
  title: { x: f(t[0]), y: f(t[1]), w: f(t[2]), h: f(t[3]) }, window: { x: f(w[0]), y: f(w[1]), r: f(w[2]) },
  badge: { x: f(b[0]), y: f(b[1]), r: f(b[2]) }, label: { x: f(l[0]), y: f(l[1]), w: f(l[2]), h: f(l[3]) },
  bodyPivot: { x: .5, y: f(657) }, stripPivot: { x: f(sp[0]), y: f(sp[1]) },
});
export const PACKS: Record<Foil, ReturnType<typeof foil>> = {
  mint: foil(require("../../../../public/art/stickers/pack-taipei-body.webp"), require("../../../../public/art/stickers/pack-taipei-strip.webp"),
    [371, 270, 282, 41], [512, 528, 145], [617, 649, 51], [383, 730, 250, 58], [251, 208]),
  rose: foil(require("../../../../public/art/stickers/pack-hongkong-body.webp"), require("../../../../public/art/stickers/pack-hongkong-strip.webp"),
    [383, 269, 256, 38], [508, 526, 139], [611, 644, 46], [395, 736, 229, 37], [249, 218]),
  honey: foil(require("../../../../public/art/stickers/pack-macau-body.webp"), require("../../../../public/art/stickers/pack-macau-strip.webp"),
    [389, 268, 242, 38], [506, 526, 132], [605, 646, 43], [403, 735, 215, 39], [249, 215]),
  lilac: foil(require("../../../../public/art/stickers/pack-singapore-body.webp"), require("../../../../public/art/stickers/pack-singapore-strip.webp"),
    [387, 270, 239, 38], [504, 526, 134], [601, 647, 43], [398, 738, 214, 38], [249, 218]),
};

/** Where the app writes a phrase sticker's words: the blank cream bubble, measured on each drawing (fractions). */
export const BUBBLE: Record<string, { x: number; y: number; w: number; h: number }> = {
  "phrase-add-oil": { x: 0.32, y: 0.129, w: 0.562, h: 0.34 },
  "phrase-can-lah": { x: 0.293, y: 0.129, w: 0.586, h: 0.34 },
  "phrase-chope": { x: 0.332, y: 0.117, w: 0.547, h: 0.316 },
  "phrase-do-ze": { x: 0.301, y: 0.129, w: 0.578, h: 0.34 },
  "phrase-hou-zeng": { x: 0.305, y: 0.129, w: 0.574, h: 0.344 },
  "phrase-koo-tsui": { x: 0.336, y: 0.141, w: 0.539, h: 0.336 },
  "phrase-m-goi": { x: 0.316, y: 0.129, w: 0.566, h: 0.34 },
  "phrase-obrigado": { x: 0.273, y: 0.113, w: 0.594, h: 0.348 },
  "phrase-saudade": { x: 0.281, y: 0.117, w: 0.598, h: 0.355 },
  "phrase-shiok": { x: 0.289, y: 0.129, w: 0.59, h: 0.344 },
  "phrase-terima-kasih": { x: 0.285, y: 0.109, w: 0.582, h: 0.348 },
  "phrase-to-sia": { x: 0.301, y: 0.117, w: 0.578, h: 0.375 },
  "phrase-tsiah-pa-bue": { x: 0.305, y: 0.129, w: 0.574, h: 0.344 },
  "phrase-yum-cha": { x: 0.293, y: 0.117, w: 0.586, h: 0.348 },
  "phrase-zan": { x: 0.285, y: 0.113, w: 0.594, h: 0.348 },
  "phrase-zou-san": { x: 0.301, y: 0.109, w: 0.578, h: 0.344 },
};
/** The words in each bubble, exactly as approved in docs/review/sticker-phrases.md (#293); the same in both languages. */
export const PHRASE: Record<string, string> = {
  "phrase-zan": "讚！", "phrase-to-sia": "多謝", "phrase-tsiah-pa-bue": "食飽未？", "phrase-koo-tsui": "古錐",
  "phrase-add-oil": "加油！", "phrase-m-goi": "唔該", "phrase-do-ze": "多謝", "phrase-yum-cha": "飲茶",
  "phrase-obrigado": "Obrigado!", "phrase-zou-san": "早晨", "phrase-hou-zeng": "好正！", "phrase-saudade": "Saudade",
  "phrase-can-lah": "Can lah!", "phrase-shiok": "Shiok!", "phrase-terima-kasih": "Terima kasih", "phrase-chope": "Chope!",
};

/** Codex's opening keyframes (fractions of the canvas, degrees): shake and strip over 450 ms,
 *  then the body opens (300 ms) and falls away (1150 ms). Rows are [at, …values]. */
export const PACK_KF = {
  shake: [[0, 0], [.09, -3], [.18, 3], [.26, -1.6], [.34, 0], [1, 0]] as number[][],
  strip: [[0, 0, 0, 0, 1], [.26, 0, 0, 0, 1], [.48, .015, -.022, -8, 1], [.66, .045, -.11, -18, 1], [.85, .16, -.24, -40, .68], [1, .28, -.35, -64, 0]] as number[][],
  open: [[0, 0], [.68, .047], [1, .031]] as number[][],
  release: [[0, .031, 1], [.55, .031, 1], [.76, .1, .75], [1, .34, 0]] as number[][],
};
/** One column of a keyframe table as an Animated interpolation range. */
export const kf = (rows: number[][], col: number) => ({ inputRange: rows.map((r) => r[0]), outputRange: rows.map((r) => r[col]) });

/** The rarity box colours around stickers (Shop odds, opening, tray, My stickers). */
export const BOX: Record<Colour, { bg: string; line: string }> = {
  grey: { bg: "#E9EDF1", line: "#8896A7" }, blue: { bg: "#E5EFF9", line: "#5684AA" },
  yellow: { bg: "#FBF2D5", line: "#B59736" }, orange: { bg: "#FCEBDD", line: "#C27030" },
};
export const RAINBOW = ["#f4a6cb", "#f9c99c", "#f3e486", "#a8e6c3", "#92ccf2", "#bba7f0"];
/** Orange sparkles: [left %, top %, delay s, size px at a 112 px sticker]. */
export const SPARKS: [number, number, number, number][] = [[2, 14, 0, 16], [86, 4, .5, 12], [94, 62, 1, 15], [6, 78, 1.4, 11], [60, 96, .8, 10]];
export const SPARK_PATH = "M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0Z";
