// The dungeon's own stage scenery (Roy, 2026-12-11: the park picture didn't feel like a dungeon, and moving on should
// feel like running forward). Each stage is a place further along the same run: a city street, then a lantern alley,
// then the Landmark's courtyard for the elite. It is drawn in code in perspective, so `travel` can move the tiles and the
// props along the road toward the player. Drawn art from the art session can later replace each layer (sky, far, props,
// ground) without changing how the run moves.
import React from "react";
import Svg, { Defs, G, LinearGradient, Polygon, Polyline, Rect, Stop, Circle, Line, Path } from "react-native-svg";
import { C } from "../../theme";

type Theme = {
  sky: [string, string]; far: string; farTop: string; ground: string; seam: string; lane: string;
  walls: string; wallTop: string; prop: "lamp" | "lantern" | "pillar"; propA: string; propB: string;
};

export const SCENERY: readonly Theme[] = [
  // 1 · the street: morning tiles, ink-blue lamp posts.
  { sky: ["#CFE0EF", "#F6F8FB"], far: "#D8DEE6", farTop: "#C3CCD8", ground: "#ECE4D3", seam: "#DCCFB5", lane: "#C9B994",
    walls: "#DCE3EC", wallTop: "#B9C6D6", prop: "lamp", propA: C.blue, propB: C.brass },
  // 2 · the alley: warm dusk between walls, red lanterns.
  { sky: ["#E9D6DF", "#F3E2BB"], far: "#C9B3A3", farTop: "#B59C8A", ground: "#DED3C6", seam: "#C9BBAA", lane: "#B9A48B",
    walls: "#CDB9A6", wallTop: "#A98E77", prop: "lantern", propA: C.wax, propB: "#F3D27A" },
  // 3 · the Landmark courtyard: night, plum pillars with brass caps.
  { sky: ["#16263F", "#2F5D8A"], far: "#24395A", farTop: C.brass, ground: "#D5CEE0", seam: "#BDB1CF", lane: "#A898C2",
    walls: "#3B2D52", wallTop: C.brass, prop: "pillar", propA: C.plum, propB: C.brass },
];

const HORIZON = .22;      // where the road meets the sky, as a share of the height
const FAR_HALF = .33;     // the road's half-width at the horizon: wide, so the fight's straight lanes sit on it
const NEAR_HALF = .41;    // and at the bottom, leaving a band for each wall
const GAP = .55;          // depth between tile seams
const SEAMS = 16;
const PROP_GAP = 1.7;     // depth between props on each side
const PROPS = 7;
const WALL = .3;          // wall height near the player, as a share of the height

/** Where a point at road position `f` (0 = left edge, 1 = right edge at the bottom) and depth `z` (1 = the bottom) lands. */
function at(f: number, z: number, w: number, h: number) {
  const hy = h * HORIZON;
  const half = FAR_HALF + (NEAR_HALF - FAR_HALF) / z;
  return { x: w / 2 + (f - .5) * 2 * half * w, y: hy + (h - hy) / z };
}
const wrap = (v: number, span: number) => ((v % span) + span) % span;

export function DungeonScenery({ stage, width: w, height: h, travel = 0 }: { stage: number; width: number; height: number; travel?: number }) {
  const t = SCENERY[Math.min(stage, SCENERY.length - 1)]!;
  if (w <= 0 || h <= 0) return null;
  const hy = h * HORIZON;
  const poly = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  // Seams move toward the player as travel grows; far ones are thin and faint.
  const seams = Array.from({ length: SEAMS }, (_, k) => 1 + wrap(k * GAP - travel, SEAMS * GAP)).filter((z) => z >= 1);
  const props = Array.from({ length: PROPS }, (_, k) => 1 + wrap(k * PROP_GAP + .4 - travel, PROPS * PROP_GAP)).sort((a, b) => b - a);
  const joints = Array.from({ length: 10 }, (_, k) => 1 + wrap(k * .9 + .2 - travel, 9)).filter((z) => z >= 1);
  const lanes = [0, 1 / 3, 2 / 3, 1]; // the three lanes' edges

  return <Svg pointerEvents="none" width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
    <Defs>
      <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={t.sky[0]} /><Stop offset="1" stopColor={t.sky[1]} />
      </LinearGradient>
      <LinearGradient id="road" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={t.ground} stopOpacity=".75" /><Stop offset=".35" stopColor={t.ground} />
      </LinearGradient>
    </Defs>
    <Rect x={0} y={0} width={w} height={hy + 1} fill="url(#sky)" />
    <Far t={t} w={w} hy={hy} stage={stage} />
    <Rect x={0} y={hy} width={w} height={h - hy} fill="url(#road)" />
    {[-.01, 1.01].map((f) => {
      // A wall along each side of the road, with joints that pass the player as the road moves.
      const edge = { x: f < .5 ? 0 : w };
      const top = (z: number) => { const p = at(f, z, w, h); return { x: p.x, y: p.y - h * WALL / z }; };
      return <G key={f}>
        <Polygon points={poly([{ ...edge, y: top(1).y }, top(60), at(f, 60, w, h), at(f, 1, w, h), { ...edge, y: h }])} fill={t.walls} />
        <Polyline points={poly([{ ...edge, y: top(1).y }, top(60)])} stroke={t.wallTop} strokeWidth={3} fill="none" />
        {joints.map((z) => { const a = at(f, z, w, h), b = top(z); return <Line key={z} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={t.wallTop} strokeWidth={Math.max(.6, 2.4 / z)} strokeOpacity={Math.min(.9, 1.4 / z)} />; })}
      </G>;
    })}
    {seams.map((z) => {
      const a = at(0, z, w, h), b = at(1, z, w, h);
      return <Line key={z} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={t.seam} strokeWidth={Math.max(.6, 3 / z)} strokeOpacity={Math.min(1, 1.6 / z)} />;
    })}
    {lanes.map((f) => {
      const a = at(f, 60, w, h), b = at(f, 1, w, h);
      return <Line key={f} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={t.lane} strokeWidth={2} strokeOpacity={.7} />;
    })}
    {props.map((z) => <G key={z}>
      <Prop t={t} base={at(-.07, z, w, h)} size={h * .36 / z} />
      <Prop t={t} base={at(1.07, z, w, h)} size={h * .36 / z} />
    </G>)}
  </Svg>;
}

