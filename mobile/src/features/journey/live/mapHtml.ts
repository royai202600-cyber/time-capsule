// The live map page, shared by web (iframe srcdoc) and phones (react-native-webview, works in Expo Go).
// MapLibre GL + Protomaps vector tiles in the app's palette; falls back to tinted OSM raster tiles
// when no PMTiles URL is configured (development only).
import { CITY_CSS, cityJs } from "../../city/cityLayers";
import { C } from "../../../theme";
import { BUILDER_JS, BUILDER_LAYERS, S2_GEOMETRY } from "./builderScript";
import { REPLAY_CSS, REPLAY_JS } from "./replayScript";
import { MONUMENT_SEED, paintMonuments, type MonumentPaint } from "./monuments";

export const MAPLIBRE = "https://unpkg.com/maplibre-gl@5.24.0/dist";
export const PMTILES = "https://unpkg.com/pmtiles@4.5.0/dist/pmtiles.js";

// Toy-scale city: buildings at a third of their height, never above 40 m, so they never wall off the game.
const TOY_SCALE = 0.35;
const TOY_MAX_M = 40;

// Landmarks drawn in blues at their real spot (docs/sop/landmark-monument.md). Since map builder R2 they are data
// (monuments.ts): the page starts with the three built-in monuments and the app sends each Landmark's own in the state.
const SEED = paintMonuments(Object.entries(MONUMENT_SEED).map(([id, m]) => ({ id, ...m })));
/** The map style's matches for the repainted tile buildings: [ids, value, …, fallback]. */
const tileMatch = (paint: MonumentPaint, i: 0 | 1, fallback: unknown): unknown => {
  const ids = Object.keys(paint.tiles);
  return ids.length ? ["match", ["id"], ...ids.flatMap((id) => [Number(id), paint.tiles[id][i]]), fallback] : fallback;
};
const SEED_IDS = Object.keys(SEED.tiles).map(Number);
export const mapPalette = {
  water: "#BCD3E6", waterLine: "#9DBBD6", land: "#F3EFE6", park: "#DCE6CF", sand: "#EFE3C6",
  building: "#E6E0D3", buildingTop: "#EEE9DE", road: "#FFFFFF", roadCase: "#D5DDE7", major: "#F1E2BF", label: C.blue, halo: "#F6F8FB",
};