/** The far backdrop sitting on the horizon: a skyline, rooftops, or the Landmark gate. */
function Far({ t, w, hy, stage }: { t: Theme; w: number; hy: number; stage: number }) {
  if (stage === 0) {
    const towers = [[.04, .5, .12], [.17, .72, .1], [.3, .42, .13], [.62, .58, .11], [.75, .8, .09], [.86, .5, .12]];
    return <G>{towers.map(([x, tall, wide], i) => <Rect key={i} x={x! * w} y={hy - hy * tall! * .55} width={wide! * w} height={hy * tall! * .55}
      fill={t.far} stroke={t.farTop} strokeWidth={1} />)}</G>;
  }
  if (stage === 1) {
    const roofs = Array.from({ length: 6 }, (_, i) => i);
    return <G>{roofs.map((i) => {
      const x = (.3 + i * .07) * w, top = hy - hy * (.18 + (i % 3) * .06);
      return <Path key={i} d={`M${x} ${hy} V${top + 6} L${x + .035 * w} ${top} L${x + .07 * w} ${top + 6} V${hy} Z`} fill={t.far} stroke={t.farTop} strokeWidth={1} />;
    })}</G>;
  }
  // The courtyard gate: a brass-edged arch straight ahead.
  const gw = w * .3, gx = w / 2 - gw / 2, gh = hy * .62;
  return <G>
    <Rect x={gx} y={hy - gh} width={gw} height={gh} fill={t.far} stroke={t.farTop} strokeWidth={2} />
    <Path d={`M${gx + gw * .3} ${hy} V${hy - gh * .45} A${gw * .2} ${gw * .2} 0 0 1 ${gx + gw * .7} ${hy - gh * .45} V${hy} Z`} fill="#0E1A2C" />
    <Rect x={gx - gw * .08} y={hy - gh - 6} width={gw * 1.16} height={7} fill={t.farTop} />
    {[.15, .5, .85].map((s) => <Circle key={s} cx={w * s} cy={hy * (.18 + s * .1)} r={1.4} fill="#F6F8FB" opacity={.7} />)}
  </G>;
}

/** One roadside prop standing at `base` (its foot), `size` tall. */
function Prop({ t, base, size }: { t: Theme; base: { x: number; y: number }; size: number }) {
  const { x, y } = base;
  if (t.prop === "lamp") return <G>
    <Rect x={x - size * .025} y={y - size} width={size * .05} height={size} fill={t.propA} />
    <Rect x={x - size * .08} y={y - size * 1.08} width={size * .16} height={size * .1} rx={size * .03} fill={t.propB} />
    <Rect x={x - size * .07} y={y - size * .03} width={size * .14} height={size * .04} fill={t.propA} />
  </G>;
  if (t.prop === "lantern") return <G>
    <Line x1={x} y1={y - size * 1.05} x2={x} y2={y - size * .82} stroke="#6B5646" strokeWidth={Math.max(.6, size * .012)} />
    <Rect x={x - size * .07} y={y - size * .82} width={size * .14} height={size * .18} rx={size * .06} fill={t.propA} />
    <Rect x={x - size * .04} y={y - size * .78} width={size * .08} height={size * .1} rx={size * .03} fill={t.propB} opacity={.75} />
  </G>;
  return <G>
    <Rect x={x - size * .06} y={y - size} width={size * .12} height={size} fill={t.propA} />
    <Rect x={x - size * .09} y={y - size * 1.04} width={size * .18} height={size * .06} fill={t.propB} />
    <Rect x={x - size * .09} y={y - size * .04} width={size * .18} height={size * .05} fill={t.propB} />
  </G>;
}