/** One of a few values, always the same one for the same building. */
const each = (values: unknown[]) => ["match", ["%", ["to-number", ["id"], 0], values.length], ...values.slice(1).flatMap((v, i) => [i + 1, v]), values[0]];
// Most buildings in the tiles have no height. Those stand 3 to 6 floors high, so a street's roofs aren't one flat sheet.
const REAL_H = ["coalesce", ["get", "height"], each([13, 10, 16, 12, 19, 14, 9])];
const BUILDING_H = ["min", ["*", REAL_H, TOY_SCALE], TOY_MAX_M];
// Tile, plaster, brick and concrete side by side, and glass for the towers: quiet enough for the pins to stand out.
const BUILDING_COLOR = ["case", [">=", REAL_H, 70], each(["#C3D3DF", "#CBD8DC", "#B9CBDA"]), each(["#EDE4D3", "#E2DED6", "#E9D8C8", "#DADDD8", "#F0E8DC", "#DFCFC2", "#D9DFE3"])];
function vectorStyle(pmtiles: string, builder = false) {
  return {
    version: 8,
    glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
    // Low sun from behind the camera's left shoulder: walls keep their colour and still turn a corner.
    light: { anchor: "viewport", position: [1.15, 210, 35], intensity: .28 },
    sources: { base: { type: "vector", url: `pmtiles://${pmtiles}`, attribution: "© OpenStreetMap · Protomaps" } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": mapPalette.water } },
      { id: "earth", type: "fill", source: "base", "source-layer": "earth", paint: { "fill-color": mapPalette.land } },
      { id: "parks", type: "fill", source: "base", "source-layer": "landuse", filter: ["in", ["get", "kind"], ["literal", ["park", "garden", "grass", "wood", "forest", "recreation_ground", "nature_reserve", "playground", "cemetery"]]], paint: { "fill-color": mapPalette.park } },
      { id: "beach", type: "fill", source: "base", "source-layer": "landuse", filter: ["in", ["get", "kind"], ["literal", ["beach", "sand"]]], paint: { "fill-color": mapPalette.sand } },
      { id: "water", type: "fill", source: "base", "source-layer": "water", paint: { "fill-color": mapPalette.water } },
      { id: "waterline", type: "line", source: "base", "source-layer": "water", paint: { "line-color": mapPalette.waterLine, "line-width": 1.2 } },
      { id: "road-case", type: "line", source: "base", "source-layer": "roads", filter: ["in", ["get", "kind"], ["literal", ["highway", "major_road", "minor_road"]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": mapPalette.roadCase, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 2, 17, 12, 19, 22] } },
      { id: "roads", type: "line", source: "base", "source-layer": "roads", filter: ["in", ["get", "kind"], ["literal", ["highway", "major_road", "minor_road", "path"]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["match", ["get", "kind"], ["highway", "major_road"], mapPalette.major, mapPalette.road], "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1, 17, ["match", ["get", "kind"], "path", 2, 9], 19, ["match", ["get", "kind"], "path", 4, 18]] } },
      { id: "buildings", type: "fill-extrusion", source: "base", "source-layer": "buildings", minzoom: 15, filter: ["!", ["in", ["id"], ["literal", SEED_IDS]]], paint: { "fill-extrusion-color": BUILDING_COLOR, "fill-extrusion-height": BUILDING_H, "fill-extrusion-opacity": .94 } },
      // Landmark buildings from the tiles, repainted in the monument blue.
      { id: "monument-tiles", type: "fill-extrusion", source: "base", "source-layer": "buildings", minzoom: 15, filter: ["in", ["id"], ["literal", SEED_IDS]], paint: { "fill-extrusion-base": ["*", ["coalesce", ["get", "min_height"], 0], tileMatch(SEED, 0, 0)], "fill-extrusion-height": ["*", ["coalesce", ["get", "height"], 9], tileMatch(SEED, 0, 0)], "fill-extrusion-color": tileMatch(SEED, 1, C.blue), "fill-extrusion-opacity": 1, "fill-extrusion-vertical-gradient": true } },
      ...(builder ? BUILDER_LAYERS : [{ id: "streets", type: "symbol", source: "base", "source-layer": "roads", minzoom: 16, filter: ["in", ["get", "kind"], ["literal", ["major_road", "minor_road"]]],
        layout: { "symbol-placement": "line", "symbol-spacing": 320, "text-field": ["coalesce", ["get", "name:zh-Hant"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-letter-spacing": .1 }, paint: { "text-color": C.muted, "text-halo-color": "#FFFFFF", "text-halo-width": 1.6 } }]),
      { id: "places", type: "symbol", source: "base", "source-layer": "places", filter: ["in", ["get", "kind"], ["literal", ["neighbourhood", "locality", "macrohood"]]], layout: { "text-field": ["coalesce", ["get", "name:zh-Hant"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-letter-spacing": .08 }, paint: { "text-color": mapPalette.label, "text-halo-color": mapPalette.halo, "text-halo-width": 1.6 } },
    ],
  };
}

function rasterStyle() {
  return {
    version: 8,
    sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: "© OpenStreetMap" } },
    layers: [{ id: "osm", type: "raster", source: "osm", paint: { "raster-saturation": -.8, "raster-contrast": -.3, "raster-brightness-min": .28, "raster-hue-rotate": -6 } }],
  };
}

/** follow: false keeps the camera where it starts instead of following the player (the quest editor).
 * builder: the admin map builder's border, grid and map names (builderScript.ts). */
export function mapHtml({ pmtiles, center, follow = true, cityWave = false, city = false, builder = false, reportBounds = false }: { pmtiles: string | null; center: { lat: number; lng: number }; follow?: boolean; cityWave?: boolean; /** Can wear a player's city (cityLayers.ts) when the state brings one. */ city?: boolean; builder?: boolean; reportBounds?: boolean }) {
  const style = pmtiles ? vectorStyle(pmtiles, builder) : rasterStyle();
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css">
<script src="${MAPLIBRE}/maplibre-gl.js"></script>${pmtiles ? `<script src="${PMTILES}"></script>` : ""}${builder ? `<script src="${S2_GEOMETRY}"></script>` : ""}
<style>
html,body,#map{margin:0;height:100%;width:100%;background:${C.paper};overflow:hidden;-webkit-tap-highlight-color:transparent;font-family:-apple-system,"Noto Sans TC",sans-serif}
.maplibregl-ctrl-attrib{font-size:9px;background:rgba(246,248,251,.7)!important}
/* The player always looks the same and stands above every pin, even a selected one (taps still pass through to it). */
.you{position:absolute;width:52px;height:52px;z-index:25!important}
.you .pulse{position:absolute;left:-14px;top:-14px;width:80px;height:80px;border-radius:50%;background:${C.lightBlue}33;animation:pulse 2.6s ease-out infinite}
.you .cone{position:absolute;left:6px;top:-30px;width:40px;height:40px;background:conic-gradient(from -25deg at 50% 100%,${C.lightBlue}88 0deg,transparent 50deg);border-radius:50% 50% 0 0;transform-origin:50% 100%}
.face{position:absolute;inset:0;border-radius:50%;overflow:hidden;border:3px solid #fff;box-shadow:0 3px 10px rgba(22,38,63,.3);background:${C.cream}}
.face img{position:absolute;width:119.07%;height:119.07%;left:-8.72%;top:-11.16%}
@keyframes pulse{0%{transform:scale(.55);opacity:.9}100%{transform:scale(1.25);opacity:0}}
/* MapLibre owns the anchor transform: never animate or scale this element. */
.pin{position:absolute;width:80px;height:96px;cursor:pointer;transition:opacity .25s}
.pin-body{position:absolute;inset:0;transform-origin:50% 100%}
/* Pins shrink with the map when you zoom out (--z, set from the zoom), like the buildings; only you and the
   Keeper keep their size. Taps only land on what you can see, so a smaller pin has a smaller tap area.
   A tapped stack fans out with --fx/--fy, kept separate from the scale so both can change smoothly. */
.pin{pointer-events:none}.pin-body>*{pointer-events:auto}.pin .disc{pointer-events:none}
.pin-body{scale:var(--z,1);translate:var(--fx,0) var(--fy,0);transition:translate .22s ease-out,opacity .25s}
/* Quest pins shrink but never fade, so players can plan their route across the whole hunt. */
.pin.keeper .pin-body{scale:1}
/* Quest pins are as big as a Corrupted Capsule and shrink half as fast, to at least 70%, so the route stays readable. */
.pin.quest .pin-body{scale:var(--zq,1)}
.pin.fanned{z-index:30!important}
#map.tiny .pin:not(.keeper,.quest) .pin-body{opacity:0}#map.tiny .pin:not(.keeper,.quest) .pin-body>*{pointer-events:none}
.fan-dot{width:8px;height:8px;border-radius:50%;background:${C.ink};border:2px solid #fff;box-shadow:0 1px 3px rgba(22,38,63,.3);pointer-events:none}
.pin .disc{position:absolute;left:18px;bottom:0;width:44px;height:12px;border-radius:50%;background:radial-gradient(${C.ink}40,transparent 70%)}
.pin .v{position:absolute;left:0;bottom:2px;width:80px;height:80px;object-fit:contain;animation:bob 3.6s ease-in-out infinite}
.pin .who{position:absolute;right:2px;top:4px;width:28px;height:28px}
.pin .who .face{border-width:2px}
.pin .tag{position:absolute;left:50%;bottom:-20px;transform:translateX(-50%);white-space:nowrap;font-size:10px;letter-spacing:.04em;padding:2px 7px;border-radius:9px;background:rgba(255,255,255,.92);color:${C.blue};box-shadow:0 1px 4px rgba(22,38,63,.15)}
.pin.near .tag{background:${C.brass};color:#fff}
.pin.place .tag{background:${C.ink};color:${C.brass}}
/* Private capsules: the sender's picture wears a plum ring and a padlock badge; public ones never do. */
.pin.private .who .face{border-color:${C.plum}}
.pin .who .lock{position:absolute;left:-6px;bottom:-6px;width:17px;height:17px;border-radius:50%;background:${C.plum};border:1.5px solid #fff;box-shadow:0 1px 3px rgba(22,38,63,.4);display:flex;align-items:center;justify-content:center}
.pin .who .lock svg{width:10px;height:10px}
.pin .tag.timer{bottom:-16px;display:flex;align-items:center;gap:3px;font-size:10px;padding:1px 6px}
.pin.opened .pin-body{opacity:.6}
.you .me i{position:absolute;inset:0;background-size:contain;background-position:center;background-repeat:no-repeat}
/* The drawn walk (four frames in a row) replaces the standing picture while the figure moves. It stays loaded, only hidden. */
.you .me i.gait{background-size:400% 100%;background-position:0 0;opacity:0}
.you.walking .me.drawn i.gait,.you.hopping .me.drawn i.gait{opacity:1;animation:gait calc(400ms/var(--k,1)) steps(4) infinite}
.you.walking .me.drawn i.stand,.you.hopping .me.drawn i.stand{opacity:0}
@keyframes gait{to{background-position:133.333% 0}}
.you.walking .me:not(.drawn){animation:stride .36s ease-in-out infinite}
@keyframes stride{0%,100%{translate:0 0}50%{translate:0 -3px}}
/* The player never blocks a tap on what is behind them (only their "this is you" label is tappable). */
.you,.you *{pointer-events:none}.you .label{pointer-events:auto}
.pin.far{opacity:.75}
.pin.far .pin-body{transform:scale(.72)}
.pin.publicCapsule.far .pin-body,.pin.publicCapsule.sel .pin-body{transform:none}
.pin.sel{z-index:10}
.pin.sel .pin-body{transform:scale(1.18)}
.pin.sel .v{filter:drop-shadow(0 0 8px ${C.brass})}
.pin.sealed .v{filter:grayscale(.2)}
.pin .cracks{pointer-events:none}
.pin.corrupted .v:not(.cracks){filter:saturate(.55) brightness(.84)}
.pin.corrupted.done .pin-body{opacity:.4}
/* F5 elites: the dungeon's colours (blue 1, yellow 2), a glow hugging the vessel that breathes over 3 s each way. */
.pin.corrupted.elite1 .v:not(.cracks){--g:#57B5F6;animation:bob 3.6s ease-in-out infinite,eliteGlow 6s ease-in-out infinite}
.pin.corrupted.elite2 .v:not(.cracks){--g:#FFD65C;animation:bob 3.6s ease-in-out infinite,eliteGlow 6s ease-in-out infinite}
.pin.corrupted.elite1 .disc{background:radial-gradient(#57B5F6AA,transparent 70%)}
.pin.corrupted.elite2 .disc{background:radial-gradient(#FFD65CAA,transparent 70%)}
@keyframes eliteGlow{0%,100%{filter:saturate(.55) brightness(.84) drop-shadow(0 0 4px var(--g)) drop-shadow(0 0 2px var(--g))}50%{filter:saturate(.55) brightness(.84) drop-shadow(0 0 9px var(--g)) drop-shadow(0 0 4px var(--g))}}
@media (prefers-reduced-motion: reduce){.pin.corrupted.elite1 .v:not(.cracks),.pin.corrupted.elite2 .v:not(.cracks){animation:none;filter:saturate(.55) brightness(.84) drop-shadow(0 0 6px var(--g)) drop-shadow(0 0 3px var(--g))}}
.pin.waypost{width:40px;height:50px}
.pin.waypost .disc{left:6px;width:28px;height:8px}
.pin.waypost .post{position:absolute;left:7px;bottom:9px;width:26px;height:41px;background-size:122px;background-position:center;background-repeat:no-repeat;animation:bob 3.6s ease-in-out infinite}
/* Ready to spin: the blue gem art. Spun: the purple one (the app swaps the file). */
.pin.waypost.near:not(.done) .post{filter:drop-shadow(0 0 6px ${C.lightBlue}) brightness(1.08)}
.pin.waypost.near:not(.done) .disc{background:radial-gradient(${C.lightBlue}AA,transparent 70%)}
/* Admin only: a hidden Waypost, and a Corrupted Capsule spawn spot (a small plum dot; faded when hidden). */
.pin.waypost.locked .post{opacity:.35;filter:grayscale(.85);animation:none}
.pin.spot{width:16px;height:16px}
.pin.spot .dot{position:absolute;left:3px;top:3px;width:10px;height:10px;border-radius:50%;background:${C.plum};box-shadow:0 0 0 2px #fff,0 1px 3px rgba(22,38,63,.35)}
.pin.spot.locked .dot{background:#fff;box-shadow:0 0 0 2px ${C.plum}66}
.pin.spot.sel .dot{box-shadow:0 0 0 3px ${C.brass}}
/* Admin only (Roy, 2026-11-23): a place the admin can edit shows a green ring on hover and while selected, so
   it's obvious what will move; green is also the free-cell colour. */
.pin.edit{cursor:pointer}.pin.edit.sel{cursor:grab}
/* Shared by every editable place with a ground disc (Wayposts, Landmarks and whatever comes next): solid green ring
   on hover and while selected, dashed while unsaved or being dragged. Each kind only sets where its disc sits. */
.pin.edit.sel .disc{background:none;border:2.5px solid #3E8E5A}
@media (hover:hover){.pin.edit:hover .disc{background:none;border:2.5px solid #3E8E5A}}
/* Hovering a Landmark's model counts as hovering the Landmark (the page sets .hover; the model isn't part of the pin). */
.pin.edit.hover .disc{background:none;border:2.5px solid #3E8E5A}
.pin.draft .disc,.pin.edit.draft .disc,.pin.edit.dragging .disc{background:none;border:2px dashed #3E8E5A}
/* A Landmark's disc is on the ground at its point, under the monument, even though its seal floats on top. */
.pin.landmark .disc{left:calc(50% - var(--rw,20px));width:calc(var(--rw,20px)*2);height:calc(var(--rh,7px)*2);bottom:calc(3px - var(--rh,7px));background:none;transform:translate(var(--gx,0px),var(--gy,0px))}
/* A Landmark is one thing, its model with the seal on top (like the Keeper): its ring sits outside the seal's scaled body
   and is sized to the model's footprint on the ground (--rw/--rh, set by ringSize). */
.pin.ghost>.disc{opacity:.3}.pin.landmark.ghost>.disc{border:2.5px solid #3E8E5A}
.pin.waypost.edit.sel .disc{background:none;border:2.5px solid #3E8E5A;left:0;width:40px;height:14px;bottom:-4px}
.pin.spot.edit.sel .dot{box-shadow:0 0 0 2px #fff,0 0 0 4.5px #3E8E5A}
@media (hover:hover){
.pin.waypost.edit:hover .disc{background:none;border:2.5px solid #3E8E5A;left:0;width:40px;height:14px;bottom:-4px}
.pin.spot.edit:hover .dot{box-shadow:0 0 0 2px #fff,0 0 0 4.5px #3E8E5A}
}
/* A place being added or moved but not saved yet is see-through with a dashed green ring and a tag, and a
   moving place leaves a faint ghost where it is now. The dashed ring shows while dragging too, not only after the drop. */
.pin.draft .post{opacity:.55;animation:none}
.pin.waypost.draft .disc,.pin.waypost.edit.draft .disc,.pin.waypost.edit.dragging .disc{background:none;border:2px dashed #3E8E5A;left:0;width:36px;height:12px;bottom:-3px}
.pin.spot.draft .dot,.pin.spot.edit.draft .dot,.pin.spot.edit.dragging .dot{background:${C.plum}99;box-shadow:none;outline:2px dashed #3E8E5A;outline-offset:3px}
.pin.draft .tag{bottom:-24px;background:#fff;color:${C.plum};border:1px dashed ${C.plum};box-shadow:none}
.pin.spot.draft .tag{bottom:-26px}
.pin.ghost .pin-body{opacity:.3}.pin.ghost .pin-body>*{pointer-events:none}
/* The Letter Keeper: a person, with a brass wax seal over his head (! or ✓). */
.pin.keeper{width:56px;height:100px;z-index:6}
.pin.keeper .disc{left:10px;width:36px;height:10px}
.pin.keeper .fig{position:absolute;left:4px;bottom:6px;width:48px;height:48px}
.pin.keeper .fig .face{border-color:${C.brass}}
.pin.keeper .fig.full{left:-14px;bottom:-8px;width:84px;height:84px;background-size:contain;background-position:center;background-repeat:no-repeat;filter:drop-shadow(0 2px 3px rgba(22,38,63,.25))}
.pin.keeper .seal{position:absolute;left:14px;top:0;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#E2C58A,${C.brass} 60%,#A9843F);box-shadow:0 2px 6px rgba(22,38,63,.35),inset 0 0 0 2px #E8D3A3;color:#fff;font:700 17px/28px Georgia,serif;text-align:center;animation:float 2.2s ease-in-out infinite}
/* With full-body art the seal sits above his head. */
.pin.keeper .fig.full+.seal{top:4px}
@keyframes labelIn{from{opacity:0;transform:translate(-50%,6px)}to{opacity:1;transform:translateX(-50%)}}
@keyframes float{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-4px) scale(1.06)}}
.you .me{position:absolute;left:-17px;top:-49px;width:86px;height:86px;filter:drop-shadow(0 2px 3px rgba(22,38,63,.25));transition:transform .25s}
.you .me.left{transform:scaleX(-1)}
.you.fig .label{bottom:96px}
.you .label{animation:labelIn .3s ease-out;position:absolute;left:50%;bottom:66px;transform:translateX(-50%);white-space:nowrap;font-size:12px;font-weight:600;letter-spacing:.04em;padding:5px 10px;border-radius:12px;background:${C.ink};color:${C.brass};box-shadow:0 2px 8px rgba(22,38,63,.3);cursor:pointer}
.replaying .you:not(.runner){display:none}
.you.runner .label{animation:none;background:var(--c);color:#fff}.you.runner .label:after{border-top-color:var(--c)}
.you .label:after{content:"";position:absolute;left:50%;top:100%;margin-left:-5px;border:5px solid transparent;border-top-color:${C.ink}}
/* Landmark: a floating seal badge with a four-point star, the same for every Landmark (on top of its monument when it has one), never a gem. Plum once beaten. */
.pin.landmark{width:40px;height:44px;--lm:${C.lightBlue};--lm-hi:#C3DAF5;--lm-lo:${C.blue}}
.pin.landmark.done{--lm:${C.plum};--lm-hi:#B98494;--lm-lo:#4A1C2A}
.pin.landmark .badge{position:absolute;left:6px;bottom:8px;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 35% 30%,var(--lm-hi),var(--lm) 62%,var(--lm-lo));box-shadow:0 2px 6px rgba(22,38,63,.35),inset 0 0 0 2px var(--lm-hi);display:flex;align-items:center;justify-content:center;animation:bob 3.6s ease-in-out infinite}
.pin.landmark .badge svg{width:16px;height:16px}
.pin.landmark.top{height:30px;width:28px}
.pin.landmark.top .badge{bottom:1px;left:0}
/* Private-hunt quest (docs/design/city-orienteering.md): its picture fills a brass teardrop pointing at the spot,
   with its points below. Done: purple, like a Waypost after its spin, with a tick badge. Locked by an in-order route: faded. */
.pin.quest{width:76px;height:100px;--mp:${C.brass};--mp-hi:#E2C58A;--mp-lo:#A9843F;--mg:#fff}
.pin.quest.blue{--mp:${C.blue};--mp-hi:#7FA6CC;--mp-lo:#1E3F63}
.pin.quest.blue .tag{background:${C.blue}}.pin.quest.blue .disc{background:radial-gradient(${C.blue}66,transparent 70%)}
.pin.quest.done{--mp:${C.plum};--mp-hi:#B98494;--mp-lo:#4A1C2A;--mg:#fff}
.pin.quest .disc{left:20px;width:36px;height:10px;background:radial-gradient(${C.brass}66,transparent 70%)}
.pin.quest .photo{position:absolute;left:5px;bottom:8px;width:66px;height:85px;animation:bob 3.6s ease-in-out infinite;filter:drop-shadow(0 3px 4px rgba(22,38,63,.32))}
.pin.quest .drop{position:absolute;left:0;top:3px;width:66px;height:66px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,var(--mp-hi),var(--mp) 55%,var(--mp-lo))}
.pin.quest .ph{position:absolute;inset:4px;border-radius:50%;border:2.5px solid #fff;transform:rotate(45deg);background:${C.cream} center/cover no-repeat}
.pin.quest .badge{position:absolute;right:-6px;top:-4px;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 35% 30%,var(--mp-hi),var(--mp) 62%,var(--mp-lo));box-shadow:0 1px 3px rgba(22,38,63,.35),inset 0 0 0 1.5px var(--mp-hi)}
.pin.quest .badge svg{position:absolute;left:0;top:0;width:24px;height:24px}
/* The approved faceted frame (HL-A1): the quest-type picture shows through its round window; tip on the spot. */
.pin.quest .win{position:absolute;left:9.6px;top:8.1px;width:46px;height:46px;border-radius:50%;background:${C.cream} center/cover no-repeat}
.pin.quest .fr{position:absolute;left:-16.5px;top:-7.6px;width:99px;height:99px;pointer-events:none}
.pin.quest.done .win{filter:saturate(.7)}
.pin.quest.locked .photo{opacity:.6}
.pin.quest.done .ph{filter:saturate(.6)}
.pin.quest.near:not(.done):not(.locked) .photo{filter:drop-shadow(0 0 7px ${C.brass})}
.pin.quest.near:not(.done):not(.locked) .disc{background:radial-gradient(${C.brass}AA,transparent 70%)}
.pin.quest .tag{bottom:-16px;font-size:11px;background:${C.brass};color:#fff}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
/* Today's Hunt: pins drop from the sky, bounce with a ripple on arrival, burst into purple when done, shake on a miss.
   --k is the speed (Speed up sets 4); transform animates on its own, apart from the fan's translate and the zoom's scale. */
.pin.dropin .pin-body{animation:dropin calc(700ms/var(--k,1)) cubic-bezier(.3,1.35,.55,1) var(--dd,0ms) both}
@keyframes dropin{0%{transform:translateY(-320px);opacity:0}40%{opacity:1}100%{transform:none;opacity:1}}
.pin.quest.arrive .photo{animation:qbounce calc(620ms/var(--k,1)) ease-out}
@keyframes qbounce{0%{transform:none}30%{transform:translateY(-16px) scale(1.06)}60%{transform:translateY(0) scale(.96,1.04)}100%{transform:none}}
.pin.quest .ring{position:absolute;left:8px;bottom:-6px;width:60px;height:20px;border-radius:50%;border:2.5px solid var(--mp);opacity:0;pointer-events:none}
.pin.quest.arrive .ring{animation:ripple calc(800ms/var(--k,1)) ease-out}
@keyframes ripple{0%{transform:scale(.3);opacity:.9}100%{transform:scale(2.2);opacity:0}}
.pin.quest.burst .photo{animation:qburst calc(650ms/var(--k,1)) cubic-bezier(.3,1.6,.5,1)}
@keyframes qburst{0%{transform:scale(1)}35%{transform:scale(1.35)}100%{transform:scale(1)}}
.pin.quest .spark{position:absolute;left:36px;top:30px;width:7px;height:7px;border-radius:50%;background:#E2C58A;opacity:0;pointer-events:none}
.pin.quest.burst .spark{animation:spark calc(700ms/var(--k,1)) ease-out}
@keyframes spark{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--sx),var(--sy)) scale(.3);opacity:0}}
.pin.quest.shake .photo{animation:qshake calc(420ms/var(--k,1)) ease-in-out}
@keyframes qshake{0%,100%{transform:none}20%{transform:translateX(-7px) rotate(-4deg)}40%{transform:translateX(6px) rotate(3deg)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
.you.hopping .me:not(.drawn){animation:hop calc(340ms/var(--k,1)) ease-in-out infinite}
@keyframes hop{0%,100%{translate:0 0}50%{translate:0 -12px}}
.step{width:7px;height:4px;border-radius:50%;background:${C.blue};opacity:.55;animation:stepfade calc(1600ms/var(--k,1)) ease-out forwards;pointer-events:none}
@keyframes stepfade{to{opacity:0}}
@media (prefers-reduced-motion: reduce){.pin.dropin .pin-body,.pin.quest .photo,.pin.quest .ring,.pin.quest .spark,.you.hopping .me,.you .me i.gait,.step{animation:none!important}}
@media (prefers-reduced-motion: reduce){.pin .v,.pin .post,.pin .badge,.pin.quest .photo,.you .pulse,.pin.keeper .seal{animation:none}}
${REPLAY_CSS}${city ? CITY_CSS : ""}</style></head><body><div id="street"></div><div id="map"></div>
<script>
const send=m=>{const s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage({__tcmap:s},'*')};
window.onerror=(e)=>send({type:'error',message:String(e)});
async function init(){
// MapLibre's CDN blob worker can silently fail inside an iframe/WebView.
// Load its classic worker explicitly before creating the map.
const workerCode=await fetch('${MAPLIBRE}/maplibre-gl-csp-worker.js').then(r=>{if(!r.ok)throw Error('map worker '+r.status);return r.text()});
maplibregl.setWorkerUrl(URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'})));
${pmtiles ? "const protocol=new pmtiles.Protocol();maplibregl.addProtocol('pmtiles',protocol.tile);" : ""}
// Mercator's 512 px world tile: the 200 m pickup circle spans 75% of a phone's width (height limits it on wide windows).
const pickupZoom=(lat,r=100)=>Math.log2(40075016.686*Math.cos(lat*Math.PI/180)*Math.min(innerWidth,innerHeight)*.75/(512*2*r));
const cameraPadding={top:80,bottom:160,left:0,right:0};
const map=new maplibregl.Map({container:'map',style:${JSON.stringify(style)},center:[${center.lng},${center.lat}],zoom:pickupZoom(${center.lat}),padding:cameraPadding,pitch:40,maxPitch:70,bearing:0,attributionControl:{compact:true},localIdeographFontFamily:'"PingFang TC","Noto Sans TC",sans-serif'});
window.__tcmapInstance=map;${builder ? BUILDER_JS : ""}
${city && pmtiles ? cityJs(JSON.stringify(BUILDING_H)) : "const CITY=null;"}
let follow=${follow},you=null,state={pins:[]},marks=new Map(),youMark=null,heading=0;
// Wayposts are floating gems, clearly not buildings and clearly not capsules.
const PADLOCK='<svg viewBox="0 0 10 10"><path d="M3 4.4V3a2 2 0 0 1 4 0v1.4" fill="none" stroke="#fff" stroke-width="1.3"/><rect x="1.8" y="4.3" width="6.4" height="4.9" rx="1" fill="#fff"/></svg>';
const HOURGLASS='<svg viewBox="0 0 10 12" width="8" height="10"><path d="M1 1h8M1 11h8M2 1c0 3 3 3.5 3 5S2 8 2 11M8 1c0 3-3 3.5-3 5s3 2 3 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
// The glyphs of a quest's kinds; on the map only the tick shows, as the badge of a finished quest.
const QUEST_GLYPH={arrive:'M-4 5V-5l8 2-8 3',spin:'M0-5.4a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 0 0 0-10.8M0-5.4V5.4M-5.4 0H5.4',puzzle:'M-2.6-2.4a2.7 2.7 0 1 1 2.8 3.1V2.4M0 4.8v.1',done:'M-4 0 -1 3 4-3',locked:'M-3.2-.6h6.4V4h-6.4ZM-2-.6v-1.8a2 2 0 0 1 4 0v1.8'};
const glyphBadge=kind=>'<svg viewBox="-12 -12 24 24"><g transform="scale(.82)"><path d="'+QUEST_GLYPH[kind]+'" fill="none" stroke="var(--mg)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
const face=src=>src?'<div class="face"><img src="'+src+'"></div>':'<div class="face"></div>';
const circle=(c,r)=>{const pts=[];for(let i=0;i<=48;i++){const a=i/48*Math.PI*2;pts.push([c.lng+r*Math.cos(a)/(111320*Math.cos(c.lat*Math.PI/180)),c.lat+r*Math.sin(a)/110540])}return{type:'Feature',geometry:{type:'Polygon',coordinates:[pts]}}};
map.on('load',()=>{
  map.addSource('monuments',{type:'geojson',data:${JSON.stringify(SEED.geo)}});
  map.addLayer({id:'monuments',type:'fill-extrusion',source:'monuments',filter:['!=',['get','ghost'],true],paint:{'fill-extrusion-base':['get','base'],'fill-extrusion-height':['get','top'],'fill-extrusion-color':['get','c'],'fill-extrusion-opacity':1,'fill-extrusion-vertical-gradient':true}});
  // Map builder: a moved Landmark leaves its model faintly at the old spot, like a moved Waypost's faint gem.
  map.addLayer({id:'monuments-ghost',type:'fill-extrusion',source:'monuments',filter:['==',['get','ghost'],true],paint:{'fill-extrusion-base':['get','base'],'fill-extrusion-height':['get','top'],'fill-extrusion-color':['get','c'],'fill-extrusion-opacity':.3}});
  if(state.monuments)paintMonuments(state.monuments);
  map.addSource('reach',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'reach-fill',type:'fill',source:'reach',paint:{'fill-color':'${C.brass}','fill-opacity':.12}});
  map.addLayer({id:'reach-line',type:'line',source:'reach',paint:{'line-color':'${C.brass}','line-width':1.5,'line-dasharray':[2,2]}});
  // A City Hunt's area in the admin hunt editor (map builder R3): a light blue circle with a dashed edge.
  map.addSource('area',{type:'geojson',data:{type:'FeatureCollection',features:state.area?[circle(state.area,state.area.radius_m)]:[]}});
  map.addLayer({id:'area-fill',type:'fill',source:'area',paint:{'fill-color':'${C.blue}','fill-opacity':.07}});
  map.addLayer({id:'area-line',type:'line',source:'area',paint:{'line-color':'${C.blue}','line-width':2,'line-dasharray':[3,2]}});
  const markData=()=>({type:'FeatureCollection',features:state.mark?[{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[state.mark.lng,state.mark.lat]}}]:[]});
  map.addSource('mark',{type:'geojson',data:markData()});
  map.addLayer({id:'mark-halo',type:'circle',source:'mark',paint:{'circle-radius':16,'circle-color':'${C.wax}','circle-opacity':.18}});
  map.addLayer({id:'mark-dot',type:'circle',source:'mark',paint:{'circle-radius':9,'circle-color':'#fff','circle-opacity':.9,'circle-stroke-color':'${C.wax}','circle-stroke-width':3.5}});
  // An ordered hunt's route: a dotted brass line from quest to quest, in the order players walk it.
  map.addSource('route',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'route',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'${C.brass}','line-width':3.5,'line-dasharray':[2,1.5]}});
  // Today's Hunt: the dotted trail the figure draws as it hops from pin to pin (blue: made by us).
  map.addSource('trail',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'trail',type:'line',source:'trail',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'${C.blue}','line-width':3.5,'line-dasharray':[1.2,1.6]}});
  // Replays: one line per runner, drawn as far as they have walked.
  map.addSource('runs',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'runs',type:'line',source:'runs',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','c'],'line-width':4,'line-opacity':.85}});
  ${builder ? "builderLayers();" : ""}loaded=true;send({type:'ready'});
  // The first streets are on screen where the map is looking (not only an empty view before it moves to the city).
  const vector=Object.values(map.getStyle().sources).some(q=>q.type==='vector');
  const drawn=setInterval(()=>{const c=map.getContainer(),x=c.clientWidth/2,y=c.clientHeight/2;
    if(map.areTilesLoaded()&&(!vector||map.queryRenderedFeatures([[x-80,y-80],[x+80,y+80]]).some(f=>f.sourceLayer))){clearInterval(drawn);send({type:'drawn'})}},150);
  render();rescale();inbox.splice(0).forEach(recv);
});
map.on('dragstart',()=>{if(follow){follow=false;send({type:'follow',follow:false})}});
// Pin size follows the zoom: full size at the pickup zoom (never bigger), half per level out, at least 40%;
// three levels out they fade away. Recomputed on every zoom.
const mapEl=document.getElementById('map');let zNow=1;
const rescale=()=>{const base=pickupZoom(you?you.lat:map.getCenter().lat,state.reach||100),d=map.getZoom()-base;
  // The quest editor's maps (reach 0) keep every pin full size, so the organizer can read each number.
  zNow=state.reach===0?1:Math.max(.4,Math.min(1,Math.pow(2,d)));mapEl.style.setProperty('--z',zNow.toFixed(3));mapEl.style.setProperty('--zq',(state.reach===0?1:Math.max(.7,Math.min(1,Math.pow(2,d/2)))).toFixed(3));mapEl.classList.toggle('tiny',!${cityWave}&&state.reach!==0&&d<-3)};
map.on('zoom',rescale);
// Overlapping pins: the first tap on a stack fans it out around its spot (pins never move on the map itself);
// tapping one then opens it. In the map builder an editable place skips the fan. Tapping the map, or panning or zooming it
// yourself, folds the fan back. The camera following your GPS doesn't: on a phone that would fold it every second.
let fan=null;
const fold=()=>{if(!fan)return;for(const id of fan.ids){const m=marks.get(id);if(m){const b=m.marker.getElement();b.style.removeProperty('--fx');b.style.removeProperty('--fy');b.classList.remove('fanned')}}fan.dot.remove();fan=null};
const isLandmark=id=>{const m=marks.get(id);return !!m&&m.marker.getElement().classList.contains('landmark')};
const screenOf=m=>{const p=map.project(m.marker.getLngLat()),o=m.marker.getOffset();return{x:p.x+o.x,y:p.y+o.y}};
// The pictures you can see (not the transparent box around them), so "overlapping" means what it looks like.
const artBox=el=>{let b=null;for(const x of el.querySelectorAll('.pin-body>*:not(.disc)')){const r=x.getBoundingClientRect();if(!r.width)continue;b=b?{l:Math.min(b.l,r.left),t:Math.min(b.t,r.top),r:Math.max(b.r,r.right),b:Math.max(b.b,r.bottom)}:{l:r.left,t:r.top,r:r.right,b:r.bottom}}return b};
const stackOf=id=>{const at=new Map();for(const [k,m] of marks){const box=artBox(m.marker.getElement());if(box)at.set(k,{p:screenOf(m),w:box.r-box.l,box})}
  const A=at.get(id);if(!A)return{out:[id],at,me:null};const ov=(a,b)=>a.l+6<b.r&&b.l+6<a.r&&a.t+6<b.b&&b.t+6<a.b;
  // The player counts too: whatever they cover joins the stack, and the ring forms around them.
  const meEl=youMark&&youMark.getElement().querySelector('.me,.face'),r0=meEl&&meEl.getBoundingClientRect();
  const me=r0&&r0.width?{l:r0.left,t:r0.top,r:r0.right,b:r0.bottom}:null,underMe=me&&ov(A.box,me);
  const out=[id];for(const [k,B] of at)if(k!==id&&!isLandmark(k)&&out.length<10&&(ov(A.box,B.box)||(underMe&&ov(me,B.box))))out.push(k);
  return{out,at,me:underMe?me:null}};
const tapPin=id=>{
  if(fan&&fan.ids.includes(id)){fold();send({type:'select',id});return}
  // Map builder (Roy, 2026-11-23): a place you can edit opens at once, even beside the Keeper or a spot; no split first.
  // A Landmark's star seal belongs to its monument (Roy, 2026-11-24), so it never fans out or joins another stack.
  const mine=marks.get(id);if(mine&&(mine.marker.getElement().classList.contains('edit')||isLandmark(id))){fold();send({type:'select',id});return}
  fold();const{out,at,me}=stackOf(id);if(out.length<2&&!me){send({type:'select',id});return}
  // Around the player's feet when they were in the way (they stay put), otherwise around the stack's middle.
  const c=me?{x:(me.l+me.r)/2,y:(me.t+me.b)/2+40*zNow}:out.reduce((s,k)=>({x:s.x+at.get(k).p.x/out.length,y:s.y+at.get(k).p.y/out.length}),{x:0,y:0});
  const w=Math.max(...out.map(k=>at.get(k).w)),n=out.length+(me?1:0),r=Math.max(w*.75+(me?Math.max(me.r-me.l,me.b-me.t)/2:0),w/2/Math.sin(Math.PI/n));
  out.forEach((k,i)=>{const a=(me?-Math.PI/4:-Math.PI/2)+i*2*Math.PI/out.length,p=at.get(k).p,b=marks.get(k).marker.getElement();
    b.style.setProperty('--fx',(c.x+r*Math.cos(a)-p.x).toFixed(1)+'px');b.style.setProperty('--fy',(c.y+r*Math.sin(a)-p.y).toFixed(1)+'px');b.classList.add('fanned')});
  const d=document.createElement('div');d.className='fan-dot';fan={ids:out,dot:new maplibregl.Marker({element:d}).setLngLat(map.unproject([c.x,c.y])).addTo(map)}};
map.on('movestart',e=>{if(e.originalEvent)fold()});
map.on('resize',()=>{if(follow&&you)map.jumpTo({center:[you.lng,you.lat],zoom:pickupZoom(you.lat,state.reach||100),padding:cameraPadding})});
// Tapping a monument building opens its Landmark; anywhere else is a plain map tap.
let TILE_OWNER=${JSON.stringify(SEED.owner)},monumentsNow=null,monGeo=${JSON.stringify(SEED.geo)};
// Map builder R2: each Landmark's monument comes in the state; the seed above shows until it does.
function paintMonuments(p){const key=JSON.stringify(p);if(key===monumentsNow||!map.getSource('monuments'))return;monumentsNow=key;
  monGeo=p.geo;monR=new Map();map.getSource('monuments').setData(p.geo);TILE_OWNER=p.owner;const ids=Object.keys(p.tiles),nums=ids.map(Number);
  const match=(i,f)=>ids.length?['match',['id'],...ids.flatMap(id=>[Number(id),p.tiles[id][i]]),f]:f;
  if(map.getLayer('buildings')){const f=['!',['in',['id'],['literal',nums]]];map.setFilter('buildings',f);if(CITY)CITY.filter(f)}
  if(map.getLayer('monument-tiles')){map.setFilter('monument-tiles',['in',['id'],['literal',nums]]);
    map.setPaintProperty('monument-tiles','fill-extrusion-base',['*',['coalesce',['get','min_height'],0],match(0,0)]);
    map.setPaintProperty('monument-tiles','fill-extrusion-height',['*',['coalesce',['get','height'],9],match(0,0)]);
    map.setPaintProperty('monument-tiles','fill-extrusion-color',match(1,'${C.blue}'))}}
// Map builder: dragging a Landmark's seal carries its model along (they are one thing, Roy 2026-11-24), and a saved
// place leaves a faint copy of itself (seal and model) where it was until the drop, when the screen takes over.
let monDrag=null,dragGhost=null;
const shiftGeo=(f,dx,dy)=>({...f,geometry:{type:'Polygon',coordinates:f.geometry.coordinates.map(r=>r.map(([x,y])=>[x+dx,y+dy]))}});
function dragStart(m,pid,ll){
  if(pid!=='draft'&&!dragGhost){const el=m.marker.getElement(),c=el.cloneNode(true);c.classList.remove('dragging','sel','edit','fanned');c.classList.add('ghost');c.style.pointerEvents='none';
    dragGhost=new maplibregl.Marker({element:c,anchor:'bottom',rotationAlignment:'viewport',pitchAlignment:'viewport'}).setLngLat(ll).setOffset(m.marker.getOffset()).addTo(map)}
  const id=m.mon;if(!id||!map.getSource('monuments'))return;
  const mine=f=>f.properties.id===id&&!f.properties.ghost,own=monGeo.features.filter(mine);if(!own.length)return;
  const hasGhost=monGeo.features.some(f=>f.properties.id===id&&f.properties.ghost);
  monDrag={from:ll,own,rest:monGeo.features.filter(f=>!mine(f)),ghost:pid==='draft'||hasGhost?[]:own.map(f=>({...f,properties:{...f.properties,ghost:true}}))};monumentsNow=null}
function dragMove(ll){if(!monDrag)return;const dx=ll.lng-monDrag.from.lng,dy=ll.lat-monDrag.from.lat;
  map.getSource('monuments').setData({type:'FeatureCollection',features:[...monDrag.rest,...monDrag.ghost,...monDrag.own.map(f=>shiftGeo(f,dx,dy))]})}
const dropGhost=()=>{if(dragGhost){dragGhost.remove();dragGhost=null}};
let grabbedAt=0;
function dragEnd(mk,pid){const ll=mk.getLngLat();mk.getElement().classList.remove('dragging');mk.getElement().dataset.dragged='1';setTimeout(()=>{delete mk.getElement().dataset.dragged},400);
  monDrag=null;setTimeout(dropGhost,600);window.__tcDragging=null;window.__tcDragEnd&&window.__tcDragEnd(pid);send({type:'drag',id:pid,lat:ll.lat,lng:ll.lng})}
// The model is the Landmark as much as its seal: pressing on the model of a Landmark you can move drags the whole thing.
function grabMonument(e){if(window.__tcPickOn||!map.getLayer('monuments')||(e.originalEvent.touches&&e.originalEvent.touches.length>1))return;
  const hit=map.queryRenderedFeatures(e.point,{layers:['monuments']})[0];if(!hit)return;
  let pid=null,mm=null;for(const [k,m] of marks)if(m.drag&&m.mon===hit.properties.id){pid=k;mm=m;break}
  if(!mm)return;e.preventDefault();
  const mk=mm.marker,from=mk.getLngLat(),off={lng:from.lng-e.lngLat.lng,lat:from.lat-e.lngLat.lat};let moved=false;
  const move=ev=>{const ll={lng:ev.lngLat.lng+off.lng,lat:ev.lngLat.lat+off.lat};
    if(!moved){moved=true;fold();dragStart(mm,pid,mm.start||from);window.__tcDragging=pid;mk.getElement().classList.add('dragging');map.getCanvas().style.cursor='grabbing'}
    mk.setLngLat([ll.lng,ll.lat]);if(mm.lift)setLift(mm);dragMove(ll);window.__tcDragMove&&window.__tcDragMove(pid,mk.getLngLat())};
  const up=()=>{map.off('mousemove',move);map.off('touchmove',move);map.off('mouseup',up);map.off('touchend',up);if(moved){grabbedAt=Date.now();map.getCanvas().style.cursor='';dragEnd(mk,pid)}};
  map.on('mousemove',move);map.on('touchmove',move);map.on('mouseup',up);map.on('touchend',up)}
map.on('mousedown',grabMonument);map.on('touchstart',grabMonument);
// Only a Landmark's model answers the pointer; its painted buildings are part of the map (Roy, 2026-11-24).
const monumentAt=p=>{if(!map.getLayer('monuments'))return null;const hit=map.queryRenderedFeatures(p,{layers:['monuments']})[0];return hit?hit.properties.id:null};
map.on('click',e=>{if(Date.now()-grabbedAt<400)return;if(window.__tcPick&&window.__tcPick(e))return;if(fan){fold();return}const id=monumentAt(e.point);if(id){send({type:'select',id:'monument-'+id});return}send({type:'tap',lat:e.lngLat.lat,lng:e.lngLat.lng})});
map.on('mousemove',e=>{if(window.__tcPickOn||window.__tcDragging)return;const id=monumentAt(e.point);let grab=false;
  for(const [,m] of marks){const on=!!id&&m.mon===id;if(on&&m.drag)grab=true;const el=m.marker.getElement();el.classList.toggle('hover',on&&el.classList.contains('edit'))}
  map.getCanvas().style.cursor=grab?'grab':id?'pointer':''});
map.getCanvas().addEventListener('mouseleave',()=>{for(const [,m] of marks)m.marker.getElement().classList.remove('hover')});
// A badge "on top" of a building: the screen offset from its ground point to the same point raised
// to the building's height, through the camera's own perspective, so it stays on the spire as the map moves.
const liftOffset=(ll,meters)=>{const t=map.transform;const mc=maplibregl.MercatorCoordinate.fromLngLat(ll);
  if(typeof t.coordinatePoint!=='function')return [0,0];const a=t.coordinatePoint(mc,0),b=t.coordinatePoint(mc,meters);return [b.x-a.x,b.y-a.y]};
// The marker sits on top; --gx/--gy move its ground disc back down to the Landmark's point.
const setLift=m=>{const o=m.lift?liftOffset(m.marker.getLngLat(),m.lift):[0,0],el=m.marker.getElement();m.marker.setOffset(o);
  el.style.setProperty('--gx',(-o[0]).toFixed(1)+'px');el.style.setProperty('--gy',(-o[1]).toFixed(1)+'px');ringSize(m)};
// How far a Landmark's model reaches from its point, in metres; cached per pin per paint. The faint copy left at the old
// spot measures the faint model, the place itself its own model (both share the Landmark's id).
let monR=new Map();
function modelReach(m){const id=m.mon;if(!id)return 0;if(monR.has(m))return monR.get(m);
  const faint=m.marker.getElement().classList.contains('ghost'),c=m.start||m.marker.getLngLat(),k=Math.cos(c.lat*Math.PI/180);let r=0;
  for(const f of monGeo.features){if(f.properties.id!==id||!!f.properties.ghost!==faint)continue;
    for(const ring of f.geometry.coordinates)for(const [x,y] of ring){const dx=(x-c.lng)*111320*k,dy=(y-c.lat)*110540;r=Math.max(r,Math.hypot(dx,dy))}}
  monR.set(m,r);return r}
// The ring around the whole model at the current zoom and tilt; never smaller than the seal's own ring.
function ringSize(m){const r=modelReach(m);if(!r)return;const el=m.marker.getElement(),c=m.marker.getLngLat();
  const mpp=40075016.686*Math.cos(c.lat*Math.PI/180)/(512*Math.pow(2,map.getZoom()));
  const rw=Math.min(600,Math.max(20,r*1.15/mpp)),rh=Math.max(7,rw*Math.cos(map.getPitch()*Math.PI/180));
  el.style.setProperty('--rw',rw.toFixed(1)+'px');el.style.setProperty('--rh',rh.toFixed(1)+'px')}
const relift=()=>{for(const [,m] of marks){if(m.lift)setLift(m)}};
map.on('move',relift);map.on('resize',relift);
// Tap-to-walk: inside the pickup circle the figure strolls to where you tapped. Only the picture moves: the
// circle, the camera and every server check stay on your real position. Once you really move about 10 m,
// the figure walks back to you.
let walkAt=null,walkFrom=null,walkLeft=null,strolling=false,strollId=0;
// Today's Hunt keeps the figure where its last hop ended, apart from the player's real position.
let hopAt=null,trail=[],speed=1;
const shown=()=>hopAt?[hopAt.lng,hopAt.lat]:walkAt?[walkAt.lng,walkAt.lat]:[you.lng,you.lat];
const metres=(a,b)=>Math.hypot((a.lng-b.lng)*111320*Math.cos(a.lat*Math.PI/180),(a.lat-b.lat)*110540);
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
function stroll(to,after){if(!youMark)return;const from=youMark.getLngLat(),f={lat:from.lat,lng:from.lng},d=metres(f,to);
  const a=map.project([f.lng,f.lat]),b=map.project([to.lng,to.lat]);if(Math.abs(b.x-a.x)>4)walkLeft=b.x<a.x;
  const ms=still?0:Math.min(2200,Math.max(350,d/30*1000)),t0=performance.now(),yel=youMark.getElement(),id=++strollId;strolling=true;yel.classList.add('walking');render();
  const step=now=>{if(id!==strollId)return;const k=ms?Math.min(1,(now-t0)/ms):1,e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    youMark.setLngLat([f.lng+(to.lng-f.lng)*e,f.lat+(to.lat-f.lat)*e]);
    if(k<1)requestAnimationFrame(step);else{strolling=false;yel.classList.remove('walking');after&&after();render()}};
  requestAnimationFrame(step)}
const setTrail=pts=>map.getSource('trail')&&map.getSource('trail').setData({type:'FeatureCollection',features:pts.length>1?[{type:'Feature',geometry:{type:'LineString',coordinates:pts.map(p=>[p.lng,p.lat])}}]:[]});
const bearingTo=(a,b)=>Math.atan2((b.lng-a.lng)*Math.cos(a.lat*Math.PI/180),b.lat-a.lat)*180/Math.PI;
// The streets between two pins, as one line walked by distance: at(k) is the spot k (0 to 1) of the way along it.
function lineOf(pts){const far=[0];for(let i=1;i<pts.length;i++)far.push(far[i-1]+metres(pts[i-1],pts[i]));const all=far[far.length-1]||1;let i=1;
  return k=>{const d=k*all;while(i<pts.length-1&&far[i]<d)i++;const a=pts[i-1],b=pts[i],q=Math.max(0,Math.min(1,(d-far[i-1])/(far[i]-far[i-1]||1)));return{lat:a.lat+(b.lat-a.lat)*q,lng:a.lng+(b.lng-a.lng)*q,past:pts.slice(1,i),next:b}}}
function hop(to,ms0,path){if(!youMark)return;const from=youMark.getLngLat(),f={lat:from.lat,lng:from.lng};if(!trail.length)trail=[f];
  const a=map.project([f.lng,f.lat]),b=map.project([to.lng,to.lat]);if(Math.abs(b.x-a.x)>4)walkLeft=b.x<a.x;
  // Speeding up in the middle of a walk counts at once; it never gets slower than it set off, as the screen waits by that.
  const k0=speed,ms=still?0:ms0/k0,yel=youMark.getElement(),id=++strollId;let gone=0,last=performance.now();strolling=true;yel.classList.add('hopping');render();
  // The camera comes down close (as in the city-colour demo, about the pickup zoom) and rides along with the
  // figure, turning a little toward the pin, so you watch the walk instead of a far-away overview.
  const turn=Math.max(-40,Math.min(40,bearingTo(f,to))),z0=map.getZoom(),b0=map.getBearing(),p0=map.getPitch(),zt=pickupZoom(to.lat,100)-.3;
  const db=((turn-b0+540)%360)-180,ce=Math.min(1,ms?300/ms:1);
  const along=path&&path.length?lineOf([f,...path,to]):null;let lastStep=0,lastTrail=0;
  const step=now=>{if(id!==strollId)return;gone+=Math.max(0,now-last)*Math.max(k0,speed)/k0;last=now;const k=ms?Math.min(1,gone/ms):1,e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2,p=along?along(k):{lng:f.lng+(to.lng-f.lng)*e,lat:f.lat+(to.lat-f.lat)*e};
    if(along){const m=map.project([p.lng,p.lat]),n=map.project([p.next.lng,p.next.lat]);if(Math.abs(n.x-m.x)>6&&walkLeft!==n.x<m.x){walkLeft=n.x<m.x;const me=yel.querySelector('.me');me&&me.classList.toggle('left',walkLeft)}}
    // Zoom, turn and tilt settle in the first part of the walk; the centre stays on the figure the whole way.
    const c=Math.min(1,k/(ce+.25)),ce2=1-Math.pow(1-c,3);
    map.jumpTo({center:[p.lng,p.lat],zoom:z0+(zt-z0)*ce2,bearing:b0+db*ce2,pitch:p0+(55-p0)*ce2});
    youMark.setLngLat([p.lng,p.lat]);if(k>=1||now-lastTrail>60){lastTrail=now;setTrail([...trail,...(along?p.past:[]),p])}
    if(!still&&now-lastStep>140/speed){lastStep=now;const d=document.createElement('div');d.className='step';const s=new maplibregl.Marker({element:d}).setLngLat([p.lng,p.lat]).addTo(map);setTimeout(()=>s.remove(),1700/speed)}
    if(k<1)requestAnimationFrame(step);else{strolling=false;yel.classList.remove('hopping');hopAt={lat:to.lat,lng:to.lng};if(along)trail.push(...path);trail.push(hopAt);setTrail(trail);render()}};
  requestAnimationFrame(step)}
function ping(id,kind){const m=marks.get(id);if(!m)return;const el=m.marker.getElement();
  if(kind==='burst'){const ph=el.querySelector('.photo');if(ph&&!ph.querySelector('.spark'))for(let i=0;i<8;i++){const s=document.createElement('div');s.className='spark';const a=i/8*Math.PI*2;s.style.setProperty('--sx',(Math.cos(a)*46).toFixed(0)+'px');s.style.setProperty('--sy',(Math.sin(a)*46).toFixed(0)+'px');ph.appendChild(s)}}
  el.classList.remove('arrive','burst','shake');void el.offsetWidth;el.classList.add(kind);setTimeout(()=>el.classList.remove(kind),900/speed)}
// Replays (runs on foot): each runner's figure on the line it walked. replayScript.ts holds the clock and the street.
let runs=[],runsDrawn=0;
const runPoint=(p,t)=>{let i=p.findIndex(x=>x[0]>=t);if(i===0)return{lat:p[0][1],lng:p[0][2],i:0,go:false};if(i<0){const z=p[p.length-1];return{lat:z[1],lng:z[2],i:p.length,go:false}}
  const a=p[i-1],b=p[i],k=(t-a[0])/Math.max(1,b[0]-a[0]);return{lat:a[1]+(b[1]-a[1])*k,lng:a[2]+(b[2]-a[2])*k,i,go:true,left:map.project([b[2],b[1]]).x<map.project([a[2],a[1]]).x}};
function setRuns(list){runs.forEach(r=>r.mark.remove());runsDrawn=0;mapEl.classList.toggle('replaying',list.length>0);
  runs=list.map(r=>{const el=document.createElement('div');el.className='you fig runner';el.style.setProperty('--c',r.color);
    el.innerHTML='<div class="me drawn"><i class="stand" style="background-image:url('+r.figure+')"></i><i class="gait" style="background-image:url('+r.walk+')"></i></div><i class="face" style="background-image:url('+r.face+')"></i><div class="label"></div>';el.dataset.run=r.id;
    el.querySelector('.label').textContent=r.name;
    return{...r,mark:new maplibregl.Marker({element:el,rotationAlignment:'viewport',pitchAlignment:'viewport'}).setLngLat([r.points[0][2],r.points[0][1]]).addTo(map)}});
}
function drawRuns(t,play,all){const at=runs.map(r=>runPoint(r.points,t));
  runs.forEach((r,n)=>{const p=at[n],el=r.mark.getElement();r.mark.setLngLat([p.lng,p.lat]);el.classList.toggle('walking',play&&p.go);if(p.go)el.querySelector('.me').classList.toggle('left',p.left)});
  // The lines are heavier than the figures, so they follow ten times a second.
  const now=performance.now();if(!all&&play&&now-runsDrawn<100)return;runsDrawn=now;const src=map.getSource('runs');
  if(src)src.setData({type:'FeatureCollection',features:runs.map((r,n)=>({type:'Feature',properties:{c:r.color},geometry:{type:'LineString',coordinates:[...r.points.slice(0,Math.max(1,at[n].i)).map(x=>[x[2],x[1]]),[at[n].lng,at[n].lat]]}}))})}
${REPLAY_JS}
const walkTo=to=>{if(!you)return;walkFrom={lat:you.lat,lng:you.lng};walkAt={lat:to.lat,lng:to.lng};stroll(walkAt)};
const walkHome=()=>{walkAt=null;walkFrom=null;stroll({lat:you.lat,lng:you.lng},()=>{walkLeft=null})};
// The admin can receive over a thousand wave pins. At overview zoom, show one
// capsule per screen cell and keep the selected pin. Zoom in to inspect every pin.
function visiblePins(){
  if(!${cityWave})return state.pins;
  const canvas=map.getCanvas(), cells=new Set(), pins=[];
  const thin=map.getZoom()<pickupZoom(map.getCenter().lat,100)-1;
  for(const p of state.pins){
    if((p.kind==='corrupted'||p.kind==='spot')&&!p.selected){
      const {x,y}=map.project([p.lng,p.lat]);
      if(x<-32||y<-32||x>canvas.clientWidth+32||y>canvas.clientHeight+32)continue;
      if(thin){
        const cell=Math.floor(x/24)+':'+Math.floor(y/24);
        if(cells.has(cell))continue;
        cells.add(cell);
      }
    }
    pins.push(p);
  }
  return pins;
}
if(${cityWave}){map.on('moveend',render);map.on('resize',render)}
const figureHtml=()=>'<div class="me'+(state.walk?' drawn':'')+'"><i class="stand" style="background-image:url('+state.figure+')"></i>'+(state.walk?'<i class="gait" style="background-image:url('+state.walk+')"></i>':'')+'</div>';
function render(){
  if(CITY)CITY.set(state.city);
  if(youMark)youMark.getElement().style.display=you?'':'none';
  if(you){
    if(!youMark){const el=document.createElement('div');el.className='you'+(state.figure?' fig':'');el.innerHTML='<div class="pulse"></div><div class="cone"></div>'+(state.figure?figureHtml():face(state.portrait));youMark=new maplibregl.Marker({element:el,rotationAlignment:'viewport',pitchAlignment:'viewport'}).setLngLat(shown()).addTo(map)}
    else if(!strolling)youMark.setLngLat(shown());
    const yel=youMark.getElement();
    // Swap face ↔ figure if the profile arrived after the map.
    const want=state.figure||'';if((yel.dataset.fig||'')!==want){yel.dataset.fig=want;yel.classList.toggle('fig',!!want);const old=yel.querySelector('.me,.face');const n=document.createElement('div');n.innerHTML=want?figureHtml():face(state.portrait);old?old.replaceWith(n.firstChild):yel.appendChild(n.firstChild)}
    let lab=yel.querySelector('.label');
    if(state.youLabel){if(!lab){lab=document.createElement('div');lab.className='label';lab.addEventListener('click',ev=>{ev.stopPropagation();send({type:'select',id:'you'})});yel.appendChild(lab)}lab.textContent=state.youLabel}else if(lab&&!lab.dataset.out){lab.dataset.out='1';lab.style.transition='opacity .4s';lab.style.opacity='0';setTimeout(()=>lab.remove(),420)}
    youMark.getElement().querySelector('.cone').style.transform='rotate('+((heading||0)-map.getBearing())+'deg)';
    // The figure faces right in the art: mirror it when walking toward the left of the screen.
    const me=yel.querySelector('.me');if(me)me.classList.toggle('left',walkLeft!==null?walkLeft:Math.sin(((heading||0)-map.getBearing())*Math.PI/180)<-.2);
    // reach 0: no pickup circle (the quest editor's maps).
    map.getSource('reach')&&map.getSource('reach').setData({type:'FeatureCollection',features:state.reach===0?[]:[circle(you,state.reach||100)]});
  }
  map.getSource('area')&&map.getSource('area').setData({type:'FeatureCollection',features:state.area?[circle(state.area,state.area.radius_m)]:[]});
  map.getSource('mark')&&map.getSource('mark').setData({type:'FeatureCollection',features:state.mark?[{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[state.mark.lng,state.mark.lat]}}]:[]});
  const route=state.route||[];
  map.getSource('route')&&map.getSource('route').setData({type:'FeatureCollection',features:route.length>1?[{type:'Feature',geometry:{type:'LineString',coordinates:route.map(p=>[p.lng,p.lat])}}]:[]});
  const pins=visiblePins(),want=new Set(pins.map(p=>p.id));
  for(const [id,m] of marks){if(!want.has(id)){m.marker.remove();marks.delete(id)}}
  for(const p of pins){
    const html=p.kind==='keeper'?'<div class="pin-body"><div class="disc"></div>'+(p.figure?'<div class="fig full" style="background-image:url('+p.figure+')"></div>':'<div class="fig">'+face(p.portrait)+'</div>')+(p.mark?'<div class="seal">'+p.mark+'</div>':'')+'</div>'
      :p.kind==='landmark'?'<div class="disc"></div><div class="pin-body"><div class="badge"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 1.5C12.8 8.2 15.8 11.2 22.5 12 15.8 12.8 12.8 15.8 12 22.5 11.2 15.8 8.2 12.8 1.5 12 8.2 11.2 11.2 8.2 12 1.5Z"/></svg></div></div>'
      :p.kind==='quest'?'<div class="pin-body"><div class="disc"></div><div class="ring"></div><div class="photo">'+(p.frame?'<div class="win" style="background-image:url('+p.photo+')"></div><img class="fr" alt="" src="'+p.frame+'">':'<div class="drop"><div class="ph" style="background-image:url('+p.photo+')"></div></div>')+(p.done?'<div class="badge">'+glyphBadge('done')+'</div>':'')+'</div>'+(p.tag?'<div class="tag">'+p.tag+'</div>':'')+'</div>'
      :p.kind==='spot'?'<div class="pin-body"><div class="dot"></div>'+(p.tag?'<div class="tag">'+p.tag+'</div>':'')+'</div>'
      :p.kind==='waypost'?'<div class="pin-body"><div class="disc"></div>'+'<div class="post" style="background-image:url('+p.vessel+')"></div>'+(p.tag?'<div class="tag">'+p.tag+'</div>':'')+'</div>':'<div class="pin-body"><div class="disc"></div><img class="v" src="'+p.vessel+'">'+(p.kind==='corrupted'&&p.cracks?'<img class="v cracks" src="'+p.cracks+'">':'')+(p.portrait!==undefined&&(p.portrait||p.private)?'<div class="who">'+face(p.portrait)+(p.private?'<div class="lock">'+PADLOCK+'</div>':'')+'</div>':'')+(p.timer?'<div class="tag timer">'+HOURGLASS+p.timer+'</div>':p.tag?'<div class="tag">'+p.tag+'</div>':'')+'</div>';
    const cls='pin '+(p.kind||'')+(p.near?' near':'')+(p.far?' far':'')+(p.selected?' sel':'')+(p.sealed?' sealed':'')+(p.elite?' elite'+p.elite:'')+(p.done?' done':'')+(p.hunt?' hunt':'')+(p.lift?' top':'')+(p.private?' private':'')+(p.opened?' opened':'')+(p.locked?' locked':'')+(p.blue?' blue':'')+(p.draft?' draft':'')+(p.ghost?' ghost':'')+(p.edit?' edit':'');
    let m=marks.get(p.id);
    if(!m){const el=document.createElement('div');el.addEventListener('click',ev=>{ev.stopPropagation();
        // Just dropped after a drag: not a tap. Placing a new place (admin map builder): a tap on a pin places it there.
        if(el.dataset.dragged){delete el.dataset.dragged;return}
        if(window.__tcPlacing){const r=map.getContainer().getBoundingClientRect(),ll=map.unproject([ev.clientX-r.left,ev.clientY-r.top]);send({type:'tap',lat:ll.lat,lng:ll.lng});return}
        tapPin(p.id)});
      if(p.drop!=null&&!still){el.classList.add('dropin');el.style.setProperty('--dd',Math.round(p.drop/speed)+'ms');setTimeout(()=>el.classList.remove('dropin'),(p.drop+800)/speed)}m={marker:new maplibregl.Marker({element:el,anchor:'bottom',rotationAlignment:'viewport',pitchAlignment:'viewport'}).setLngLat([p.lng,p.lat]).addTo(map),html:'',cls:''};marks.set(p.id,m)}
    const el=m.marker.getElement();
    if(p.label){
      el.setAttribute('aria-label',p.label);
      if(el.tabIndex!==0){
        el.tabIndex=0;
        el.addEventListener('keydown',ev=>{
          if(ev.key!=='Enter'&&ev.key!==' ')return;
          ev.preventDefault();ev.stopPropagation();fold();send({type:'select',id:p.id});
        });
      }
    }
    if(m.html!==html){el.innerHTML=html;m.html=html}
    if(m.cls!==cls){if(m.cls)el.classList.remove(...m.cls.split(' '));el.classList.add(...cls.split(' '));m.cls=cls}
    el.style.zIndex=p.selected?20:p.kind==="keeper"?8:p.near?5:1;
    if(window.__tcDragging!==p.id){if(!m.start||m.start.lat!==p.lat||m.start.lng!==p.lng)monR.delete(m);m.marker.setLngLat([p.lng,p.lat]);m.start={lng:p.lng,lat:p.lat}}if(m.mon!==(p.mon||null)){m.mon=p.mon||null;monR.delete(m)}ringSize(m);
    // Admin map builder: the selected place can be dragged to move it; the page reports where it was dropped.
    if(m.drag!==!!p.drag){m.drag=!!p.drag;m.marker.setDraggable(m.drag);
      if(m.drag&&!m.wired){m.wired=true;const mk=m.marker,pid=p.id;
        mk.on('dragstart',()=>{fold();const mm=marks.get(pid);if(mm)dragStart(mm,pid,mm.start||mk.getLngLat());window.__tcDragging=pid;mk.getElement().classList.add('dragging')});
        mk.on('drag',()=>{const mm=marks.get(pid);if(mm&&mm.lift)setLift(mm);dragMove(mk.getLngLat());window.__tcDragMove&&window.__tcDragMove(pid,mk.getLngLat())});
        mk.on('dragend',()=>dragEnd(mk,pid))}}
    if(m.lift!==(p.lift||0)){m.lift=p.lift||0;setLift(m)}
  }
}
// Anything that arrives before the map has loaded waits: half a map can't take new layers.
let loaded=false;const inbox=[];
function recv(m){
  if(!loaded){inbox.push(m);return}
  ${builder ? "builderRecv(m);" : ""}
  if(m.type==='state'){if(!window.__tcDragging)dropGhost();if(fan&&!fan.ids.every(id=>m.pins.some(p=>p.id===id)))fold();const moved=!you||!m.you||Math.abs(you.lat-m.you.lat)+Math.abs(you.lng-m.you.lng)>1e-6;if(walkFrom&&m.you&&metres(walkFrom,m.you)>10){you=m.you;walkHome()}you=m.you;state=m;heading=m.heading||heading;if(m.monuments)paintMonuments(m.monuments);render();rescale();if(follow&&you&&moved&&!RP.on())map.easeTo({center:[you.lng,you.lat],duration:you?900:0,padding:cameraPadding});RP.afterState(m)}
  // While a replay plays, no other part of the screen moves the map (a late location, the city cards).
  if(RP.on()&&['recenter','walk','hop','fit','city','cityView','cityReveal','focus'].includes(m.type))return;
  if(m.type==='recenter'&&you){follow=true;map.easeTo({center:[you.lng,you.lat],zoom:pickupZoom(you.lat,state.reach||100),pitch:40,bearing:0,duration:900,padding:cameraPadding})}
  if(m.type==='walk'&&you)walkTo({lat:m.lat,lng:m.lng});
  if(m.type==='hop')hop({lat:m.lat,lng:m.lng},m.ms,m.path);
  if(m.type==='ping')ping(m.id,m.kind);
  if(m.type==='runs')RP.start(m);
  if(m.type==='runsFit')RP.fit(m);
  if(m.type==='runsWho')RP.follow(m.id);
  if(m.type==='runsAt')RP.at(m);
  if(m.type==='sport')RP.sport(m.stops,m.start,m.ordered,false);
  if(m.type==='speed'){speed=m.k||1;mapEl.style.setProperty('--k',String(speed))}
  if(m.type==='hopReset'){strollId++;strolling=false;hopAt=null;trail=[];setTrail([]);if(youMark)youMark.getElement().classList.remove('hopping');render()}
  if(m.type==='fit'&&m.points.length){follow=false;send({type:'follow',follow:false});
    if(m.points.length===1)map.easeTo({center:[m.points[0].lng,m.points[0].lat],zoom:pickupZoom(m.points[0].lat,100)-1,duration:still?0:700/speed});
    else{const b=new maplibregl.LngLatBounds();for(const p of m.points)b.extend([p.lng,p.lat]);if(m.padding)map.setPadding(m.padding);map.fitBounds(b,{padding:m.padding?0:{top:70,bottom:70,left:50,right:50},maxZoom:pickupZoom(m.points[0].lat,100)-1,pitch:m.pitch==null?map.getPitch():m.pitch,bearing:m.bearing==null?map.getBearing():m.bearing,duration:still?0:(m.ms||700)/speed})}}
  // The City Explorer: fly to a city and sit above its Landmark, clear of the city cards at the bottom.
  if(m.type==='city'){follow=false;send({type:'follow',follow:false});map.flyTo({center:[m.lng,m.lat],zoom:m.zoom??15.2,pitch:55,bearing:-14,padding:{top:80,bottom:300,left:0,right:0},duration:still?0:2600,essential:true})}
  if(CITY&&m.type==='cityView'){follow=false;send({type:'follow',follow:false});CITY.view(900)}
  if(CITY&&m.type==='cityReveal')CITY.reveal(m.level);
  if(m.type==='focus'){follow=false;send({type:'follow',follow:false});map.easeTo({center:[m.lng,m.lat],zoom:pickupZoom(m.lat,state.reach||100),duration:700})}
}
${reportBounds ? "const report = () => {const b=map.getBounds();send({type:'viewport',south:b.getSouth(),north:b.getNorth(),west:b.getWest(),east:b.getEast()})};map.on('moveend',report);map.on('load',report);report();" : ""}
window.__tcmap=recv;
window.addEventListener('message',e=>{if(e.data&&e.data.__tcin)recv(JSON.parse(e.data.__tcin))});
}
init().catch(e=>send({type:'error',message:String(e)}));
</script></body></html>`;
}
